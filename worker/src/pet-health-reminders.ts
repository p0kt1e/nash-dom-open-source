import type { Env } from './index';

const kinds: Record<string, string> = {
  vaccination: 'прививку',
  deworming: 'обработку от глистов',
  parasites: 'обработку от блох и клещей',
};

type Due = {
  id: number;
  pet_name: string;
  kind: string;
  next_due_on: string;
};

function moscowToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

function addDays(date: string, days: number): string {
  const dateMs = Date.parse(date + 'T00:00:00Z');
  return new Date(dateMs + days * 86_400_000).toISOString().slice(0, 10);
}

function messageFor(item: Due, days: number): string {
  const kind = kinds[item.kind] || 'процедуру';
  const when = days === 0 ? 'сегодня' : days === 1 ? 'завтра' : 'через 7 дней';
  return `🐾 ${item.pet_name} напоминает о себе!\n\nНужно провести ${kind} ${when}.\n📅 ${item.next_due_on}\n\nНе забудьте позаботиться обо мне 💗`;
}

// Cloudflare Cron Trigger runs once each day. Repeated executions do not resend
// successfully delivered notices to the same person for the same due date.
export async function sendPetHealthReminders(env: Env): Promise<void> {
  const today = moscowToday();
  const upcoming = [0, 1, 7].map(d => addDays(today, d));
  const due = (await env.DB.prepare(
    `SELECT h.id, p.name AS pet_name, h.kind, h.next_due_on
     FROM pet_health h JOIN pets p ON p.id = h.pet_id
     WHERE h.next_due_on IN (?, ?, ?)`,
  ).bind(...upcoming).all<Due>()).results;

  const recipients = [...new Set((env.TELEGRAM_ALLOWED_IDS || '').split(',')
    .map(s => s.trim()).filter(s => /^\d+$/.test(s))
    .map(Number).filter(n => Number.isSafeInteger(n) && n > 0))];

  for (const item of due) {
    const days = upcoming.indexOf(item.next_due_on) === -1
      ? null
      : [0, 1, 7][upcoming.indexOf(item.next_due_on)];
    if (days === null) continue;
    for (const recipient of recipients) {
      const delivered = await env.DB.prepare(
        `SELECT 1 FROM pet_health_reminders
         WHERE health_id=? AND next_due_on=? AND days_before=? AND recipient_id=?`,
      ).bind(item.id, item.next_due_on, days, recipient).first();
      if (delivered) continue;
      try {
        const response = await fetch(
          `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: recipient, text: messageFor(item, days) }) },
        );
        if (!response.ok) {
          console.error('Pet care reminder failed', response.status);
          continue;
        }
        await env.DB.prepare(
          `INSERT OR IGNORE INTO pet_health_reminders
           (health_id,next_due_on,days_before,recipient_id) VALUES (?,?,?,?)`,
        ).bind(item.id, item.next_due_on, days, recipient).run();
      } catch (error) {
        console.error('Pet care reminder error', error instanceof Error ? error.name : 'unknown');
      }
    }
  }
}
