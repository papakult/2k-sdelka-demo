'use strict';
const Policy=(()=>{
 const local=typeof module!=='undefined';
 const source=local?require('./policy-source.js'):PolicySource;
 const read=(local?require('./purchase.js'):Purchase).read;
 const risks=['Квартира','Жизнь','Титул'];
 const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3});
 const money=n=>fmt(n)+' ₽';
 const percent=n=>fmt(n/1000)+'%';
 // Work in kopecks, rounding each component once. Missing data must never become zero.
 function price(sum,tariffs,mask){
   if(!(sum>=1&&sum<=999999999)||!mask.some(Boolean))return null;
   let cents=0;
   for(const [i,on] of mask.entries()){
     if(!on)continue;
     const t=tariffs[i];
     if(!Number.isSafeInteger(t)||t<0||t>100000)return null;
     cents+=Number((BigInt(Math.round(sum*100))*BigInt(t)+50000n)/100000n);
   }
   return cents>0?cents/100:null;
 }
 function list(sum,mask,city){
   return source.lookup(city).rates.map(p=>({...p,amount:price(sum,p.rates,mask)}))
     .filter(p=>p.amount!==null).sort((a,b)=>a.amount-b.amount);
 }
 function mount(root,options={}){
   const modal=!!options.accept;
   const by=id=>root.querySelector('#'+id);
   const create=(parent,tag,text,cls='')=>{
     const node=document.createElement(tag);node.textContent=text;node.className=cls;parent.append(node);return node;
   };
   root.innerHTML=`
    <div class="pol-input">
     <h2 id="pol-title">Страховка на год</h2>
     <div class="pol-mode"><button id="ins-example" aria-pressed="true">По компаниям</button><button id="ins-manual" aria-pressed="false">Свои цены</button></div>
     <div class="pol-fields">
       <label>Город<select id="ins-city"></select></label>
       <label id="ins-basis">Остаток кредита, ₽<input id="ins-sum" inputmode="decimal" maxlength="16" autocomplete="off"></label>
     </div>
     <div id="ins-risks" role="group" aria-label="Что застраховать"><label><input type="checkbox" checked>Квартира</label><label><input type="checkbox" checked>Жизнь</label><label id="title-risk" hidden><input type="checkbox">Титул</label></div>
     <p id="ins-intro"></p><p id="pol-reset" role="status" hidden></p>

     <div class="policy-total">
       <span id="pol-caption"></span><output id="ins-low" aria-live="polite"></output><strong id="ins-best"></strong>
       <p id="ins-diff"></p><button id="ins-ask"></button>
       <button id="pol-clear" hidden>Убрать из расчета</button>
     </div>
     <div class="pol-source"><span id="check-date"></span> <a id="rates-link" target="_blank" rel="noopener noreferrer"></a></div>
    </div>
    <div class="pol-right">
      <div class="pol-head"><h3 id="ins-heading">Цена на год</h3><span id="ins-count"></span></div>
      <div id="ins-quotes"></div><div id="custom-quotes" hidden></div>
      <p class="pol-note" id="pol-note"></p>
      <button id="pol-copy">Скопировать сравнение</button><textarea id="pol-text" readonly hidden aria-label="Текст расчета"></textarea>
    </div>`;
   const debt=by('ins-sum'),city=by('ins-city'),holder=by('ins-quotes'),custom=by('custom-quotes');
   source.cities.forEach(c=>city.add(new Option(c.label,c.id)));
   city.value=source.lookup(options.city).area.id;
   const check=[...root.querySelectorAll('#ins-risks input')];
   let manual=false,selected=options.previous?.id||'',summary='',chosen=null;
   if(options.previous?.mask)check.forEach((v,i)=>v.checked=!!options.previous.mask[i]);
   const start=options.sum;
   debt.value=fmt(start>=1&&start<=999999999?start:6000000);
   debt.readOnly=modal;
   if(modal)debt.value=fmt(start);
   const prior=options.previous?.custom;
   let manualSum=read(debt.value);
   for(let i=0;i<3;i++){
     const row=create(custom,'div','','policy-row');
     const line=create(row,'div','','policy-name');
     const name=create(line,'input','');
     name.placeholder='Компания '+(i+1);name.maxLength=42;name.setAttribute('aria-label','Страховщик '+(i+1));
     name.value=prior?.[i]?.[0]||'';
     create(line,'b','');
     const fields=create(row,'div','','policy-prices');
     risks.forEach((risk,j)=>{
       const label=create(fields,'label',risk+', ₽');
       const input=create(label,'input','');
       input.value=prior?.[i]?.[j+1]||'';input.inputMode='decimal';input.maxLength=14;input.placeholder='Цена';
       input.setAttribute('aria-label',risk+', предложение '+(i+1));
     });
   }
   function values(){return [...custom.children].map(r=>[...r.querySelectorAll('input')].map(e=>e.value))}
   function manualList(mask){
     const rows=[];
     [...custom.children].forEach((row,i)=>{
       const parts=[...row.querySelectorAll('label input')].map((e,j)=>{
         e.parentElement.hidden=!mask[j];
         return mask[j]?read(e.value):0;
       });
       const amount=parts.reduce((s,n)=>s+Math.round(n*100),0)/100;
       const valid=amount>0&&amount<=999999999&&parts.every(n=>n>=0&&Number.isFinite(n));
       row.querySelector('b').textContent=valid?money(amount):'';
       row.classList.remove('best');
       if(valid)rows.push({id:'m'+i,name:row.querySelector('input').value.trim()||'Компания '+(i+1),amount,row});
     });
     return rows.sort((a,b)=>a.amount-b.amount);
   }
   const ready=by('ins-ask');
   const choices=create(custom,'div','','pol-choices');
   function update(){
     const sum=read(debt.value),mask=check.map((c,i)=>c.checked&&(i!==2||manual));
     const data=source.lookup(city.value);
     by('rates-link').href=data.url;
     by('rates-link').textContent='Уточнить цену на '+data.source;
     by('check-date').textContent=manual?'Для точного предложения обратитесь к страховщику.':'По таблице '+data.source+'. Сверено '+data.checked+'.';
     const titles=risks.filter((_,i)=>mask[i]).join(', ');
     if(manual&&sum!==manualSum&&sum>=1&&sum<=999999999){
       const costs=[...custom.querySelectorAll('label input')];
       if(costs.some(c=>c.value)){
         costs.forEach(c=>c.value='');
         by('pol-reset').textContent='Остаток кредита изменился. Укажите цены для новой суммы.';
         by('pol-reset').hidden=false;
       }
       manualSum=sum;
     }
     const valid=sum>=1&&sum<=999999999;
     choices.remove();
     const prices=manual?manualList(mask):list(sum,mask,city.value);
     if(!valid)prices.length=0;
     const low=prices[0],high=prices.at(-1);
     chosen=prices.find(p=>p.id===selected)||low;
     const ambiguous=prices.length>1&&low.amount===high.amount;
     by('pol-caption').textContent=manual?'Выбранная цена за год':'Ориентир на год';
     by('ins-count').textContent=manual?'Цены в рублях':prices.length+' из '+data.rates.length;
     by('ins-heading').textContent=manual?'Предложения на год':'Сравнение цен';
     by('ins-intro').textContent=manual?'Укажите цены из предложений на одну сумму. Если риск включен бесплатно, впишите 0. Для сравнения заполните два варианта.':
      'Показаны компании со ставками по всем выбранным рискам. Для титула введите свои цены.';
     by('ins-low').textContent=chosen?money(chosen.amount):'Нет расчета';
     by('ins-best').textContent=chosen?chosen.name:'';
     const hint=!valid?'Введите остаток кредита от 1 до 999 999 999 ₽.':!titles?'Выберите хотя бы один риск.':manual?'Введите годовые цены для выбранных рисков.':'Для этого набора нет данных.';
     const delta=chosen&&low?Math.round((chosen.amount-low.amount)*100)/100:0;
     by('ins-diff').textContent=!chosen?hint:prices.length===1?'Для сравнения добавьте еще одну цену.':ambiguous?'Выбранные цены одинаковы.':delta?'На '+money(delta)+' больше минимальной цены.':'Разница с самым дорогим вариантом '+money(Math.round((high.amount-low.amount)*100)/100)+'.';
     by('pol-note').textContent=manual?'Сравнивайте предложения с одинаковым покрытием.':
      'Справочный расчет по опубликованным процентам. Итог зависит от заемщика, объекта и банка. Проверьте условия покрытия и исключения.';
     by('pol-copy').hidden=!chosen;
     by('pol-text').hidden=true;
     by('pol-copy').textContent='Скопировать сравнение';
     holder.replaceChildren();choices.replaceChildren();
     for(const [i,p] of prices.entries()){
       const btn=create(manual?choices:holder,'button','','pol-option');
       btn.setAttribute('aria-pressed',String(p===chosen));
       const name=create(btn,'span','','pol-company');
       create(name,'b',p.name);
       if(!manual){
         create(name,'small',risks.flatMap((r,j)=>mask[j]?[r+' '+percent(p.rates[j])]:[]).join(' · '));
       }
       const cost=create(btn,'span','','pol-price');create(cost,'b',money(p.amount));
       if(!manual)create(cost,'small',p===chosen?'Выбрано':p.amount===low.amount?'Наименьшая цена':'+'+money(Math.round((p.amount-low.amount)*100)/100));
       if(p.row)p.row.classList.toggle('best',p===chosen);
       btn.onclick=()=>{
         const keyboard=btn.matches(':focus-visible');
         selected=p.id;update();
         if(keyboard)(manual?choices:holder).children[i].focus({preventScroll:true});
         else if(matchMedia('(max-width:900px)').matches)root.querySelector('.policy-total').scrollIntoView({block:'center',behavior:'instant'});
       };
     }
     if(manual)custom.append(choices);
     if(!chosen&&!manual)create(holder,'p',hint,'pol-note');
     summary=chosen?['Ипотечное страхование · '+data.area.label,'Остаток кредита '+money(sum)+'. '+titles+'.',
       manual?'Цены из предложений за год.':'Ориентиры на год по таблице '+data.source+', сверено '+data.checked+'.',
       ...prices.map(p=>p.name+' · '+money(p.amount)+(p===chosen?' (выбрано)':'')),
       manual?'':'Уточните цену и условия в банке. '+data.url].filter(Boolean).join('\n'):'';
     ready.disabled=!chosen;
     ready.textContent=modal?(chosen?'Учесть '+money(chosen.amount):'Учесть страховку'):'Обсудить с экспертом';
     ready.onclick=()=>{
       if(!chosen)return;
       if(modal)options.accept({id:chosen.id,name:chosen.name,sum,amount:chosen.amount,manual,mask,city:city.value,titles,custom:manual?values().slice(0,3):null});
       else consult('Сравнить полисы',summary);
     };
   }
   function mode(value,reset=true){
     manual=value;
     if(reset)selected='';
     by('pol-reset').hidden=true;
     by('ins-example').setAttribute('aria-pressed',String(!manual));
     by('ins-manual').setAttribute('aria-pressed',String(manual));
     by('title-risk').hidden=!manual;
     holder.hidden=manual;custom.hidden=!manual;update();
   }
   by('ins-manual').onclick=()=>mode(true);
   by('ins-example').onclick=()=>mode(false);
   by('pol-clear').hidden=!(modal&&options.previous);
   by('pol-clear').onclick=()=>options.accept(null);
   by('pol-copy').onclick=async()=>{
     try{await navigator.clipboard.writeText(summary);by('pol-copy').textContent='Скопировано'}
     catch{const out=by('pol-text');out.value=summary;out.hidden=false;out.select()}
   };
   root.oninput=e=>{
     if(e.target===city||check.includes(e.target))selected='';
     if(custom.contains(e.target))by('pol-reset').hidden=true;
     update();
   };
   debt.onfocus=()=>{if(!modal&&Number.isFinite(read(debt.value)))debt.value=String(read(debt.value)).replace('.',',')};
   debt.onblur=()=>{const v=read(debt.value);if(v>=1)debt.value=fmt(v)};
   mode(!!options.previous?.manual,false);
 }
 function open(options){
   const dialog=document.createElement('dialog');
   dialog.id='policy-dialog';
   dialog.setAttribute('aria-labelledby','pol-title');
   dialog.innerHTML='<div class="pol-bar"><strong>2К Сделка</strong><button autofocus>Закрыть</button></div><div id="policy"></div>';
   dialog.querySelector('button').onclick=()=>dialog.close();
   dialog.onclose=()=>dialog.remove();
   mount(dialog.querySelector('#policy'),{...options,accept:q=>{dialog.close();options.accept(q)}});
   document.body.append(dialog);dialog.showModal();
 }
 if(!local){
   const page=document.getElementById('policy');
   if(page){
     const render=()=>{
       const params=new URLSearchParams(location.hash.split('?')[1]);
       mount(page,{sum:Number(params.get('sum')),city:params.get('city')});
       if(location.hash.startsWith('#policy'))page.scrollIntoView({behavior:'instant'});
     };
     render();
     addEventListener('hashchange',()=>{if(location.hash.startsWith('#policy?'))render()});
   }
 }
 function reprice(old,sum){
   if(!old||old.sum===sum)return old;
   if(old.manual)return null;
   const match=list(sum,old.mask,old.city).find(p=>p.id===old.id);
   return match?{...old,sum,amount:match.amount}:null;
 }
 return {open,price,list,reprice};
})();
if(typeof module!=='undefined')module.exports=Policy;
