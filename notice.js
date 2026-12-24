'use strict';
// The browser and the Worker use the same schema and payment engine.
// No contact information, filenames or arbitrary text in a quote.
const DealNotice=(()=>{
 const math=typeof module!=='undefined'?require('./purchase.js'):Purchase;
 const to='2k.sdelka@gmail.com';
 const programs={standard:'Стандартная ипотека',family:'Семейная ипотека',it:'ИТ-ипотека',crimea:'Крымская ипотека',own:'Своя ставка',parts:'Рассрочка',tranche:'Два транша',promo:'Ставка на время'};
 const amount=v=>Math.round(v*100)/100;
 function fields(c){
  const parts=c.mode==='parts',promo=c.mode==='promo',tranche=c.mode==='tranche',crimea=c.id==='crimea';
  const d={program:c.id||c.mode,price:c.price,down:c.down,months:c.rows.at(-1)[0],capital:!!c.hasCapital,
   extra:amount(c.extra),payment:amount(c.monthly),peak:amount(c.peak),total:amount(c.cost)};
  if(parts){
   d.style=c.style;
   if(['equal','split'].includes(c.style))d.step=c.step;
   else d.first=c.first;
   if(c.style==='split')Object.assign(d,{next:c.next,delay:c.delay});
   if(c.style==='staged')Object.assign(d,{change:c.change,later:c.later});
  }else{
   d.rate=c.rate;
   if(c.split)Object.assign(d,{limit:c.limit,market:c.market});
   if(crimea){
    d.area=c.area;d.priorClear=c.prior==='none';
    if(d.months>180)d.afterRate=c.afterRate;
   }
   if(promo||tranche)d.duration=c.duration;
   if(promo)d.early=c.early;
   if(tranche)Object.assign(d,{draw:c.draw,only:!!c.only});
  }
  return d;
 }
 function rebuild(d){
  if(!d||typeof d.program!=='string'||!Object.hasOwn(programs,d.program)||typeof d.capital!=='boolean')throw Error('program');
  for(const [k,v] of Object.entries(d)){
   if(k==='program'||k==='capital'||k==='priorClear'&&v===true||k==='only'&&typeof v==='boolean')continue;
   if(k==='style'&&typeof v==='string'&&['equal','split','fixed','staged'].includes(v))continue;
   if(!Number.isFinite(v)||v<0||v>1e11||amount(v)!==v)throw Error('value');
  }
  const mode=['tranche','parts','promo'].includes(d.program)?d.program:'loan';
  const id=mode==='loan'?d.program:undefined,split=d.limit!==undefined;
  if(split&&!['it','family'].includes(id))throw Error('split');
  if(id==='crimea'&&(d.priorClear!==true||d.rate!==8||d.down<math.minimumDown(d.price,20.1,8e6,false)))throw Error('crimea');
  const c=math.calculate({...d,mode,id,years:d.months/12,split,prior:d.priorClear?'none':'',family:id==='family',capital:0,hasCapital:d.capital});
  const canonical=fields(c);
  if(Object.keys(canonical).length!==Object.keys(d).length||Object.keys(canonical).some(k=>!Object.hasOwn(d,k)||d[k]!==canonical[k]))throw Error('mismatch');
  return c;
 }
 function valid(d){try{rebuild(d);return true}catch{return false}}
 function letter(d,receipt=''){
  const c=rebuild(d);
  const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2}),rub=v=>fmt(v)+' ₽',pct=v=>fmt(v)+'%';
  const subject='2К Сделка. Расчет '+(receipt?'№ '+receipt+' · ':'')+programs[d.program];
  const lines=[programs[d.program]+', '+d.months+' мес.','Стоимость квартиры '+rub(d.price),'Первый взнос '+rub(d.down),
    'Маткапитал во взносе: '+(d.capital?'есть':'нет'),(c.mode==='parts'?'Остаток ':'Кредит ')+rub(c.principal)];
  const row=i=>rub(c.rows[i][1]);
  if(c.mode==='parts'){
   const skip=d.style==='split'?1:0;
   if(skip)lines.push('Вторая часть взноса в месяце '+d.delay+', '+rub(d.next));
   if(d.step){
    lines.push('С месяца '+c.rows[skip][0]+', '+({1:'ежемесячно',3:'раз в квартал',6:'раз в полгода'})[d.step]+' по '+row(skip));
   }else{
    lines.push('Месяцы 1–'+(d.change||d.months-1)+' по '+rub(d.first));
    if(d.change)lines.push('Месяцы '+(d.change+1)+'–'+(d.months-1)+' по '+rub(d.later));
   }
   lines.push('Последний платеж в месяце '+d.months+', '+rub(c.last));
  }else{
   if(c.id==='crimea')lines.push('Площадь '+fmt(d.area)+' м², '+rub(d.price/d.area)+' за м²');
   if(c.split)lines.push('Льготная часть '+rub(d.limit)+' под '+pct(d.rate),'Рыночная часть '+rub(c.principal-d.limit)+' под '+pct(d.market));
   else if(c.mode==='promo')lines.push('Первые '+d.duration+' мес. под '+pct(d.early)+', затем '+pct(d.rate));
   else lines.push('Начальная ставка '+pct(d.rate));
   if(c.mode==='tranche')lines.push('Первый транш '+rub(d.draw)+(d.only?', только проценты':', с погашением долга'),'После '+d.duration+' мес. второй транш '+rub(c.principal-d.draw));
   lines.push('Первый платеж '+row(0));
   if(d.duration)lines.push('С месяца '+(d.duration+1)+' по '+row(d.duration));
   if((c.family||c.id==='crimea')&&d.months>180)lines.push('Сценарий с 16-го года при '+pct(c.family?d.rate+4:d.afterRate)+(c.split?' на льготную часть':'')+', платеж '+row(180));
   lines.push('Проценты за весь срок '+rub(c.interest));
  }
  lines.push('Максимальный платеж '+rub(d.peak),'Разовые расходы '+rub(d.extra),'Итого с расходами '+rub(d.total),'Предварительный расчет без данных клиента. Условия нужно подтвердить.');
  return {to,subject,text:lines.join('\n')};
 }
 function bind(){
  const el=id=>document.getElementById(id),button=el('finishDeal'),box=el('noticeBox'),state=el('noticeState'),mail=el('mailDeal');
  const recent=new Map(),storage='2k:pending-calculation:v2';
  let active=null,busy=false;
  // Retain only unconfirmed submissions in this tab, reusing their original request IDs.
  function remember(){
   const pending=[...recent].filter(([,r])=>!r.receipt&&!r.rejected&&Date.now()-r.at<86400000);
   try{
    if(pending.length)sessionStorage.setItem(storage,JSON.stringify(pending));
    else sessionStorage.removeItem(storage);
   }catch{}
  }
  try{
   for(const [key,r] of JSON.parse(sessionStorage.getItem(storage)||'[]')){
    if(Date.now()-r.at<86400000&&valid(JSON.parse(key)))recent.set(key,{id:r.id,at:r.at});
   }
  }catch{}
  function paint(){
   const r=recent.get(active);
   button.disabled=!active||busy;
   button.firstChild.nodeValue=busy?'Сохраняю… ':r?.receipt?'Показать результат ':r?'Повторить сохранение ':'Завершить расчет ';
   box.hidden=!r;mail.hidden=true;mail.removeAttribute('href');
   if(!r)return;
   if(!r.receipt){
    state.textContent=r.waiting?'Сохраняю расчет в кабинете…':r.error||'Нет подтверждения от кабинета. Проверьте связь и повторите сохранение.';
    return;
   }
   const messages={accepted:'Почтовый сервис принял письмо.',sending:'Письмо отправляется.',off:'Автопочта не подключена. При желании отправьте копию вручную.',limited:'Лимит писем исчерпан. Можно отправить копию вручную.',unconfirmed:'Почта не подтвердила отправку. Расчет доступен в кабинете.'};
   state.textContent='Расчет № '+r.receipt+' сохранен в кабинете на 24 часа. '+messages[r.mail];
   if(r.mail==='off'||r.mail==='limited'||r.mail==='unconfirmed'){
    const msg=letter(JSON.parse(active),r.receipt);
    mail.textContent='Открыть письмо';
    mail.href='mailto:'+to+'?subject='+encodeURIComponent(msg.subject)+'&body='+encodeURIComponent(msg.text);mail.hidden=false;
   }
  }
  async function save(key){
   const record=recent.get(key)||{id:crypto.randomUUID(),at:Date.now()};
   if(record.receipt||record.waiting||Date.now()-record.at>=86400000)return;
   record.waiting=true;recent.set(key,record);busy=true;remember();paint();
   try{
    const reply=await fetch(new URL('calculation',Loans.ratesUrl),{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({id:record.id,data:JSON.parse(key)}),signal:AbortSignal.timeout(11000),keepalive:true});
    const result=await reply.json();
    if(reply.ok&&result.saved===true&&/^R\d{6,}$/.test(result.receipt)){
     record.receipt=result.receipt;record.mail=result.mail;
    }else if(reply.status===429)record.error='Много расчетов. Повторите сохранение через минуту.';
    else if([400,409,422].includes(reply.status)){
     record.rejected=true;record.error='Сервер отклонил расчет. Проверьте условия и обновите страницу.';
    }else throw Error();
   }catch{record.error='Нет подтверждения от кабинета. Проверьте связь и повторите сохранение.'}
   finally{record.waiting=false;busy=false;remember();paint()}
  }
  button.onclick=()=>{
   if(!active||busy)return;
   el('estimate').scrollIntoView({block:'start'});
   save(active);
  };
  async function retry(){
   for(const [key,r] of recent)if(!busy&&!r.receipt&&!r.rejected)await save(key);
  }
  window.addEventListener('online',retry);
  if(recent.size&&navigator.onLine)queueMicrotask(retry);
  return {update(c){
   const d=c&&fields(c);
   active=d&&Object.hasOwn(programs,d.program)?JSON.stringify(d):null;
   if(recent.has(active)&&Date.now()-recent.get(active).at>=86400000)recent.delete(active);
   paint();
  },reset(){for(const [k,r] of recent)if(r.receipt||r.rejected)recent.delete(k)}};
 }
 return {fields,letter,valid,rebuild,programs,bind};
})();
if(typeof module!=='undefined')module.exports=DealNotice;
