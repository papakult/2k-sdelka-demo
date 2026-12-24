'use strict';
(()=>{
 const form=document.querySelector('#auth'),pin=document.querySelector('#pin');
 const status=document.querySelector('#loginStatus'),unlock=document.querySelector('#unlock');
 const privateHost=document.querySelector('meta[name=mode]').content==='private';
 function script(src){
  return new Promise((ok,fail)=>{
   const el=document.createElement('script');el.src=src;el.onload=ok;el.onerror=fail;document.head.append(el);
  });
 }
 const invite=readInvite();
 function readInvite(){
  const fragment=location.hash;
  if(fragment)history.replaceState(null,'',location.pathname+location.search);
  if(!/^#e=[a-f0-9]{64}$/.test(fragment))return null;
  return Uint8Array.from(fragment.slice(3).match(/../g),byte=>parseInt(byte,16));
 }
 window.addEventListener('hashchange',()=>{if(location.hash)location.reload()});
 if(!invite){
  form.onsubmit=e=>e.preventDefault();
  return;
 }
 document.querySelector('#credentials').hidden=false;
 pin.disabled=false;
 const hint='Введите 8 цифр. Кабинет откроется автоматически.';
 status.textContent=hint;
 let busy=false;
 pin.oninput=()=>{
  if(busy)return;
  pin.value=pin.value.replace(/[^0-9]/g,'').slice(0,8);
  pin.removeAttribute('aria-invalid');status.classList.remove('error');status.textContent=hint;
  unlock.disabled=pin.value.length!==8;
  if(!unlock.disabled)login();
 };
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
 form.onsubmit=e=>{e.preventDefault();login()};
 async function login(){
  if(busy||!/^\d{8}$/.test(pin.value))return;
  busy=true;
  const pass=pin.value;
  pin.readOnly=true;unlock.disabled=true;status.textContent='Проверяю доступ…';
  let packet,app;
  try{
   const r=await fetch('office.bin?v=7',{cache:'no-store'});if(!r.ok)throw Error();
   packet=await r.arrayBuffer();
   app=await open(invite.slice(),pass,packet);
   form.reset();
   await Promise.all(['../loans.js?v=7','ocr/tesseract.min.js','pdf/pdf-lib.min.js','pdf/fontkit.min.js'].map(script));
   const src=URL.createObjectURL(new Blob([app.code],{type:'text/javascript'}));
   document.body.innerHTML=app.html;
   try{await script(src)}finally{URL.revokeObjectURL(src)}
   invite.fill(0);
  }catch(error){
   busy=false;pin.readOnly=false;pin.value='';
   pin.setAttribute('aria-invalid','true');status.classList.add('error');
   status.textContent=error.name==='OperationError'?'Проверьте пароль и персональную ссылку. Попробуйте еще раз.':'Не удалось открыть кабинет. Проверьте соединение и повторите вход.';
   if(!form.isConnected)location.reload();
   else pin.focus();
  }
 }
 window.addEventListener('pagehide',()=>{form.reset();invite.fill(0)});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
