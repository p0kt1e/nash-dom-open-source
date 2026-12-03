import PetHealthPanel, { type PetHealth } from '../PetHealthPanel';
import HomePage from '../pages/HomePage';
import InventorySection from '../components/InventorySection';
import BottomNav from '../components/BottomNav';
import Toast from '../components/Toast';
import ShoppingPage, { type ShoppingItem, type ShoppingEvent } from '../pages/ShoppingPage';
import TasksPage, { type FamilyMember } from '../pages/TasksPage';
import {useEffect,useState} from 'react';
import type { AnyRow, Tab } from '../types';
type PetRow=AnyRow & {id:number;name:string;notes?:string};




// Explicit production API fallback for Cloudflare Pages preview builds.
// Vite embeds VITE_API_URL at build time; missing env otherwise generates an invalid fetch URL.
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const apiBaseUrl = configuredApiUrl || 'https://nash-dom-api.polinaeliseeva4.workers.dev';
async function api(path:string,method='GET',data?:unknown){const r=await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/api/${path}`,{method,headers:{'Content-Type':'application/json','X-Telegram-Init-Data':window.Telegram?.WebApp?.initData || ''},body:data===undefined?undefined:JSON.stringify(data)});if(!r.ok){let detail='Ошибка запроса';try{const v=await r.json();detail=typeof v.detail==='string'?v.detail:JSON.stringify(v.detail)}catch{}throw Error(detail)}return r.json()}
const money=(n:number)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n||0);
export default function App(){
 const[tab,setTab]=useState<Tab>(new URLSearchParams(window.location.search).get('tab')==='tasks'?'tasks':'home');const[items,setItems]=useState<Record<string,AnyRow[]>>({tasks:[],shopping:[]});
 const[stock,setStock]=useState<AnyRow[]>([]),[pets,setPets]=useState<PetRow[]>([]),[expenses,setExpenses]=useState<AnyRow[]>([]),[budgets,setBudgets]=useState<AnyRow[]>([]),[analytics,setAnalytics]=useState<AnyRow>({spending:[],consumption:[],total:0});const[menu,setMenu]=useState<AnyRow[]>([]);
 const[petHealth,setPetHealth]=useState<PetHealth[]>([]);
 const[members,setMembers]=useState<FamilyMember[]>([]);
 const[shoppingHistory,setShoppingHistory]=useState<ShoppingEvent[]>([]);
 const[error,setError]=useState(''),[notice,setNotice]=useState(''),[value,setValue]=useState('');
 const[inv,setInv]=useState({name:'',category:'cat_food',unit:'кг',quantity:'0',threshold:'0'});
 const[expense,setExpense]=useState({category:'Продукты',amount:'',description:'',spent_on:new Date().toLocaleDateString('en-CA')});
 const[budgetDraft,setBudgetDraft]=useState({category:'Продукты',monthly_limit:''});
 const[menuDraft,setMenuDraft]=useState({day:new Date().toLocaleDateString('en-CA'),meal:'Ужин',title:''});
 async function refresh(){try{const [tasks,shopping,s,p,e,b,a,m,h,history,family]=await Promise.all([api('items/tasks'),api('items/shopping'),api('inventory'),api('pets'),api('expenses'),api('budgets'),api('analytics'),api('menu'),api('pet-health'),api('items/shopping/history'),api('family-members')]);setItems({tasks,shopping});setStock(s);setPets(p);setExpenses(e);setBudgets(b);setAnalytics(a);setMenu(m);setPetHealth(h);setShoppingHistory(history);setMembers(family);setError('')}catch(err){setError(String(err))}}
 useEffect(()=>{refresh()},[]);
 async function act(path:string,method:string,data?:unknown){try{await api(path,method,data);setNotice('Сохранено');await refresh()}catch(err){setError(String(err))}}
 async function shoppingAct(path:string,method:string,data?:unknown):Promise<boolean>{try{await api(path,method,data);await refresh();setNotice('Список обновлён');return true}catch(err){setError(String(err));return false}}
 function openStock(name:string){setInv(p=>({...p,name}));setTab('food')}
 async function savePetHealth(petId:number,kind:PetHealth['kind'],last:string,next:string):Promise<boolean>{try{await api('pet-health','PUT',{pet_id:petId,kind,last_done_on:last,next_due_on:next||null});setNotice('Даты сохранены');await refresh();return true}catch(err){setError(String(err));return false}}

 const today=new Date().toLocaleDateString('en-CA');

 return <main><header><small>Семейное пространство</small><h1>Наш дом</h1><p>Планы, покупки и забота о доме</p></header>{error&&<p className="error" role="alert">{error} <button className="tiny" onClick={()=>setError('')}>×</button></p>}<Toast notice={notice} onDismiss={()=>setNotice('')}/>
 {tab==='home'&&<HomePage menu={menu} today={today} stock={stock} tasks={items.tasks} analytics={analytics} onNavigate={setTab}/>}
 {tab==='food'&&<><section className="card"><h2>Меню</h2><form className="stack" onSubmit={e=>{e.preventDefault();act('menu','PUT',menuDraft);setMenuDraft(p=>({...p,title:''}))}}><input type="date" value={menuDraft.day} onChange={e=>setMenuDraft(p=>({...p,day:e.target.value}))}/><select value={menuDraft.meal} onChange={e=>setMenuDraft(p=>({...p,meal:e.target.value}))}>{['Завтрак','Обед','Ужин','Перекус'].map(x=><option key={x}>{x}</option>)}</select><input required placeholder="Название блюда" value={menuDraft.title} onChange={e=>setMenuDraft(p=>({...p,title:e.target.value}))}/><button>Добавить / заменить</button></form>{menu.map(x=><div className="meal" key={x.day+x.meal}><small>{x.day} · {x.meal}</small><strong>{x.title}</strong></div>)}</section><InventorySection stock={stock} inv={inv} setInv={setInv} act={act} shopping={items.shopping} onAddToShopping={title=>shoppingAct('items/shopping','POST',{title})}/></>}
 {tab==='shopping'&&<ShoppingPage entries={items.shopping as ShoppingItem[]} history={shoppingHistory} stock={stock as {id:number;name:string;unit:string}[]} onAdd={(title,quantity)=>shoppingAct('items/shopping','POST',{title,quantity})} onToggle={(id,done)=>shoppingAct('items/'+id,'PATCH',{done})} onDelete={id=>shoppingAct('items/'+id,'DELETE')} onRestock={(id,amount)=>shoppingAct('inventory/'+id+'/movement','POST',{delta:amount,note:'Из списка покупок'})} onOpenStock={openStock}/>}
 {tab==='tasks'&&<TasksPage entries={items.tasks as any} members={members} act={act}/>}
 {tab==='tasks'&&<PetHealthPanel pets={pets} entries={petHealth} save={savePetHealth}/>} 

 {tab==='finance'&&<><section className="card"><h2>Семейные расходы</h2><strong className="big">{money(analytics.total)}</strong><p className="muted">За {analytics.month} · только внесённые покупки</p><form className="stack" onSubmit={e=>{e.preventDefault();act('expenses','POST',{...expense,amount:Number(expense.amount)});setExpense(p=>({...p,amount:'',description:''}))}}><input placeholder="Категория" required value={expense.category} onChange={e=>setExpense(p=>({...p,category:e.target.value}))}/><input placeholder="На что потратили" required value={expense.description} onChange={e=>setExpense(p=>({...p,description:e.target.value}))}/><input type="number" min="0.01" step="0.01" placeholder="Сумма ₽" required value={expense.amount} onChange={e=>setExpense(p=>({...p,amount:e.target.value}))}/><input type="date" value={expense.spent_on} onChange={e=>setExpense(p=>({...p,spent_on:e.target.value}))}/><button>Записать расход</button></form>{analytics.spending.map((x:AnyRow)=><div className="item" key={x.category}><span>{x.category}</span><b>{money(x.total)}</b></div>)}</section><section className="card"><h2>Бюджет по категориям</h2><form className="stack" onSubmit={e=>{e.preventDefault();act('budgets','PUT',{category:budgetDraft.category,monthly_limit:Number(budgetDraft.monthly_limit)})}}><input required value={budgetDraft.category} onChange={e=>setBudgetDraft(p=>({...p,category:e.target.value}))} placeholder="Категория"/><input required min="0" type="number" placeholder="Лимит в месяц ₽" value={budgetDraft.monthly_limit} onChange={e=>setBudgetDraft(p=>({...p,monthly_limit:e.target.value}))}/><button>Сохранить лимит</button></form>{budgets.map(x=>{const spent=analytics.spending.find((y:AnyRow)=>y.category===x.category)?.total||0;return <div className="meal" key={x.category}><strong>{x.category}</strong><small>{money(spent)} из {money(x.monthly_limit)} {spent>x.monthly_limit?'⚠️ Превышен':''}</small><div className="progress"><div style={{width:`${x.monthly_limit?Math.min(100,spent/x.monthly_limit*100):100}%`}}/></div></div>})}</section><section className="card"><h2>Последние расходы</h2>{expenses.slice(0,15).map(x=><div className="item" key={x.id}><span>{x.description}<small className="muted"> · {x.spent_on} · {x.category}</small></span><b>{money(x.amount)}</b><button className="delete" onClick={()=>act('expenses/'+x.id,'DELETE')}>×</button></div>)}</section></>}
 <BottomNav active={tab} onSelect={key=>{setTab(key);setValue('');setNotice('')}}/></main>
}
