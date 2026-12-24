'use strict';
// Only a fixed numeric summary can leave the calculator. No names, URLs or document fields.
const DealNotice=(()=>{
 const to='2k.sdelka@gmail.com';
 const programs={standard:'Стандартная ипотека',family:'Семейная ипотека',it:'ИТ-ипотека',crimea:'Крымская ипотека',own:'Своя ставка',parts:'Рассрочка',tranche:'Два транша',promo:'Ставка на время'};
 const amount=v=>Math.round(v*100)/100;
 function fields(c){
  const next=c.mode==='promo'||c.mode==='tranche'?c.duration:c.id==='crimea'||c.family?180:0;
  return {program:c.id||c.mode,price:c.price,down:c.down,months:c.rows.at(-1)[0],capital:c.hasCapital,
   rate:c.mode==='parts'?0:c.mode==='promo'?c.early:c.rate,
   payment:amount(c.monthly),peak:amount(c.peak),total:amount(c.cost),
   switchMonth:next&&c.rows[next]?next+1:0,second:next&&c.rows[next]?amount(c.rows[next][1]):0};
 }
 function valid(d){
  const keys=['price','down','months','rate','payment','peak','total','switchMonth','second'];
  return !!d&&typeof d.program==='string'&&Object.hasOwn(programs,d.program)&&typeof d.capital==='boolean'&&
   Object.keys(d).length===keys.length+2&&keys.every(k=>Number.isFinite(d[k])&&d[k]>=0&&d[k]<=1e11&&amount(d[k])===d[k])&&
   d.price>=100000&&d.price<=999999999&&d.down<d.price&&d.rate<=100&&d.months>=1&&d.months<=480&&Number.isInteger(d.months)&&
   d.payment<=d.peak&&d.switchMonth<=d.months&&Number.isInteger(d.switchMonth)&&d.total>=d.price;
 }
 function letter(d){
  if(!valid(d))throw Error('Некорректный расчет');
  const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2}),rub=v=>fmt(v)+' ₽';
  const subject='2К Сделка. Расчет менеджера · '+programs[d.program];
  const text=[programs[d.program]+', '+d.months+' мес.','Стоимость квартиры '+rub(d.price),'Первый взнос '+rub(d.down),
    'Маткапитал во взносе: '+(d.capital?'есть':'нет'),'Остаток после взноса '+rub(d.price-d.down),
    d.program!=='parts'?'Начальная ставка '+fmt(d.rate)+'%':'','Первый платеж '+rub(d.payment),
    d.switchMonth?'Платеж в '+d.switchMonth+'-м месяце '+rub(d.second):'','Максимальный платеж '+rub(d.peak),
    'Итого с расходами '+rub(d.total),'Предварительный расчет без данных клиента. Условия нужно подтвердить.'].filter(Boolean).join('\n');
  return {to,subject,text};
 }
 function bind(){
  const el=id=>document.getElementById(id),button=el('finishDeal'),box=el('noticeBox'),state=el('noticeState'),mail=el('mailDeal');
  const recent=new Map();
  let active=null,busy=false;
  function paint(){
   const status=recent.get(active)?.status;
   button.disabled=!active||busy;
   button.firstChild.nodeValue=busy?'Завершаю расчет ':status?'Показать результат ':'Завершить расчет ';
   box.hidden=!status;mail.hidden=true;mail.removeAttribute('href');
   if(!status)return;
   state.textContent=['waiting','submitting'].includes(status)?'Проверяю отправку…':status==='accepted'?'Почтовый сервис принял уведомление для '+to+'.':
    status==='offline'?'Автоотправка пока не подключена. Откройте письмо для '+to+' и нажмите "Отправить".':
    'Подтверждения отправки нет. Проверьте получение перед повторной отправкой на '+to+'.';
   if(status==='offline'||status==='unknown'){
    const msg=letter(JSON.parse(active));
    mail.href='mailto:'+to+'?subject='+encodeURIComponent(msg.subject)+'&body='+encodeURIComponent(msg.text);mail.hidden=false;
   }
  }
  button.onclick=async()=>{
   if(!active||busy)return;
   el('estimate').scrollIntoView({block:'start'});
   const key=active;
   if(recent.has(key))return;
   const record={status:'waiting'};
   recent.set(key,record);busy=true;paint();
   try{
    const url=new URL('calculation',Loans.ratesUrl);
    const ready=await fetch(url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3500)});
    if(!ready.ok||(await ready.json()).configured!==true){record.status='offline';return}
    record.status='submitting';
    const reply=await fetch(url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),data:JSON.parse(key)}),signal:AbortSignal.timeout(8500)});
    const result=await reply.json();
    record.status=reply.ok&&result.accepted===true?'accepted':result.configured===false?'offline':'unknown';
   }catch{record.status=record.status==='submitting'?'unknown':'offline'}
   finally{busy=false;paint()}
  };
  return {update(c){active=c&&valid(fields(c))?JSON.stringify(fields(c)):null;paint()},reset(){if(!busy)recent.clear()}};
 }
 return {fields,letter,valid,bind};
})();
if(typeof module!=='undefined')module.exports=DealNotice;
