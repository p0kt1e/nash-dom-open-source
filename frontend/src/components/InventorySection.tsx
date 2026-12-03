import type { AnyRow } from '../types';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { categories } from '../types';
type InventoryDraft={name:string;category:string;unit:string;quantity:string;threshold:string};
export default function InventorySection({stock,inv,setInv,act,shopping,onAddToShopping}:{stock:AnyRow[];inv:InventoryDraft;setInv:Dispatch<SetStateAction<InventoryDraft>>;act:(path:string,method:string,data?:unknown)=>Promise<void>;shopping:AnyRow[];onAddToShopping:(title:string)=>Promise<boolean>})
{
const [addingToShopping,setAddingToShopping]=useState(false);
const shoppingTitles = new Set(shopping.filter(item => !item.done).map(item => normalizeTitle(item.title)));
async function addToShopping(title:string) {
  if (addingToShopping || shoppingTitles.has(normalizeTitle(title))) return;
  setAddingToShopping(true);
  try {
    await onAddToShopping(title);
  } finally {
    setAddingToShopping(false);
  }
}

const allowed=['food','household','other','cat_food','litter'];const visible=stock.filter(x=>allowed.includes(x.category));const category=allowed.includes(inv.category)?inv.category:allowed[0];return <section className="card"><h2>{'Запасы дома'}</h2>{visible.length?visible.map(x=>{
const alreadyListed = shoppingTitles.has(normalizeTitle(x.name));
return <div className="meal" key={x.id}><strong>{x.name} · {x.quantity} {x.unit}</strong><small>{categories[x.category]} · {x.low?'⚠️ Пора пополнить':'В запасе'}{x.days_left!==null?' · ~'+x.days_left+' дн.':''}</small><div className="actions">
{x.low && <button type="button" className="outline" disabled={alreadyListed || addingToShopping} onClick={()=>void addToShopping(x.name)}>
  {alreadyListed ? 'Уже в покупках' : 'В список покупок'}
</button>}
<button className="outline" onClick={()=>{const n=prompt('Сколько добавили ('+x.unit+')?');if(n&&Number(n)>0)act('inventory/'+x.id+'/movement','POST',{delta:Number(n),note:'Пополнение'})}}>+ Купили</button><button className="outline" onClick={()=>{const n=prompt('Сколько израсходовали ('+x.unit+')?');if(n&&Number(n)>0)act('inventory/'+x.id+'/movement','POST',{delta:-Number(n),note:'Расход'})}}>− Расход</button><button className="delete" onClick={()=>{if(confirm('Удалить запас и всю историю?'))act('inventory/'+x.id,'DELETE')}}>×</button></div></div>}):<p className="muted">Запасов пока нет. Добавь первый ниже.</p>}<h3>Добавить запас</h3><form className="stack" onSubmit={e=>{e.preventDefault();act('inventory','POST',{...inv,category,quantity:Number(inv.quantity),threshold:Number(inv.threshold)});setInv(p=>({...p,name:'',quantity:'0'}))}}><input required placeholder={'Например, рис или корм'} value={inv.name} onChange={e=>setInv(p=>({...p,name:e.target.value}))}/><div className="split"><select value={category} onChange={e=>setInv(p=>({...p,category:e.target.value}))}>{allowed.map(key=><option key={key} value={key}>{categories[key]}</option>)}</select><select value={inv.unit} onChange={e=>setInv(p=>({...p,unit:e.target.value}))}>{['кг','г','л','мл','шт'].map(x=><option key={x}>{x}</option>)}</select></div><label>Сейчас есть <input type="number" min="0" step="any" value={inv.quantity} onChange={e=>setInv(p=>({...p,quantity:e.target.value}))}/></label><label>Порог «мало» <input type="number" min="0" step="any" value={inv.threshold} onChange={e=>setInv(p=>({...p,threshold:e.target.value}))}/></label><button>Добавить запас</button></form></section>}

function normalizeTitle(title:string) {
  return title.trim().toLocaleLowerCase('ru');
}
