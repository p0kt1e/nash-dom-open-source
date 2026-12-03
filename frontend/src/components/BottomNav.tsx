import { House, Utensils, ListChecks, ShoppingBasket, Wallet } from 'lucide-react';
import type { Tab } from '../types';
const tabs: {key:Tab;label:string;Icon:typeof House}[]=[
 {key:'home',label:'Главная',Icon:House},
 {key:'food',label:'Продукты',Icon:Utensils},
 {key:'shopping',label:'Покупки',Icon:ShoppingBasket},
 {key:'tasks',label:'Дела',Icon:ListChecks},
 {key:'finance',label:'Бюджет',Icon:Wallet},
];
export default function BottomNav({active,onSelect}:{active:Tab;onSelect:(tab:Tab)=>void}){
return <nav aria-label="Разделы приложения">{tabs.map(({key,label,Icon})=><button type="button" key={key} aria-current={active===key?'page':undefined} className={active===key?'active':''} onClick={()=>onSelect(key)}><Icon aria-hidden="true" size={19} strokeWidth={1.8}/><span>{label}</span></button>)}</nav>;
}
