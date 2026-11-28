import type { Env } from './index';

// Use the same allowlist as Telegram Mini App authentication.
// A user must have opened the bot and pressed /start before it can message them.
function recipients(env: Env, excludeUserId?: number): number[] {
  return [...new Set((env.TELEGRAM_ALLOWED_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(s => /^\\d+$/.test(s))
    .map(Number)
    .filter(id => Number.isSafeInteger(id) && id > 0 && id !== excludeUserId))];
}

export async function notifyShoppingAdded(
  env: Env,
  titles: string[],
  excludeUserId?: number,
): Promise<void> {
  if (!titles.length) return;
  const text = titles.length === 1
    ? `🛒 В список покупок добавили: ${titles[0]}`
    : `🛒 В список покупок добавили:\\n${titles.map(title => '• ' + title).join('\\n')}`;
  await Promise.all(recipients(env, excludeUserId).map(async chatId => {
    try {
      const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
      });
      if (!response.ok) console.error('Shopping notification failed', response.status);
    } catch (error) {
      console.error('Shopping notification transport failed', error instanceof Error ? error.name : 'unknown');
    }
  }));
}
