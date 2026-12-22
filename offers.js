'use strict';
const Offers=(()=>{
 const items=[
  {id:'tea',name:'ЖК Чайные холмы',city:'so',location:'Сочи, Дагомыс'},
  {id:'ava',name:'AVA Group',city:'so',location:'Сочи'},
  {id:'alpika',name:'Альпика Групп',city:'so',location:'Сочи'},
  {id:'incity',name:'ИНСИТИ',city:'kr',location:'Краснодар'},
  {id:'dogma',name:'DOGMA',city:'kr',location:'Краснодар'},
  {id:'family',name:'СК Семья',city:'kr',location:'Краснодар'}
 ];
 const valid=s=>Number.isSafeInteger(s?.revision)&&s.revision>=0&&Object.keys(s).length===2&&
    Array.isArray(s.enabled)&&s.enabled.length<=items.length&&new Set(s.enabled).size===s.enabled.length&&
    s.enabled.every(id=>items.some(o=>o.id===id));
 const remote='https://sdelka-2k-visibility.trenershelest.workers.dev/v1/visibility';
 async function request(url,options={},timeout=8000){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);
  try{
   const response=await fetch(url,{...options,signal:ctrl.signal,redirect:'error',cache:'no-store',
    credentials:'same-origin',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error(String(response.status));
   const state=await response.json();
   if(!valid(state))throw Error('visibility');
   return state;
  }finally{clearTimeout(timer)}
 }
 function read(timeout){
  return request(location.hostname==='papakult.github.io'?remote:'/offers.json',{},timeout);
 }
 return {items,valid,read,request,remote};
})();
if(typeof module!=='undefined')module.exports=Offers;
