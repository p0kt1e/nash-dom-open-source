import { useEffect } from 'react';
export default function Toast({notice,onDismiss}:{notice:string;onDismiss:()=>void}){
useEffect(()=>{if(!notice)return;const t=setTimeout(onDismiss,2800);return ()=>clearTimeout(t)},[notice]);
return notice?<div className="toast" role="status" onClick={onDismiss}>{notice}</div>:null;
}
