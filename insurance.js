'use strict';
const Policy = (() => {
  function costs(amount, rates, risks) {
    if (!(amount>=1 && amount<=999999999) || !risks.some(Boolean)) return null;
    const items = rates.map((r,i)=>!risks[i]?0:r>=0&&r<=100?Math.round(amount*r):NaN);
    const total = items.reduce((x,y)=>x+y,0);
    return Number.isFinite(total)&&total>0 ? total/100 : null;
  }
  return {costs};
})();
if (typeof module!=='undefined') module.exports=Policy;
else (() => {
 const by=id=>document.getElementById(id);
 const money=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
 const risks=['Квартира','Жизнь','Титул'];
 const samples=[[.13,.34,.15],[.19,.25,.22],[.11,.41,.13]];
 const holder=by('ins-quotes'),debt=by('ins-sum');
 const nodes=()=>[...holder.children];
 const p=Number(new URLSearchParams(location.hash.split('?')[1]).get('sum'));
 if (p>=1&&p<=999999999){debt.value=p.toLocaleString('ru-RU');by('policy').scrollIntoView()}
 let manual=false, summary='';
 function build(){
   holder.replaceChildren();
   samples.forEach((s,i)=>{
     const row=document.createElement('div');
     row.className='policy-row';
     row.innerHTML='<div class="policy-name"><input maxlength="40" aria-label="Страховщик '+(i+1)+'" placeholder="Компания '+(i+1)+'"><b></b></div><div class="policy-prices"></div>';
     row.querySelector('input').value=manual?'':'Пример '+['А','Б','В'][i];
     row.querySelector('input').readOnly=!manual;
     row.querySelector('.policy-prices').innerHTML=risks.map((r,j)=>
       '<label>'+r+(manual?', ₽':', %')+'<input autocomplete="off" inputmode="decimal" maxlength="14" aria-label="'+r+', вариант '+(i+1)+'" placeholder="Сумма" value="'+(manual?'':String(s[j]).replace('.',','))+'"></label>').join('');
     holder.append(row);
   });
 }
 const switches=[...document.querySelectorAll('#ins-risks input')];
 function update(){
   const active=switches.map(i=>i.checked),sum=Purchase.read(debt.value);
   const titles=risks.filter((_,i)=>active[i]).join(', ');
   const prices=[];
   for (const [i,row] of nodes().entries()){
     let name=row.querySelector('input').value.trim()||'Компания '+(i+1);
     const rates=[...row.querySelectorAll('label input')].map((el,k)=>{
       el.parentElement.hidden=!active[k];
       return active[k]?Purchase.read(el.value):0;
     });
     let value=manual?(rates.every(n=>n>=0&&n<=999999999)?rates.reduce((v,n)=>v+Math.round(n*100),0)/100:0):Policy.costs(sum,rates,active);
     row.querySelector('b').textContent=value?money(value):'Нет расчета';
     row.classList.remove('best');
     if(value)prices.push({name,value,row});
   }
   prices.sort((a,b)=>a.value-b.value);
   const low=prices[0],high=prices.at(-1),ok=prices.length>=2;
   let hint='Заполните хотя бы два предложения целиком. Если риск включен бесплатно, укажите 0.';
   if(!manual&&!(sum>=1))hint='Введите сумму от 1 до 999 999 999 ₽.';
   else if(!active.some(Boolean))hint='Выберите хотя бы один риск.';
   else if(!manual&&!ok)hint='Проверьте проценты. Укажите тариф от 0 до 100 для каждого выбранного риска.';
   by('ins-low').textContent=ok?money(low.value):'Проверьте поля';
   by('ins-best').textContent=ok?low.name+' · '+titles:'Сравнение полисов';
   by('ins-diff').textContent=ok?'Разница за год '+money(high.value-low.value)+'. Сравнено '+prices.length+' из 3.':hint;
   if(ok)prices.filter(p=>p.value===low.value).forEach(p=>p.row.classList.add('best'));
   by('ins-ask').disabled=!ok;
   summary=ok?[(manual?'Введенные цены за год':'Учебные тарифы на сумму '+money(sum)),titles,...prices.map(q=>q.name+' · '+money(q.value))].join('\n'):'';
 }
 const saved=[];
 function switchMode(next){
   if(next===manual)return;
   saved[Number(manual)]=nodes();manual=next;
   if(saved[Number(next)])holder.replaceChildren(...saved[Number(next)]);
   else build();
   by('ins-example').setAttribute('aria-pressed',!next);
   by('ins-manual').setAttribute('aria-pressed',next);
   by('ins-basis').hidden=next;
   by('ins-intro').textContent=next?'Введите названия и годовые цены в рублях для одинаковой суммы и условий страхования.':'Тарифы условные. Измените проценты в карточках компаний или введите готовые цены.';
   update();
 }
 by('ins-example').onclick=()=>switchMode(false);
 by('ins-manual').onclick=()=>switchMode(true);
 by('ins-ask').onclick=()=>consult('Сравнить полисы',summary);
 by('policy').oninput=update;
 debt.onblur=()=>{const n=Purchase.read(debt.value);if(n>0)debt.value=n.toLocaleString('ru-RU')};
 build();update();
})();
