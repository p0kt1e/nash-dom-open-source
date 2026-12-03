import { useState, type FormEvent } from 'react';
import { Archive, Check, PackagePlus, Plus, RotateCcw, ShoppingBasket, Trash2 } from 'lucide-react';

export type ShoppingItem = {
  id: number;
  title: string;
  done: number | boolean;
  quantity?: string;
  created_at?: string;
  completed_at?: string | null;
};
export type ShoppingEvent = {
  id: number;
  item_id: number;
  title: string;
  quantity: string;
  action: 'purchased' | 'restored';
  occurred_at: string;
};
type Stock = {id:number; name:string; unit:string};
type Props = {
  entries: ShoppingItem[];
  history: ShoppingEvent[];
  stock: Stock[];
  onAdd: (title:string,quantity:string) => Promise<boolean>;
  onToggle: (id:number,done:boolean) => Promise<boolean>;
  onDelete: (id:number) => Promise<boolean>;
  onRestock: (id:number,amount:number) => Promise<boolean>;
  onOpenStock: (name:string) => void;
};
const formatDate = (value?:string|null) => {
  if (!value) return 'Дата неизвестна';
  const parsed = new Date(value.replace(' ', 'T') + (value.includes('Z') ? '' : 'Z'));
  return Number.isNaN(parsed.getTime()) ? 'Дата неизвестна' : new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Moscow'}).format(parsed);
};
export default function ShoppingPage({entries,history,stock,onAdd,onToggle,onDelete,onRestock,onOpenStock}:Props){
  const [view,setView] = useState<'list'|'history'>('list');
  const [title,setTitle] = useState('');
  const [quantity,setQuantity] = useState('');
  const [busy,setBusy] = useState(false);
  const [restock,setRestock] = useState<ShoppingItem|null>(null);
  const [restockAmount,setRestockAmount] = useState('');
  const pending=entries.filter(item=>!item.done);
  const completed=entries.filter(item=>!!item.done);
  const matching=restock ? stock.find(item=>item.name.trim().toLocaleLowerCase('ru')===restock.title.trim().toLocaleLowerCase('ru')) : undefined;
  async function submit(e:FormEvent){
    e.preventDefault();
    const name=title.trim();
    if (!name || busy) return;
    setBusy(true);
    try {if(await onAdd(name,quantity.trim())) {setTitle('');setQuantity('');setView('list');}} finally {setBusy(false);}
  }
  async function toggle(item:ShoppingItem,done:boolean){
    if(busy)return;
    setBusy(true);
    try {if(await onToggle(item.id,done)) {setRestock(done?item:null);setRestockAmount('');}} finally{setBusy(false);}
  }
  async function sendRestock(){
    const amount=Number(restockAmount.replace(',','.'));
    if(!matching || !Number.isFinite(amount) || amount<=0 || busy)return;
    setBusy(true);
    try {if(await onRestock(matching.id,amount)){setRestock(null);setRestockAmount('');}}finally{setBusy(false);}
  }
  return <section className="card shopping-page">
    <div className="shopping-title"><div><small className="shopping-eyebrow">Для нашего дома</small><h2>Покупки</h2></div><span className="shopping-count" aria-label={`${pending.length} осталось купить`}>{pending.length} осталось</span></div>
    <div className="shopping-tabs" role="group" aria-label="Вид покупок">
      <button type="button" className={view==='list'?'selected':''} aria-pressed={view==='list'} onClick={()=>setView('list')}><ShoppingBasket size={17}/> Список</button>
      <button type="button" className={view==='history'?'selected':''} aria-pressed={view==='history'} onClick={()=>{setView('history');setRestock(null)}}><Archive size={17}/> История</button>
    </div>
    {view==='list' && <>
      <form className="shopping-add" onSubmit={submit}>
        <label className="shopping-field"><span className="sr-only">Название покупки</span><input required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Что купить?"/></label>
        <label className="shopping-quantity"><span className="sr-only">Количество, необязательно</span><input maxLength={32} value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="2 шт (необяз.)"/></label>
        <button type="submit" disabled={busy || !title.trim()} aria-label="Добавить покупку"><Plus size={19}/><span>Добавить</span></button>
      </form>
      {pending.length ? <div className="shopping-items" aria-label="Нужно купить">{pending.map(item=><div className="shopping-item" key={item.id}>
        <label className="shopping-check"><input type="checkbox" checked={false} disabled={busy} onChange={()=>toggle(item,true)}/><span className="shopping-item-text"><strong>{item.title}</strong>{item.quantity&&<small>{item.quantity}</small>}</span></label>
        <button type="button" className="shopping-icon-button" aria-label={`Удалить ${item.title}`} disabled={busy} onClick={async()=>{if(window.confirm(`Убрать «${item.title}» из списка?`)){setBusy(true);try{await onDelete(item.id)}finally{setBusy(false)}}}}><Trash2 size={17}/></button>
      </div>)}</div> : <div className="shopping-empty"><ShoppingBasket aria-hidden="true" size={25}/><p>Всё куплено! Добавь то, что понадобится дома.</p></div>}
      {restock && <div className="shopping-restock" role="region" aria-label="Пополнение запасов">
        <div className="shopping-restock-top"><PackagePlus size={19}/><strong>«{restock.title}» куплено</strong><button type="button" className="shopping-close" onClick={()=>setRestock(null)} aria-label="Закрыть предложение">×</button></div>
        <p>Добавить покупку в запасы дома?</p>
        {matching ? <div className="shopping-restock-controls"><label>Сколько добавить ({matching.unit})?<input type="number" min="0.001" step="any" value={restockAmount} onChange={e=>setRestockAmount(e.target.value)} placeholder="Количество"/></label><button type="button" disabled={busy||!(Number(restockAmount)>0)} onClick={sendRestock}>Пополнить</button></div> : <button type="button" className="outline" onClick={()=>onOpenStock(restock.title)}>Открыть запасы</button>}
      </div>}
      {completed.length>0&&<div className="shopping-completed"><h3><Check size={17}/> Куплено <span>{completed.length}</span></h3>{completed.map(item=><div className="shopping-item shopping-item--done" key={item.id}>
        <label className="shopping-check"><input type="checkbox" checked disabled={busy} onChange={()=>toggle(item,false)}/><span className="shopping-item-text"><strong>{item.title}</strong><small>{[item.quantity,formatDate(item.completed_at)].filter(Boolean).join(' · ')}</small></span></label>
        <button className="shopping-icon-button" type="button" disabled={busy} aria-label={`Вернуть ${item.title} в список`} onClick={()=>toggle(item,false)}><RotateCcw size={17}/></button>
      </div>)}</div>}
    </>}
    {view==='history'&&<div className="shopping-history">
      <p className="muted">Сохраняем покупки и возвраты в список. Старые события, записанные до обновления, не имеют точной даты.</p>
      {history.length ? history.map(event=><div className="shopping-history-row" key={event.id}><span className="shopping-history-icon">{event.action==='purchased'?<Check size={17}/>:<RotateCcw size={17}/>}</span><span><strong>{event.title}</strong><small>{event.action==='purchased'?'Куплено':'Возвращено в список'}{event.quantity?` · ${event.quantity}`:''} · {formatDate(event.occurred_at)}</small></span></div>) : <p className="shopping-empty">История пока пуста. Новые покупки появятся здесь после отметки.</p>}
    </div>}
  </section>;
}
