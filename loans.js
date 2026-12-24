'use strict';
const Loans=(()=>{
 const labels={f1:'Один ребенок',f2:'Двое детей',f3:'Трое детей',f4:'Четверо детей',f5:'Пять и больше',special:'Особые условия',it:'ИТ-ипотека',rural:'Сельская',east:'Дальний Восток и Арктика',own:'Стандартная ипотека и начальная ставка'};
 const names={crimea:'Крымская ипотека',standard:'Стандартная ипотека',family:'Семейная ипотека',it:'ИТ-ипотека',rural:'Сельская ипотека',east:'ДВ и Арктика',own:'Своя ставка'};
 const sources={crimea:'https://www.sberbank.com/ru/news-and-media/press-releases/article?blockID=7&lang=ru&newsID=7aadcab6-2909-4a39-8343-da8217e7b796&regionID=77&type=NEWS',family:'https://xn--90aivcdt6dxbc.xn--p1ai/articles/news/v-programmu-semeynaya-ipoteka-vneseny-izmeneniya/',it:'https://www.vtb.ru/personal/ipoteka/it/',rural:'https://www.rshb.ru/news/30092025-000001',east:'https://erdc.ru/dv-ipoteka/'};
 const conditions={crimea:'Строящееся жилье в Крыму и Севастополе до 350 000 ₽ за м². Первая проектная декларация не позднее 31.10.2026. Ставка 8% до 15 лет. Других федеральных ипотечных программ у заемщика быть не должно. Проверьте объект в банке.',standard:'Усредненная ставка без льгот на весь срок.',family:'Для новостройки в Краснодарском крае, если есть ребенок младше 7 лет. Льготный период до 15 лет. Уточните право на программу в банке.',it:'Для сотрудников подходящих аккредитованных ИТ-компаний от 18 до 50 лет. При расчете используем ограничения ВТБ. Срок до 30 лет, комбинированный кредит от 9,15 до 18 млн ₽. Уточните требования к доходу и объекту в банке.',rural:'Только для подходящих территорий и категорий заемщиков. Для квартир в Сочи и Краснодаре выберите другую программу.',east:'Только Дальний Восток и Арктика. В Краснодарском крае не действует. Расчет по базовому лимиту, для части объектов возможен повышенный.',own:'Укажите годовую ставку в поле ниже.'};
 const valid=c=>!!c&&/^\d{4}-\d\d-\d\d$/.test(c.date)&&Object.keys(labels).every(k=>{
  const a=c.rates?.[k];return Array.isArray(a)&&a.length===(['special','own'].includes(k)?1:3)&&a.every((v,i)=>Number.isFinite(v)&&v>=(i===1 ? .1 : 0)&&v<=(i===2?99:100)&&Math.abs(v*100-Math.round(v*100))<1e-6);
 });
 const ratesUrl='https://sdelka-2k-visibility.trenershelest.workers.dev/v1/rates.json';
 async function load(path='rates.json',options={}){
  if(typeof location!=='undefined'&&location.hostname==='papakult.github.io')path=ratesUrl;
  const r=await fetch(path,{...options,cache:'no-store'});if(!r.ok)throw Error();
  const data=await r.json();if(!valid(data)||(path===ratesUrl&&!Number.isSafeInteger(data.revision)))throw Error();return data;
 }
 function history(value){
  if(value==='none')return {message:''};
  if(value==='both')return {message:'Повторное участие и документы проверьте в банке.'};
  if(value==='other')return {blocked:true,message:'Для повторной ипотеки уточните условия в банке. Проверьте погашение прошлого кредита и рождение нового ребенка.'};
  return {unknown:true,message:'Уточните, была ли у семьи льготная ипотека. Пока это только пример.'};
 }
 function payment(principal,rate,n){
  const r=rate/1200;return r?principal*r/-Math.expm1(-n*Math.log1p(r)):principal/n;
 }
 function plan(principal,rate,n,family){
  let rest=principal,r=rate/1200,monthly=payment(rest,rate,n),due=monthly,total=0;
  const rows=[];
  for(let i=1;i<=n;i++){
   if(family&&i===181){r=(rate+4)/1200;due=payment(rest,rate+4,n-180)}
   // Recompute the balance from the remaining instalments. Repeated subtraction
   // of tiny principal payments can compound rounding errors over long terms.
   const remaining=n-i;
   const balance=r?due*(-Math.expm1(-remaining*Math.log1p(r)))/r:due*remaining;
   const next=Math.min(rest,balance),body=rest-next;
   rows.push([i,due,r*rest,body,next]);rest=next;total+=due;
  }
  return {monthly,total,rows,second:rows[180]&&family?due:0};
 }
 return {labels,names,sources,conditions,load,valid,plan,history,ratesUrl,previewKey:'2k:sdelka:rates:v1'};
})();
if(typeof module!=='undefined')module.exports=Loans;
