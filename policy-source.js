'use strict';
// Reference prices, not binding offers or commercial affiliations.
// Rates are expressed in thousandths of one percent, in property/life/title order.
const PolicySource = (() => {
 const checked='24.12.2026';
 const rates=[
  {id:'absolut',name:'Абсолют Страхование',rates:[100,310,null]},
  {id:'zetta',name:'Зетта Страхование',rates:[100,null,null]},
  {id:'alfa',name:'АльфаСтрахование',rates:[110,330,null]},
  {id:'ingos',name:'Ингосстрах',rates:[150,null,null]},
  {id:'vsk',name:'ВСК',rates:[200,390,null]},
  {id:'sber',name:'СберСтрахование',rates:[225,null,null]}
 ];
 const cities=[
   {id:'sochi',label:'Сочи и Дагомыс'}, {id:'krasnodar',label:'Краснодар'}, {id:'novosibirsk',label:'Новосибирск'}
 ];
 // Each city has been checked separately. City is selected by code, never by URL.
 function lookup(city){
   const area=cities.find(c=>c.id===city)||cities[0];
   const url='https://www.sravni.ru/strahovanie-ipoteki/top/'+area.id+'/';
   return {area,checked,rates,source:'Сравни',url};
 }
 return {lookup,cities};
})();
if(typeof module!=='undefined')module.exports=PolicySource;
