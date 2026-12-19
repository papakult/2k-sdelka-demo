'use strict';
(()=>{
 const pick=document.querySelector('#key'),form=document.querySelector('#auth'),pin=document.querySelector('#pin');
 const status=document.querySelector('#loginStatus'),unlock=document.querySelector('#unlock');
 const privateHost=document.querySelector('meta[name=mode]').content==='private';
 function script(src){
  return new Promise((ok,fail)=>{
   const el=document.createElement('script');el.src=src;el.onload=ok;el.onerror=fail;document.head.append(el);
  });
 }
 pick.onchange=()=>{document.querySelector('#keyLabel span').textContent=pick.files.length?'Файл выбран. Заменить':'Выбрать файл ключа'};
 async function open(bytes,pass,packet){
  const material=new Uint8Array(40);material.set(bytes);material.set(new TextEncoder().encode(pass),32);
  const input=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);
  material.fill(0);bytes.fill(0);
  const derived=await crypto.subtle.deriveBits({name:'PBKDF2',salt:packet.slice(0,16),iterations:600000,hash:'SHA-256'},input,512);
  const key=await crypto.subtle.importKey('raw',derived.slice(0,32),{name:'AES-GCM'},false,['decrypt']);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(16,28)},key,packet.slice(28));
  if(privateHost){
   const proof=Array.from(new Uint8Array(derived,32),v=>v.toString(16).padStart(2,'0')).join('');
   const res=await fetch('../session/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({proof})});
   if(!res.ok)throw Error('session');
  }
  new Uint8Array(derived).fill(0);
  return JSON.parse(new TextDecoder().decode(plain));
 }
 form.onsubmit=async e=>{
  e.preventDefault();
  if(unlock.disabled)return;
  if(pick.files[0]?.size!==32||!/^\d{8}$/.test(pin.value)){
    status.textContent='Проверьте файл ключа и восемь цифр пароля.';return;
  }
  unlock.disabled=true;status.textContent='Проверяю доступ…';
  let packet,app;
  try{
   const r=await fetch('office.bin',{cache:'no-store'});if(!r.ok)throw Error();
   packet=await r.arrayBuffer();
   app=await open(new Uint8Array(await pick.files[0].arrayBuffer()),pin.value,packet);
   form.reset();
   await Promise.all(['../loans.js?v=3','ocr/tesseract.min.js','pdf/pdf-lib.min.js','pdf/fontkit.min.js'].map(script));
   const src=URL.createObjectURL(new Blob([app.code],{type:'text/javascript'}));
   document.body.innerHTML=app.html;
   try{await script(src)}finally{URL.revokeObjectURL(src)}
  }catch{
   pin.value='';unlock.disabled=false;
   status.textContent=!packet||app?'Не удалось открыть кабинет. Обновите страницу и проверьте соединение.':'Доступ не подтвержден. Проверьте ключ и пароль.';
   if(!form.isConnected)location.reload();
  }
 };
 window.addEventListener('pagehide',()=>{form.reset()});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
