import { useState, type FormEvent } from 'react';

type Task = {id:number;title:string;done:number|boolean;assigned_to?:number|null;due_on?:string|null;important?:number|boolean;snoozed_until?:string|null};
export type FamilyMember = {id:number;name:string};
const taskFilters = [
  {value:'all', label:'Все'},
  {value:'mine', label:'Мои'},
  {value:'shared', label:'Общие'},
] as const;
type TaskFilter = typeof taskFilters[number]['value'];

type Props = {entries:Task[];members:FamilyMember[];act:(path:string,method:string,data?:unknown)=>Promise<void>};
export default function TasksPage({entries,members,act}:Props){
  const [filter,setFilter]=useState<TaskFilter>('all');
  const currentUserId=window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
  const [title,setTitle]=useState('');
  const [assigned,setAssigned]=useState('');
  const [due,setDue]=useState('');
  const [important,setImportant]=useState(false);
  const [editId,setEditId]=useState<number|null>(null);
  const [renameId,setRenameId]=useState<number|null>(null);
  const [renameValue,setRenameValue]=useState('');
  const [draft,setDraft]=useState({assigned_to:'',due_on:'',important:false});
  async function add(e:FormEvent){e.preventDefault();if(!title.trim())return;
    await act('items/tasks','POST',{title:title.trim(),assigned_to:assigned?Number(assigned):null,due_on:due||null,important});
    setTitle('');setDue('');setImportant(false);
  }
  const visibleTasks = entries.filter(task => {
    if (filter === 'mine') return currentUserId !== undefined && task.assigned_to === currentUserId;
    if (filter === 'shared') return task.assigned_to == null;
    return true;
  });
  const active=visibleTasks.filter(t=>!t.done).sort((a,b)=>Number(!!b.important)-Number(!!a.important) || (a.due_on||'9999').localeCompare(b.due_on||'9999'));
  const completed=visibleTasks.filter(t=>!!t.done);
  function who(task:Task){return members.find(m=>m.id===task.assigned_to)?.name || 'Общее дело';}
  function beginEdit(task:Task){setEditId(task.id);setDraft({assigned_to:task.assigned_to?String(task.assigned_to):'',due_on:task.due_on||'',important:!!task.important});}
  return <section className="card task-page">
    <h2>Наши дела</h2><p className="muted">Можно назначить исполнителя или оставить задачу общей.</p>
    <form className="task-form" onSubmit={add}>
      <input required maxLength={160} placeholder="Что нужно сделать?" value={title} onChange={e=>setTitle(e.target.value)}/>
      <div className="task-fields"><label>Исполнитель<select value={assigned} onChange={e=>setAssigned(e.target.value)}><option value="">Общее дело</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>Срок (необязательно)<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label></div>
      <label className="task-priority"><input type="checkbox" checked={important} onChange={e=>setImportant(e.target.checked)}/> Важное — напоминать исполнителю ежедневно</label>
      <button type="submit">Добавить дело</button>
    </form>
    {members.length>0&&<details className="task-family-names"><summary>Имена участников семьи</summary>
      <p className="muted">Если имя не подтянулось из Telegram, его можно задать вручную.</p>
      {members.map(member=><div key={member.id} className="task-entry-main"><span>{member.name}</span>
        {renameId===member.id ? <form className="task-actions" onSubmit={async e=>{e.preventDefault();if(!renameValue.trim())return;await act('family-members/'+member.id,'PATCH',{name:renameValue.trim()});setRenameId(null);}}>
          <input required maxLength={80} aria-label="Имя участника" value={renameValue} onChange={e=>setRenameValue(e.target.value)}/><button type="submit">Сохранить</button>
          <button type="button" className="task-secondary" onClick={()=>setRenameId(null)}>Отмена</button>
        </form> : <button type="button" className="task-secondary" onClick={()=>{setRenameId(member.id);setRenameValue(member.name.startsWith('Участник ···')?'':member.name);}}>Изменить имя</button>}
      </div>)}
    </details>}
    <div className="shopping-tabs task-filters" role="group" aria-label="Фильтр дел">
      {taskFilters.map(({value,label})=><button
        key={value}
        type="button"
        className={filter===value?'selected':''}
        aria-pressed={filter===value}
        onClick={()=>{setFilter(value);setEditId(null);}}
      >{label}</button>)}
    </div>
    {filter==='mine'&&currentUserId===undefined&&<p className="muted">Открой приложение в Telegram, чтобы увидеть свои дела.</p>}
    <h3>В работе · {active.length}</h3>
    {!active.length&&<p className="muted">Пока нет активных дел</p>}
    {active.map(task=><div className="task-entry" key={task.id}>
      <div className="task-entry-main"><input aria-label={`Выполнить: ${task.title}`} type="checkbox" checked={!!task.done} onChange={()=>act('items/'+task.id,'PATCH',{done:true})}/>
        <div className="task-entry-body"><strong>{task.important?'❗ ':''}{task.title}</strong><small>{who(task)}{task.due_on?' · До '+task.due_on:''}</small></div>
        <button className="task-secondary" type="button" onClick={()=>editId===task.id?setEditId(null):beginEdit(task)}>Изменить</button>
      </div>
      {editId===task.id&&<div className="task-edit"><div className="task-fields"><label>Исполнитель<select value={draft.assigned_to} onChange={e=>setDraft(p=>({...p,assigned_to:e.target.value}))}><option value="">Общее дело</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><label>Срок<input type="date" value={draft.due_on} onChange={e=>setDraft(p=>({...p,due_on:e.target.value}))}/></label></div>
      <label className="task-priority"><input type="checkbox" checked={draft.important} onChange={e=>setDraft(p=>({...p,important:e.target.checked}))}/> Важное</label>
      <div className="task-actions"><button type="button" onClick={async()=>{await act('items/'+task.id,'PATCH',{assigned_to:draft.assigned_to?Number(draft.assigned_to):null,due_on:draft.due_on||null,important:draft.important});setEditId(null);}}>Сохранить</button><button className="task-secondary" type="button" onClick={()=>setEditId(null)}>Отмена</button></div></div>}
      <div className="task-actions"><button className="task-secondary" type="button" onClick={()=>{const d=new Date();d.setDate(d.getDate()+1);void act('items/'+task.id,'PATCH',{snoozed_until:d.toLocaleDateString('en-CA')});}}>Не напоминать до завтра</button><button className="task-secondary" type="button" onClick={()=>act('items/'+task.id,'DELETE')}>Удалить</button></div>
    </div>)}
    {completed.length>0&&<><h3>Выполнено · {completed.length}</h3>{completed.map(task=><div className="task-entry task-done" key={task.id}><strong>{task.title}</strong><button className="task-secondary" type="button" onClick={()=>act('items/'+task.id,'PATCH',{done:false})}>Вернуть</button></div>)}</>}
    <p className="muted task-footnote">Напоминания приходят через основного Telegram-бота один раз в день. Получатель должен предварительно открыть его и нажать /start.</p>
  </section>;
}
