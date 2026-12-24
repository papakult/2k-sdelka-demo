'use strict';
// Schedules use the same columns as Loans.plan: month, payment, interest, principal, balance.
const Purchase=(()=>{
 const bank=typeof module!=='undefined'?require('./loans.js'):Loans;
 const modes={loan:'Ипотека',parts:'Рассрочка',promo:'Ставка на время',tranche:'Два транша'};
 function read(raw,integer=false){
  const s=String(raw).trim().replace(/[\u00a0\u202f]/g,' ');
  if(integer)return /^\d{1,3}$/.test(s)?Number(s):NaN;
  const m=s.match(/^(\d{1,9}|\d{1,3}(?: \d{3}){1,2}|\d{1,3}(?:\.\d{3}){2}|\d{1,3}(?:\.\d{3}){1,2}(?=,))([,.]\d{1,2})?(?:\s*₽)?$/);
  if(!m||(m[1].includes('.')&&m[2]?.startsWith('.')))return NaN;
  return (Number(m[1].replace(/[ .]/g,''))*100+Number((m[2]?.slice(1)||'').padEnd(2,'0')))/100;
 }
 const cents=x=>Math.round(x*100);
 const portion=(value,pct)=>Math.round(cents(value)*cents(pct)/10000)/100;
 const rate=r=>Number.isFinite(r)&&r>=0&&r<=100;
 const period=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max;
 function minimumDown(price,percent,limit,split=false){
   const sum=cents(price);
   return Math.max(Math.ceil(sum*cents(percent)/10000),split?0:sum-cents(limit))/100;
 }
 function installments(c,principal){
  const {months:n,step,style}=c;
  if(!period(n,120))throw Error('Укажите срок рассрочки от 1 до 120 месяцев.');
  if(!['equal','fixed','staged','split'].includes(style))throw Error('Выберите схему платежей.');
  const rows=[],debt=cents(principal);
  let rest=debt,wait=0;
  function pay(month,amount){
   rest-=amount;
   rows.push([month,amount/100,0,amount/100,rest/100]);
  }
  if(style==='split'){
   if(!period(c.delay,n-1)||!Number.isFinite(c.next)||c.next<=0||cents(c.next)>=debt)
    throw Error('Вторая часть взноса должна быть меньше остатка, а ее срок короче рассрочки.');
   wait=c.delay;
   pay(wait,cents(c.next));
  }
  if(style==='equal'||style==='split'){
   if(![1,3,6].includes(step)||step>n-wait)throw Error('Сократите интервал между платежами.');
   const count=Math.ceil((n-wait)/step),basis=rest;
   if(count>basis)throw Error('Сумма слишком мала для такого числа платежей.');
   // Allocate exact kopecks, including a shorter last calendar interval.
   for(let i=1;i<=count;i++)pay(Math.min(wait+i*step,n),Math.round(i*basis/count)-Math.round((i-1)*basis/count));
  }else{
   if(n<2||!Number.isFinite(c.first)||c.first<0)throw Error('Проверьте платеж и срок от 2 месяцев.');
   if(style==='staged'&&(!period(c.change,n-2)||!Number.isFinite(c.later)||c.later<0))
    throw Error('Оставьте минимум месяц для второй суммы и месяц для остатка.');
   for(let i=1;i<n;i++){
    const amount=cents(style==='staged'&&i>c.change?c.later:c.first);
    if(amount>=rest)throw Error('Эти платежи закроют долг раньше срока. Уменьшите сумму или срок.');
    pay(i,amount);
   }
   pay(n,rest);
  }
  return rows;
 }
 function eligibility({id,price,area,prior,years,down,split,limit}){
  if(id==='crimea'){
   if(!(area>0))return 'Введите площадь квартиры, чтобы проверить цену за квадратный метр.';
   if(cents(price)>350000*cents(area))return 'Для крымской ипотеки цена за м² не должна превышать 350 000 ₽.';
   if(prior!=='none')return prior?'При прежнем участии в другой федеральной ипотечной программе расчет под 8% недоступен.':'Уточните, получал ли заемщик ипотеку по другой федеральной программе.';
   if(years>30)return 'Для этого расчета выберите срок до 30 лет.';
  }
  if(id==='it'){
   if(years>30)return 'Для ИТ-ипотеки выберите срок до 30 лет.';
   const debt=cents(price)-cents(down);
   if(debt>1800000000)return 'Лимит ИТ-ипотеки с рыночной частью 18 млн ₽. Увеличьте взнос или уменьшите цену.';
   if(split&&debt<915000000)return 'В ВТБ комбинированная ИТ-ипотека начинается с 9,15 млн ₽. Увеличьте взнос до льготного лимита или уточните условия банка.';
   if(!split&&debt>900000000)return 'Для суммы свыше 9 млн ₽ нужна рыночная часть.';
   if(split&&limit>9000000)return 'Проверьте лимит льготной части ИТ-ипотеки.';
  }
  return '';
 }
 function mortgage(c,p){
  const n=c.years*12;
  if(!period(c.years,40))throw Error('Укажите срок от 1 до 40 лет.');
  if(!rate(c.rate))throw Error('Укажите ставку от 0 до 100%.');
  if(c.mode==='loan'){
   const issue=eligibility(c);if(issue)throw Error(issue);
   if(c.id==='crimea'&&n>180){
    if(!rate(c.afterRate))throw Error('Проверьте ставку с 16-го года.');
    return mortgage({...c,mode:'promo',duration:180,early:c.rate,rate:c.afterRate},p);
   }
   if(!c.split)return bank.plan(p,c.rate,n,c.family).rows;
   if(!rate(c.market)||!(c.limit>0&&c.limit<p))throw Error('Проверьте ставку для суммы сверх лимита.');
   const base=bank.plan(c.limit,c.rate,n,c.family).rows,extra=bank.plan(p-c.limit,c.market,n,false).rows;
   return base.map((row,i)=>row.map((v,k)=>k?v+extra[i][k]:v));
  }
  const t=c.duration;
  if(!period(t,n-1))throw Error('Первый период должен быть от 1 месяца до '+(n-1)+' мес.');
  const isPromo=c.mode==='promo';
  if(isPromo&&!rate(c.early))throw Error('Проверьте ставку первого периода.');
  if(!isPromo&&!(c.draw>0&&c.draw<p))throw Error('Первый транш должен быть больше нуля и меньше суммы кредита.');
  const issued=isPromo?p:c.draw;
  // The first stage is either interest-only or amortised over the original term.
  const start=!isPromo&&c.only
   ?Array.from({length:t},(_,i)=>[i+1,issued*c.rate/1200,issued*c.rate/1200,0,issued])
   :bank.plan(issued,isPromo?c.early:c.rate,n,false).rows.slice(0,t);
  const balance=start[t-1][4]+(p-issued);
  return start.concat(bank.plan(balance,c.rate,n-t,false).rows.map(([i,...row])=>[i+t,...row]));
 }
 function calculate(c){
  if(!Object.hasOwn(modes,c.mode))throw Error('Выберите способ покупки.');
  if(!(c.price>=100000&&c.price<=999999999))throw Error('Укажите цену от 100 000 до 999 999 999 ₽.');
  if(!Number.isFinite(c.down)||c.down<0||cents(c.down)>=cents(c.price))throw Error('Взнос должен быть от нуля до суммы меньше цены квартиры.');
  if(!Number.isFinite(c.extra)||c.extra<0)throw Error('Проверьте расходы на сделку.');
  if(!(c.capital>=0&&c.capital<=c.down))throw Error('Сумма маткапитала должна входить во взнос и не может быть больше него.');
  const principal=(cents(c.price)-cents(c.down))/100;
  const parts=c.mode==='parts';
  const rows=parts?installments(c,principal):mortgage(c,principal);
  const interest=rows.reduce((s,r)=>s+r[2],0);
  const total=principal+interest,initial=(cents(c.down)+cents(c.extra)-cents(c.capital))/100;
  return {...c,rows,principal,initial,interest,total,cost:c.price+c.extra+interest,
   monthly:rows[0][1],last:rows[rows.length-1][1],peak:Math.max(...rows.map(r=>r[1]))};
 }
 // The model keeps full precision. Round cumulative principal and interest for
 // display/export, so every payment adds up and the final balance is zero.
 function schedule(c){
  if(c.mode!=='loan'||c.family||c.split||(c.id&&!['standard','own'].includes(c.id)))return c.rows;
  const debt=cents(c.principal);
  let balance=debt,accrued=0,previous=0;
  return c.rows.map(([month,,interest,,remaining],i)=>{
    accrued+=interest;
    const totalInterest=cents(i===c.rows.length-1?c.interest:accrued);
    const rest=cents(remaining),body=balance-rest,part=totalInterest-previous;
    balance=rest;previous=totalInterest;
    return [month,(body+part)/100,part/100,body/100,rest/100];
  });
 }
 return {modes,read,portion,minimumDown,calculate,schedule,eligibility};
})();
if(typeof module!=='undefined')module.exports=Purchase;
