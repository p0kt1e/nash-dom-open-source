import { notifyShoppingAdded } from './shopping-notifications';
import type { Env } from './index';

type TelegramUpdate = {
  update_id?: number;
  callback_query?: {
    id: string;
    data?: string;
    from?: {id?:number};
    message?: {chat?:{id?:number;type?:string};message_id?:number};
  };
  message?: {
    message_id?: number;
    text?: string;
    from?: { id?: number };
    chat?: { id?: number; type?: string };
  };
};

const response = (status: number) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

async function sameSecret(received: string | null, expected: string | undefined): Promise<boolean> {
  if (!expected || expected.length < 32 || !received || received.length !== expected.length) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(received)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

const HELP = '🏡 Напиши: «Добавь в покупки гель для стирки и лавровый лист» или /buy молоко, хлеб.';

export function parseShoppingMessage(message: string): string[] | null {
  const trimmed = message.trim();
  // Ignore unknown messages rather than silently adding them to purchases.
  const matched = trimmed.match(/^(?:\/buy(?:@\w+)?|добавь(?:те)?\s+(?:мне\s+)?(?:в\s+(?:список\s+покупок|покупки)\s+)?|в\s+покупки\s+)([\s\S]*)$/i);
  if (!matched) return null;
  const rest = matched[1].replace(/^[:\s]+/, '').trim();
  if (!rest || rest.length > 1800) return [];
  const parts = rest.split(/\s*(?:,|;|\n|\s+и\s+)\s*/i)
    .map(s => s.replace(/^[-•\s]+/, '').replace(/\s*\((?:закончился|закончилась|закончилось)\)\s*$/i, '').trim())
    .filter(Boolean);
  if (parts.length < 1 || parts.length > 20 || parts.some(s => s.length > 160)) return [];
  const seen = new Set<string>();
  return parts.filter(s => {
    const key = s.toLocaleLowerCase('ru');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function sendTelegram(env: Env, chatId: number, message: string): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: message }),
  });
  if (!res.ok) throw new Error(`Telegram sendMessage failed: ${res.status}`);
}

// Updates are deduplicated by Telegram update_id in one atomic D1 batch.
// Telegram can retry deliveries; repeated updates must not create extra purchases.
export async function handleTelegramWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return response(405);
  if (!await sameSecret(request.headers.get('X-Telegram-Bot-Api-Secret-Token'), env.TELEGRAM_WEBHOOK_SECRET)) {
    return response(401);
  }
  if (!(request.headers.get('content-type') || '').includes('application/json')) return response(415);
  const raw = await request.text();
  if (raw.length > 16_384) return response(413);

  let update: TelegramUpdate;
  try { update = JSON.parse(raw) as TelegramUpdate; }
  catch { return response(400); }
  if (!update || typeof update !== 'object' || !Number.isSafeInteger(update.update_id) || (update.update_id as number) < 0) return response(400);
  if(update.callback_query) {
    const cb=update.callback_query;
    const recipient=cb.from?.id;
    const allowed=(env.TELEGRAM_ALLOWED_IDS||'').split(',').map(x=>x.trim());
    const match=/^task:(done|tomorrow):(\d{1,12})$/.exec(cb.data||'');
    let answer='Действие недоступно';
    if(match && recipient && cb.message?.chat?.type==='private' && cb.message.chat.id===recipient
      && allowed.includes(String(recipient))) {
      const id=Number(match[2]);
      const task=await env.DB.prepare(`SELECT id,done,assigned_to FROM items WHERE id=? AND kind='tasks'`).bind(id).first<{id:number;done:number;assigned_to:number|null}>();
      if(task && task.assigned_to===recipient) {
        if(match[1]==='done') {
          await env.DB.prepare(`UPDATE items SET done=1 WHERE id=? AND kind='tasks' AND assigned_to=?`).bind(id,recipient).run();
          answer='✅ Дело выполнено';
        } else if(!task.done) {
          const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
          const tomorrow=new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
          await env.DB.prepare(`UPDATE items SET snoozed_until=? WHERE id=? AND kind='tasks' AND assigned_to=?`).bind(tomorrow,id,recipient).run();
          answer='⏰ Отложено до завтра';
        } else answer='Уже выполнено';
        if(cb.message?.message_id && cb.message.chat?.id) {
          // Remove actions from the processed message, avoiding accidental duplicate taps.
          await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/editMessageReplyMarkup`,{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({chat_id:recipient,message_id:cb.message.message_id,reply_markup:{inline_keyboard:[]}})
          }).catch(()=>{});
        }
      }
    }
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/answerCallbackQuery`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({callback_query_id:cb.id,text:answer})
    });
    return response(200);
  }
  const msg = update.message;
  if (!msg || msg.chat?.type !== 'private' || !Number.isSafeInteger(msg.from?.id)
    || msg.from?.id !== msg.chat?.id) return response(200);

  const allowedIds = (env.TELEGRAM_ALLOWED_IDS || '').split(',').map(s => s.trim());
  if (!allowedIds.includes(String(msg.from.id))) return response(200);
  const value = typeof msg.text === 'string' ? msg.text : '';
  if (!value || value.length > 2000) return response(200);

  const isHelp = /^\/(?:start|help)(?:@\w+)?$/i.test(value.trim());
  const items = parseShoppingMessage(value);
  if (!isHelp && items === null) {
    await sendTelegram(env, msg.chat.id as number, HELP);
    return response(200);
  }
  if (items?.length === 0) {
    await sendTelegram(env, msg.chat.id as number, 'Напиши до 20 товаров, например: /buy молоко, хлеб');
    return response(200);
  }

  const exists = await env.DB.prepare('SELECT update_id FROM telegram_processed_updates WHERE update_id = ?')
    .bind(update.update_id).first();
  if (exists) {
    // A previous Telegram delivery saved the message. A retry can deliver the acknowledgement.
    await sendTelegram(env, msg.chat.id as number, '✅ Сообщение уже обработано');
    return response(200);
  }

  if (isHelp) {
    await env.DB.prepare('INSERT OR IGNORE INTO telegram_processed_updates(update_id) VALUES(?)')
      .bind(update.update_id).run();
    await sendTelegram(env, msg.chat.id as number, HELP);
    return response(200);
  }

  const statements = (items || []).map(title =>
    env.DB.prepare(`INSERT INTO items(kind,title,done,created_at)
      SELECT 'shopping', ?, 0, CURRENT_TIMESTAMP WHERE NOT EXISTS
      (SELECT 1 FROM items WHERE kind = 'shopping' AND done = 0 AND lower(title) = lower(?))`)
      .bind(title, title)
  );
  // Insert receipt last. If it already exists due to a concurrent delivery, the batch rolls back.
  statements.push(env.DB.prepare('INSERT INTO telegram_processed_updates(update_id) VALUES(?)').bind(update.update_id));
  let results: D1Result[];
  try { results = await env.DB.batch(statements); }
  catch (e) {
    const prior = await env.DB.prepare('SELECT update_id FROM telegram_processed_updates WHERE update_id = ?')
      .bind(update.update_id).first();
    if (!prior) throw e;
    await sendTelegram(env, msg.chat.id as number, '✅ Сообщение уже обработано');
    return response(200);
  }
  const added = (items || []).filter((_, i) => results[i].meta.changes > 0);
  const duplicates = (items || []).filter((_, i) => results[i].meta.changes === 0);
  let answer = added.length
    ? '✅ Добавлено в покупки:\n' + added.map(x => '• ' + x).join('\n')
    : 'ℹ️ Все эти товары уже есть в списке покупок.';
  if (duplicates.length) answer += '\n\nУже в списке: ' + duplicates.join(', ');
  await sendTelegram(env, msg.chat.id as number, answer);
  // Sender already received confirmation. Notify other allowed family members only.
  if (added.length) await notifyShoppingAdded(env, added, msg.from.id);
  return response(200);
}
