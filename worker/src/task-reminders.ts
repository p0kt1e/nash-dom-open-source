import type { Env } from './index';

type Task = {id:number;title:string;assigned_to:number;due_on:string|null;important:number;snoozed_until:string|null};
function todayMoscow():string {
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function daysUntil(date:string,today:string):number {
  return Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
}
export async function sendTaskReminders(env:Env):Promise<void> {
  const today=todayMoscow();
  const allowed=new Set((env.TELEGRAM_ALLOWED_IDS||'').split(',').map(x=>x.trim()).filter(x=>/^\d+$/.test(x)));
  const data=await env.DB.prepare(`SELECT id,title,assigned_to,due_on,important,snoozed_until FROM items
    WHERE kind='tasks' AND done=0 AND assigned_to IS NOT NULL`).all<Task>();
  for(const task of data.results){
    if(!allowed.has(String(task.assigned_to)))continue;
    if(task.snoozed_until && task.snoozed_until>today)continue;
    const until=task.due_on ? daysUntil(task.due_on,today) : null;
    // Important tasks: one reminder each day until completed. Ordinary tasks: -3, -1, due date, then daily overdue.
    if(!task.important && (until===null || (until!==3 && until!==1 && until>0)))continue;
    const already=await env.DB.prepare('SELECT 1 FROM task_reminders WHERE task_id=? AND recipient_id=? AND sent_on=?')
      .bind(task.id,task.assigned_to,today).first();
    if(already)continue;
    const when=until===null?'':until<0?`\n⚠️ Просрочено на ${-until} дн.`:until===0?'\n📅 Срок сегодня':`\n📅 До срока ${until} дн.`;
    const message=`${task.important?'🔔 Важное дело':'📋 Напоминание'}\n${task.title}${when}`;
    try {
      const response=await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({chat_id:task.assigned_to,text:message,reply_markup:taskKeyboard(task.id,env)}),
      });
      if(!response.ok){console.error('Task reminder delivery failed',response.status);continue;}
      await env.DB.prepare('INSERT OR IGNORE INTO task_reminders(task_id,recipient_id,sent_on) VALUES(?,?,?)')
        .bind(task.id,task.assigned_to,today).run();
    }catch(error){console.error('Task reminder transport failed',error instanceof Error?error.name:'unknown');}
  }
}

// Telegram callback_data is intentionally short. The webhook verifies sender and assignment.
export function taskKeyboard(id:number,env:Env) {
  const url=(env.FRONTEND_ORIGIN || 'https://feature-v2-shopping.nash-dom-b3l.pages.dev').replace(/\/+$/,'') + '/?tab=tasks';
  return {inline_keyboard:[
    [{text:'✅ Выполнено',callback_data:`task:done:${id}`},{text:'⏰ Завтра',callback_data:`task:tomorrow:${id}`}],
    [{text:'📋 Открыть дела',web_app:{url}}],
  ]};
}
export async function notifyTaskAssigned(env:Env,recipient:number,title:string,id:number):Promise<void> {
  try {
    const res=await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:recipient,text:`📋 Тебе назначили дело:\n${title}`,reply_markup:taskKeyboard(id,env)})
    });
    if(!res.ok) console.error('Task assignment notification failed',res.status);
  }catch(error){console.error('Task assignment notification transport error',error instanceof Error?error.name:'unknown');}
}
