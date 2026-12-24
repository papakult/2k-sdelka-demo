'use strict';
const Sales=(()=>{
 const loan=typeof module==='undefined'?Loans:require('./loans.js');
 const calc=typeof module==='undefined'?Purchase:require('./purchase.js');
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
 function age(dob,now){
   const date=new Date(dob);
   if(!/^\d{4}-\d\d-\d\d$/.test(dob)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==dob||dob>now||dob<'1900-01-01')
     throw Error('Укажите дату рождения каждого ребенка. Проверьте, что дата не в будущем.');
   return Number(now.slice(0,4))-Number(dob.slice(0,4))-Number(dob.slice(5)>now.slice(5));
 }
 function signing(date,now){
   const value=date===undefined?now:date;
   const parsed=new Date(value);
   if(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==value||value<now)
     throw Error('Выберите дату подписания договора. Она не может быть раньше сегодняшнего дня.');
   return value;
 }
 function budget(d,c){
   const debts=d.debts??0;
   const first=c.monthly+debts,peak=c.peak+debts;
   return {share:first/d.income*100,balance:d.income-first,minimum:d.income-peak};
 }
 function compare(d,config,now=today()){
   if(!(d.income>0&&d.income<=999999999)) throw Error('Укажите положительный ежемесячный доход.');
   if(!((d.debts??0)>=0&&(d.debts??0)<=999999999))throw Error('Проверьте платежи по другим кредитам.');
   if(!(d.market>=0&&d.market<=100))throw Error('Проверьте стандартную ставку в разделе "Условия расчета".');
   const contract=signing(d.contract,now);
   const terms={mode:'loan',price:d.price,down:d.down,years:d.years,extra:0,capital:0,rate:d.market};
   const standard=calc.calculate(terms);
   const ages=d.kids.map(c=>{age(c.date,now);return age(c.date,contract)});
   const kids=d.kids.filter((c,i)=>ages[i]<18);
   const young=ages.some(a=>a<7),special=kids.some(c=>c.disability);
   const result={standard,kids,ages,reason:'Если есть дети, добавьте их даты рождения для проверки семейной ипотеки.'};
   if(!loan.valid(config))result.reason='Ставки не загрузились. Проверьте стандартную ставку вручную.';
   else if(loan.history(d.prior).blocked)result.reason=loan.history(d.prior).message;
   else if(!young&&!special){
     if(d.kids.length)result.reason='На дату договора нет ребенка младше 7 лет или ребенка с инвалидностью до 18 лет. Другие основания уточните в банке.';
   }else{
     const [base,millions,min]=config.rates['f'+Math.min(5,kids.length)];
     const limit=millions*1e6;
     const half=d.down>=d.price/2;
     const rate=special||half?Math.min(base,config.rates.special[0]):base;
     const required=calc.minimumDown(d.price,min,limit);
     if(d.down<required){
       result.required=required;
       result.shortfall=Math.round((required-d.down)*100)/100;
       result.reason='До семейной ипотеки без второй части кредита не хватает '+result.shortfall.toLocaleString('ru-RU')+' ₽ взноса. Минимальный взнос '+min+'%, лимит кредита '+millions+' млн ₽.';
     }else{
       result.family=calc.calculate({...terms,rate,family:true});
       result.reason=(special?'Есть ребенок с инвалидностью до 18 лет.':'Есть ребенок младше 7 лет.')+(half&&!special&&rate<base?' Взнос от 50% снижает ставку.':'')+' Детей до 18 лет на дату договора: '+kids.length+'. Лимит кредита '+millions+' млн ₽.';
     }
   }
   result.preferred=result.family&&(result.family.monthly<standard.monthly||(result.family.monthly===standard.monthly&&result.family.total<=standard.total))?'family':'standard';
   return result;
 }
 return {compare,today,age,signing,budget};
})();
if(typeof module!=='undefined')module.exports=Sales;
else (async()=>{
 const get=id=>document.getElementById(id);
 const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽';
 const percent=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+'%';
 const value=id=>Purchase.read(get(id).value,id==='years');
 const set=(id,x)=>get(id).textContent=x;
 const formatted=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
 let policy=null,savedDown=null;
 let cfg=null,preference='',current=null,changed=false;
 let projectReady=false,checking=true;
 const canSubmit=location.hostname==='papakult.github.io'||TrainingIntake.pilot;
 get('showResult').onclick=get('jump').onclick=()=>{
   get('quote').focus({preventScroll:true});get('quote').scrollIntoView({block:'start'});
 };
 get('restore').onclick=()=>{if(savedDown!==null){get('down').value=formatted(savedDown);savedDown=null;edit()}};
 // Always share the public entry point only, never the current location or form state.
 const address=new URL('sales.html',location.origin+location.pathname).href;
 if(location.search||location.hash)history.replaceState(null,'',location.pathname);
 const sheet=get('inviteSheet'),qr=get('inviteQR'),share=get('nativeShare');
 if(address==='https://papakult.github.io/2k-sdelka-demo/sales.html'){
   qr.onload=()=>{qr.hidden=false};
   qr.src='assets/sales-qr.svg';
 }
 function plainInvite(){
   qr.hidden=true;get('invite').querySelector('span').textContent='Для коллег';
   set('inviteHelp','Отправьте ссылку коллеге.');
 }
 qr.onerror=plainInvite;
 if(!qr.hasAttribute('src'))plainInvite();
 get('invite').onclick=()=>sheet.showModal();
 get('inviteClose').onclick=()=>sheet.close();
 sheet.onclose=()=>{get('sheetFallback').hidden=true};
 function fallback(inSheet){
   const input=get(inSheet?'sheetLink':'cleanLink');
   get(inSheet?'sheetFallback':'copyFallback').hidden=false;
   input.value=address;input.focus();input.select();
 }
 share.hidden=typeof navigator.share!=='function';
 if(share.hidden&&qr.hasAttribute('src'))get('invite').querySelector('span').textContent='Показать QR';
 share.onclick=async()=>{
   try{await navigator.share({title:'2К Сделка. Отдел продаж',url:address})}
   catch(e){if(e.name!=='AbortError'&&sheet.open)fallback(true)}
 };
 for(const id of ['copyLink','dialogCopy']){
   const label=get(id).querySelector('span'),initial=label.textContent;
   let timer;
   get(id).onclick=async()=>{
     try{
       await navigator.clipboard.writeText(address);
       label.textContent='Скопировано';
       clearTimeout(timer);timer=setTimeout(()=>label.textContent=initial,2400);
     }catch{fallback(id==='dialogCopy')}
   };
 }
 const kids=()=>[...get('children').children].map(el=>({date:el.querySelector('input[type=date]').value,disability:el.querySelector('input[type=checkbox]').checked}));
 function child(){
   const block=document.createElement('div');block.className='child';
   block.innerHTML='<div class="childtop"><b></b><button>Удалить</button></div><label>Дата рождения<input type="date" min="1900-01-01" autocomplete="off"></label><label class="check"><input type="checkbox">Есть инвалидность</label>';
   block.querySelector('input').max=Sales.today();
   block.querySelector('button').onclick=()=>{block.remove();edit()};
   get('children').append(block);edit();block.querySelector('input').focus();
 }
 function update(){
   current=null;
   const d={price:value('price'),down:value('down'),years:value('years'),income:value('income'),market:value('market'),kids:kids(),prior:get('priorLoan').value,contract:get('contract').value,debts:get('debts').value.trim()?value('debts'):0};
   const share=d.down*100/d.price;
   set('percent',Number.isFinite(share)&&share>=0&&share<=100?percent(share)+' цены':'Доля взноса');
   for(const b of document.querySelectorAll('[data-ratio]'))b.setAttribute('aria-pressed',Math.abs(share-Number(b.dataset.ratio))<.00001);
   set('childrenCount',d.kids.length||'');
   get('priorBox').hidden=!d.kids.length;
   if(!d.kids.length)d.prior=get('priorLoan').value='';
   get('checkHistory').hidden=get('useStandard').hidden=true;
   [...get('children').children].forEach((el,i)=>{
     const dob=d.kids[i].date,field=el.querySelector('input');
     let label='Ребенок '+(i+1);
     try{
       const now=Sales.today();Sales.age(dob,now);
       const years=Sales.age(dob,Sales.signing(d.contract,now));
       label+=' · '+(years<1?'до года':years+' '+(years%10===1&&years%100!==11?'год':years%10>=2&&years%10<=4&&!(years%100>=12&&years%100<=14)?'года':'лет'));
       if(years>=18)label+=' (не учтен)';
     }catch{}
     field.setAttribute('aria-label','Дата рождения ребенка '+(i+1));
     el.querySelector('b').textContent=label;
     el.querySelector('button').setAttribute('aria-label','Удалить данные ребенка '+(i+1));
   });
   try{
     const result=Sales.compare(d,cfg);
     const family=!!result.family&&(preference||result.preferred)==='family';
     const history=Loans.history(d.prior);
     const needsChoice=preference==='family'&&!result.family;
     get('useStandard').hidden=!needsChoice;
     get('checkHistory').hidden=!(family&&history.unknown);
     const c=family?result.family:result.standard;
     const name=family?'Семейная ипотека':'Стандартная ипотека';
     const long=family&&d.years>15;
     set('program',name);set('payment',money(c.monthly));
     set('later',long?'В месяц первые 15 лет. С 16-го года до '+money(c.last)+' в месяц при росте ставки на 4 п. п.':'В месяц на выбранный срок');
     set('interest',percent(c.rate));set('amount',money(c.principal));
     const budget=Sales.budget(d,c);
     set('shareTitle',d.debts?'Все кредиты / доход':'Доля дохода');
     set('share',percent(budget.share));
     set('balanceTitle',budget.balance<0?'Не хватает в месяц':'После платежей');
     set('balance',money(Math.abs(budget.balance)));
     get('balance').classList.toggle('low',budget.balance<0);
     get('budget').hidden=budget.minimum>0&&!long;
     set('budget',budget.balance<=0?'Платежи забирают весь доход или больше. Проверьте сумму кредита и срок.':
       long?'С 16-го года при таком платеже '+(budget.minimum<0?'не хватит ':'останется ')+money(Math.abs(budget.minimum))+' в месяц.':'');
     set('reason',(needsChoice?'Измените условия или выберите стандартную программу. Показан расчет по стандартной ставке. ':'')+(family&&history.message?history.message+' ':'')+(!family&&d.market===(cfg?.rates.own[0]??19)?'Стандартная ставка усредненная. ':'')+result.reason);
     get('comparison').hidden=!result.family;
     if(result.family){
       for(const key of ['family','standard']){
         const btn=get(key+'Choice');
         btn.setAttribute('aria-pressed',String((key==='family')===family));
         btn.querySelector('strong').textContent=money(result[key].monthly);
         btn.onclick=()=>{preference=key;update()};
       }
       const diff=Math.round(result.standard.monthly)-Math.round(result.family.monthly);
       set('difference',diff?(diff>0?'Семейная':'Стандартная')+' дешевле на '+money(Math.abs(diff))+' в месяц'+(d.years>15?' в первые 15 лет.':'.'):'Первые платежи одинаковые.');
     }
     const alt=get('alternative');
     alt.hidden=!result.required;
     if(result.required){
       alt.textContent='Попробовать взнос '+formatted(result.required)+' ₽';
       alt.onclick=()=>{savedDown=d.down;get('down').value=formatted(result.required);edit()};
     }
     get('restore').hidden=savedDown===null;
     if(savedDown!==null)set('restore','Вернуть взнос '+formatted(savedDown)+' ₽');
     const prior=policy;
     policy=Policy.reprice(policy,c.principal);
     get('salePolicyPrice').hidden=!policy&&!prior;
     set('salePolicyPrice',policy?policy.name+' · '+money(policy.amount)+' за первый год'+(policy.manual?'':' (ориентир)')+'. Со взносом на старте '+money(d.down+policy.amount)+'. В заявку не передается.':'Сумма изменилась. Уточните цену полиса заново.');
     set('salePolicy',policy?'Изменить страховку':'Рассчитать страховку');
     current={price:d.price,down:d.down,years:d.years,program:name,monthly:c.monthly,rate:c.rate,principal:c.principal};
   }catch(e){set('program','Проверьте поля');set('payment','');set('later','');set('error',e.message)}
   get('numbers').hidden=!current;get('error').hidden=!!current;get('next').disabled=!current||!canSubmit||!projectReady||!get('useStandard').hidden||!get('checkHistory').hidden;
   get('projectWait').hidden=projectReady;
   set('projectWait',checking?'Проверяю ЖК…':'Для заявки нужен активный ЖК Чайные холмы. Обновите список или уточните доступ у специалиста.');
   get('retryProject').hidden=projectReady||checking;
   if(!canSubmit)get('next').textContent='Заявки доступны на демо-сайте';
   get('inlineIssue').hidden=!!current;
   set('inlineIssue',current?'':get('error').textContent);
   set('quickName',current?current.program.split(' ')[0]+' / мес.':'Проверьте поля');
   set('quick',current?money(current.monthly):'Подробнее');
   get('jump').hidden=false;
 }
 function edit(event){
   get('cleared').hidden=true;
   changed=true;
   const field=event?.target?.id;
   if(['price','down'].includes(field))savedDown=null;
   // A manual selection wins until reset or another explicit choice.
   update();
 }
 function reset(){
   TrainingIntake.clear();
   if(sheet.open)sheet.close();
   get('policy-dialog')?.remove();
   get('cleared').hidden=true;
   get('sheetFallback').hidden=true;get('sheetLink').value='';
   for(const id of ['difference','alternative','restore','salePolicyPrice','error'])set(id,'');
   for(const id of ['standardChoice','familyChoice']){
     get(id).querySelector('strong').textContent='';
     get(id).onclick=null;get(id).removeAttribute('aria-pressed');
   }
   get('alternative').onclick=null;
   policy=null;savedDown=null;
   get('debts').value='';get('copyFallback').hidden=true;get('cleanLink').value='';
   get('contract').min=get('contract').value=Sales.today();
   get('priorLoan').value='';changed=false;preference='';get('children').replaceChildren();
   for(const id of ['price','down','income','years'])get(id).value=get(id).defaultValue;
   get('market').value=formatted(cfg?.rates.own[0]??19);
   get('settings').open=!cfg;
   get('restart').disabled=get('fresh').disabled=false;
   get('desk').hidden=false;get('application').hidden=true;
   get('application').replaceChildren();
   update();window.scrollTo({top:0,behavior:'instant'});
 }
 function fresh(){
   if(!get('receipt')&&(changed||!get('application').hidden)&&!confirm('Очистить анкету и начать новый расчет?'))return;
   reset();
 }
 get('fresh').onclick=get('restart').onclick=fresh;
 get('addChild').onclick=child;
 get('checkHistory').onclick=()=>{get('priorLoan').focus();get('priorLoan').scrollIntoView({block:'center'})};
 get('useStandard').onclick=()=>{preference='standard';update()};
 get('questions').oninput=edit;
 for(const b of document.querySelectorAll('[data-ratio]'))b.onclick=()=>{
   const p=value('price');
   if(p>0){savedDown=null;get('down').value=formatted(Purchase.portion(p,+b.dataset.ratio));edit()}
   else get('price').focus();
 };
 for(const id of ['price','down','income','market','years','debts']){
   const field=get(id);
   field.onfocus=()=>{if(Number.isFinite(value(id)))field.value=String(value(id)).replace('.',',');field.select()};
   field.onblur=()=>{const v=value(id);if(Number.isFinite(v))field.value=formatted(v)};
 }
 get('source').href=Loans.sources.family;
 let offerRequest=0;
 const offer=async()=>{
   const request=++offerRequest;
   const state=await Offers.read(6000).catch(()=>null);
   if(request!==offerRequest)return;
   checking=false;projectReady=!!state?.enabled.includes('tea');
   set('place',projectReady?'ЖК Чайные холмы · Дагомыс':state?'ЖК временно отключен':'ЖК не подтвержден');
   if(!get('questions').inert&&!get('desk').hidden)update();
 };
 get('retryProject').onclick=()=>{checking=true;update();offer()};
 get('questions').inert=true;offer();
 setInterval(()=>{if(!document.hidden)offer()},45000);
 let awaySince=null;
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){awaySince=Date.now();return}
   if(awaySince!==null&&Date.now()-awaySince>=15*60*1000&&(changed||!get('application').hidden||policy||get('policy-dialog'))){
     reset();get('cleared').hidden=false;
   }
   awaySince=null;
   offer();
   if(get('desk').hidden)return;
   const date=get('contract');
   if(date.value===date.min)date.value=Sales.today();
   date.min=Sales.today();for(const el of get('children').querySelectorAll('input[type=date]'))el.max=date.min;
   update();
 });
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),4500);
 try{cfg=await Loans.load('rates.json',{signal:ctrl.signal})}catch{}finally{clearTimeout(timeout)}
 set('stamp',cfg?'Стандартная ставка усредненная. Таблица льготных ставок от '+cfg.date.split('-').reverse().join('.')+'.':'Без связи доступна только стандартная ипотека. Ставка усредненная.');
 get('questions').inert=false;reset();
 window.addEventListener('pagehide',()=>{awaySince=null;reset()});
 window.addEventListener('pageshow',e=>{if(e.persisted){reset();offer()}});
 get('salePolicy').onclick=()=>{
   if(!current)return;
   Policy.open({sum:current.principal,city:policy?.city||'sochi',previous:policy,accept:q=>{changed=true;policy=q;update()}});
 };
 get('next').onclick=()=>{
   update();
   if(get('next').disabled||!current||!canSubmit)return;
   if(Math.round(current.price*100)-Math.round(current.down*100)<100){get('error').hidden=false;set('error','Для заявки оставьте не меньше рубля кредита.');return}
   changed=true;
   TrainingIntake.open({...current,tea:true,place:get('place').textContent},update);
 };
})();
