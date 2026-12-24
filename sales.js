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
 function compare(d,config,now=today()){
   if(!(d.income>0&&d.income<=999999999)) throw Error('Укажите положительный ежемесячный доход.');
   if(!(d.market>=0&&d.market<=100))throw Error('Проверьте стандартную ставку в разделе "Условия расчета".');
   const terms={mode:'loan',price:d.price,down:d.down,years:d.years,extra:0,capital:0,rate:d.market};
   const standard=calc.calculate(terms);
   const kids=d.kids.map(c=>({...c,age:age(c.date,now)})).filter(c=>c.age<18);
   const young=kids.some(c=>c.age<7),special=kids.some(c=>c.disability);
   const result={standard,kids,reason:'Добавьте детей, чтобы проверить семейные условия.'};
   if(!loan.valid(config))result.reason='Ставки не загрузились. Проверьте стандартную ставку вручную.';
   else if(!young&&!special){
     if(d.kids.length)result.reason='Для новостройки в Сочи не вижу основания по возрасту или отметке об инвалидности. Другие основания уточните в банке.';
   }else{
     const [base,millions,min]=config.rates['f'+Math.min(5,kids.length)];
     const limit=millions*1e6;
     const rate=special||d.down>=d.price/2?Math.min(base,config.rates.special[0]):base;
     const required=Math.ceil(Math.max(d.price*min/100,d.price-limit)-1e-6);
     if(d.down<required){
       result.required=required;
       result.reason='Для семейного расчета без второй части кредита нужен взнос от '+required.toLocaleString('ru-RU')+' ₽.';
     }else{
       result.family=calc.calculate({...terms,rate,family:true});
       result.reason=(special?'Отмечена инвалидность ребенка до 18 лет.':'Есть ребенок младше 7 лет.')+' Учтено детей до 18 лет: '+kids.length+'. Лимит для примера '+millions+' млн ₽. Уточните условия в банке.';
     }
   }
   return result;
 }
 return {compare,today,age};
})();
if(typeof module!=='undefined')module.exports=Sales;
else (async()=>{
 const get=id=>document.getElementById(id);
 const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽';
 const percent=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+'%';
 const value=id=>Purchase.read(get(id).value,id==='years');
 const set=(id,x)=>get(id).textContent=x;
 const formatted=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
 let policy=null;
 let cfg=null,preference='',current=null,changed=false;
 const canSubmit=location.hostname==='papakult.github.io';
 get('jump').onclick=()=>get('quote').scrollIntoView({block:'start'});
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
   const d={price:value('price'),down:value('down'),years:value('years'),income:value('income'),market:value('market'),kids:kids()};
   const share=d.down*100/d.price;
   set('percent',Number.isFinite(share)&&share>=0&&share<=100?percent(share)+' цены':'Доля взноса');
   for(const b of document.querySelectorAll('[data-ratio]'))b.setAttribute('aria-pressed',Math.abs(share-Number(b.dataset.ratio))<.00001);
   set('childrenCount',d.kids.length||'');
   [...get('children').children].forEach((el,i)=>{
     el.querySelector('b').textContent='Ребенок '+(i+1);
     el.querySelector('button').setAttribute('aria-label','Удалить данные ребенка '+(i+1));
   });
   try{
     const result=Sales.compare(d,cfg);
     const family=!!result.family&&preference!=='standard';
     const c=family?result.family:result.standard;
     const name=family?'Семейная ипотека':'Стандартная ипотека';
     set('program',name);set('payment',money(c.monthly));
     set('later',family&&d.years>15?'В месяц первые 15 лет. С 16-го года в сценарии +4 п. п. до '+money(c.last)+' в месяц.':'В месяц на выбранный срок');
     set('interest',percent(c.rate));set('amount',money(c.principal));set('share',percent(c.monthly/d.income*100));
     set('reason',(family?'':'Ставка для примера, замените на предложение банка. ')+result.reason);
     const alt=get('alternative');
     alt.hidden=!result.family&&!result.required;
     if(result.required){
       alt.textContent='Установить взнос '+money(result.required);
       alt.onclick=()=>{get('down').value=formatted(result.required);edit()};
     }else if(result.family){
       alt.textContent=family?'Стандартная ипотека · '+money(result.standard.monthly):'Семейная ипотека · '+money(result.family.monthly);
       alt.onclick=()=>{preference=family?'standard':'family';update()};
     }
     const prior=policy;
     policy=Policy.reprice(policy,c.principal);
     get('salePolicyPrice').hidden=!policy&&!prior;
     set('salePolicyPrice',policy?policy.name+' · '+money(policy.amount)+' за первый год'+(policy.manual?'':' (ориентир)')+'. Со взносом на старте '+money(d.down+policy.amount)+'. В заявку не передается.':'Сумма изменилась. Уточните цену полиса заново.');
     set('salePolicy',policy?'Изменить страховку':'Рассчитать страховку');
     current={...d,place:get('place').textContent,program:name,monthly:c.monthly,rate:c.rate,principal:c.principal,last:c.last};
   }catch(e){set('program','Проверьте поля');set('payment','');set('later','');set('error',e.message)}
   get('numbers').hidden=!current;get('error').hidden=!!current;get('next').disabled=!current||!canSubmit;
   if(!canSubmit)get('next').textContent='Заявки доступны на демо-сайте';
   set('quick',current?money(current.monthly):'К полям');
   get('jump').hidden=false;
 }
 function edit(){changed=true;preference='';update()}
 function reset(){
   policy=null;
   changed=false;preference='';get('children').replaceChildren();
   for(const id of ['price','down','income','years'])get(id).value=get(id).defaultValue;
   get('market').value=formatted(cfg?.rates.own[0]??12);
   get('settings').open=!cfg;
   get('restart').disabled=get('fresh').disabled=false;
   get('desk').hidden=false;get('application').hidden=true;
   get('application').replaceChildren();
   update();window.scrollTo(0,0);
 }
 function fresh(){
   if(!get('receipt')&&(changed||!get('application').hidden)&&!confirm('Очистить анкету и начать новый расчет?'))return;
   reset();
 }
 get('fresh').onclick=get('restart').onclick=fresh;
 get('addChild').onclick=child;
 get('questions').oninput=edit;
 for(const b of document.querySelectorAll('[data-ratio]'))b.onclick=()=>{
   const p=value('price');
   if(p>0){get('down').value=formatted(Purchase.portion(p,+b.dataset.ratio));edit()}
   else get('price').focus();
 };
 for(const id of ['price','down','income','market','years']){
   const field=get(id);
   field.onfocus=()=>{if(Number.isFinite(value(id)))field.value=String(value(id)).replace('.',',');field.select()};
   field.onblur=()=>{const v=value(id);if(Number.isFinite(v))field.value=formatted(v)};
 }
 get('source').href=Loans.sources.family;
 const offer=async()=>{
   const state=await Offers.read(4000).catch(()=>null);
   set('place',state?.enabled.includes('tea')?'ЖК Чайные холмы · Дагомыс':'Новостройка · Сочи');
 };
 offer();
 setInterval(()=>{if(!document.hidden)offer()},45000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){offer();if(!get('desk').hidden)update()}});
 get('questions').inert=true;
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),4500);
 try{cfg=await Loans.load('rates.json',{signal:ctrl.signal})}catch{}finally{clearTimeout(timeout)}
 set('stamp',cfg?'Ставка банка приведена для примера. Таблица льготных ставок от '+cfg.date.split('-').reverse().join('.')+'.':'Без связи доступна только стандартная ипотека. Ставка для примера.');
 get('questions').inert=false;reset();
 window.addEventListener('pageshow',e=>{if(e.persisted)reset()});
 get('salePolicy').onclick=()=>{
   if(!current)return;
   Policy.open({sum:current.principal,city:policy?.city||'sochi',previous:policy,accept:q=>{policy=q;update()}});
 };
 get('next').onclick=()=>{
   update();
   if(!current||!canSubmit)return;
   if(Math.round(current.price)===Math.round(current.down)){get('error').hidden=false;set('error','Для заявки оставьте не меньше рубля кредита.');return}
   TrainingIntake.open({...current,place:get('place').textContent},update);
 };
})();
