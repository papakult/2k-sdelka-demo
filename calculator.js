'use strict';
(async function calculator(){
 const el=id=>document.getElementById(id),put=(id,v)=>el(id).textContent=v;
 const show=(id,visible)=>el(id).hidden=!visible;
 const node=(tag,parent,text,cls='')=>{
  const a=document.createElement(tag);a.className=cls;a.textContent=text;parent.append(a);return a;
 };
 const link=(parent,text,url)=>{
  const a=node('a',parent,text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
 };
 const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
 const num=v=>fmt.format(v),money=v=>num(v)+' ₽',rounded=v=>money(Math.round(v)),pct=v=>num(v)+'%';
 const val=id=>el(id).value;
 const read=id=>Purchase.read(val(id),['years','months','change','delay','duration'].includes(id));
 const yearUnit=n=>n%10===1&&n!==11?'год':n%10>=2&&n%10<=4&&Math.floor(n/10)!==1?'года':'лет';
 const set=(id,v)=>el(id).value=Number.isFinite(v)?num(v):'';
 const priceInput=el('price'),downInput=el('down'),rateInput=el('rate');
 const fields=all('#mortgage .field'),ranges=all('#mortgage input[type=range]');
 const options=all('input[name=program]'),choose=id=>options.find(o=>o.value===id).checked=true;
 const query=new URLSearchParams(location.search);
 const extended=query.get('extended')==='1';
 const manager=query.get('manager')==='1';
 for(const item of options.filter(i=>['rural','east'].includes(i.value))){
  item.disabled=!extended;item.parentElement.hidden=!extended;
 }
 show('pricing',extended);show('trainingLink',extended);show('capitalFlag',!extended);
 $('.floating-pay').hidden=!extended;
 if(!extended){
  $('.costs summary').firstChild.textContent='Расходы на сделку ';
  $('.costs p').hidden=el('capital').parentElement.hidden=true;
  el('initial').previousElementSibling.textContent='Взнос и расходы';
 }
 if(manager){
  $('#mortgage h2').textContent='Расчет для клиента';
  if(el('salesQR')){
   show('salesQR',true);
   el('copySales').onclick=async()=>{
    try{await navigator.clipboard.writeText($('#salesQR a').href);put('copySales','Ссылка скопирована')}
    catch{put('copySales','Нажмите и удерживайте ссылку выше')}
   };
  }
 }
 let policy=null,policyReset=false,lastFullPrice,exactPrice=false;
 let cfg,preview=false,mode='loan',firm='',demo=null,byPercent=false,perMetre=false,minDown;
 let current,baseQuote,own='',lastAuto=true,promoRate='16',drawRate='16';
 const isParts=()=>mode==='parts';
 let permitted=[],syncing=false,presetUsed=false;
 const selected=()=>permitted.find(o=>o.id===firm);
 const example=()=>{const item=selected();return item&&Examples.find(e=>e.company===item.name&&e.city===item.city)};
 function title(){
  const item=selected();
  if(!item)return 'Расчет покупки';
  return [item.name,item.location,firm!=='tea'&&val('project').trim()].filter(Boolean).join(' · ');
 }
 const visiblePay=c=>c.mode==='parts'||c.monthly<100?money(c.monthly):rounded(c.monthly);
 const familyKinds={flat:'новостройка',special:'особые условия',house:'строительство дома',other:'другие условия'};
 function resetFirm(id){
  const item=permitted.find(o=>o.id===id)||permitted[0];
  firm=item?.id||'';demo=null;presetUsed=false;
  el('project').value='';
  const list=el('complexes');list.replaceChildren();
  for(const name of (item&&Projects[item.city][item.name])||[])list.append(new Option(name,name));
  show('offerPlace',!!item);show('siteLine',!!item&&firm!=='tea');
  show('singleOffer',permitted.length===1);show('chooseOffer',permitted.length>1);
  put('offerName',item?.name||'');put('offerLocation',item?.location||'');
  el('offerPick').value=firm;
  show('offerNote',firm==='tea');
  put('offerNote',firm==='tea'?'Цена и условия для примера. Укажите суммы из предложения по вашей квартире.':'');
 }
 function initialFirm(){
  return permitted.find(o=>o.id===query.get('offer'))?.id||
   permitted.find(o=>o.city===query.get('city'))?.id||permitted[0]?.id;
 }
 function configure(state,initial){
  const items=Offers.items.filter(o=>state?.enabled.includes(o.id));
  if(!initial&&items.map(o=>o.id).join()===permitted.map(o=>o.id).join())return;
  permitted=items;
  const select=el('offerPick');
  select.replaceChildren(...items.map(o=>new Option(o.name+' · '+o.location,o.id)));
  if(initial)return;
  el('examples').close();el('sampleList').replaceChildren();
  const previous=firm,active=id=>items.some(o=>o.id===id);
  const removed=baseQuote&&!active(baseQuote.state.firm);
  if(removed){
   baseQuote=null;put('keep','Сравнить два варианта');
  }
  if(!active(firm)){
   el('policy-dialog')?.close();
   if(policy){policy=null;policyReset=true;set('policyCost',0)}
   discardPreset();resetFirm(initialFirm());
   put('offerNote','Список обновился. Проверьте условия расчета.');show('offerNote',true);
  }else{
   select.value=firm;
   show('singleOffer',items.length===1);show('chooseOffer',items.length>1);
  }
  if(removed||!active(previous)){
   el('sendQuote').close();el('payments').close();
   if(!el('copybox').hidden)el('consult').close();
   el('message').value='';put('quote','');
  }
  refresh();
 }
 async function sync(){
  if(!extended||syncing||document.hidden)return;
  syncing=true;
  try{configure(await Offers.read(4500),false)}catch{/* keep the last verified list in this page */}
  finally{syncing=false}
 }
 // When the project changes, do not silently carry a developer's example to a different offer.
 function discardPreset(){
  if(!presetUsed)return;
  el('adjust').value='none';set('fee',0);
  el('stylePay').value='equal';el('step').value='1';set('months',24);
  byPercent=false;set('down',Purchase.portion(read('price'),30));
  demo=null;presetUsed=false;
 }
 function applyExample(e){
  if(e!==example())return;
  setMode('parts');
  resetFirm(firm);el('project').value=e.project||'';
  el('stylePay').value=e.style||'equal';el('step').value='1';el('adjust').value=e.markup?'plus':'none';
  byPercent=true;
  for(const [k,v] of Object.entries({downPct:e.pct,fee:e.markup||0,months:e.months,delay:e.delay||3,nextPct:e.nextPct||20,
    first:e.first??50000,change:e.change||6,later:e.later||100000}))set(k,v);
  demo=e;presetUsed=true;el('examples').close();refresh();
 }
 el('showExamples').onclick=()=>{
  const box=el('sampleList');box.replaceChildren();
  const e=example();if(!e)return;
  const row=node('section',box,'');node('strong',row,e.company+(e.project?' · '+e.project:''));
  node('div',row,e.caption);node('p',row,e.note);
  node('button',row,'Применить пример').onclick=()=>applyExample(e);link(row,'Источник',e.url);
  el('examples').showModal();
 };
 function setMode(next){
  if(mode===next)return;
  el('okArea').checked=false;
  if(mode==='promo')promoRate=rateInput.value;
  if(mode==='tranche')drawRate=rateInput.value;
  if(mode==='loan'&&!lastAuto)own=rateInput.value;
  if(next==='promo')rateInput.value=promoRate;
  if(next==='tranche')rateInput.value=drawRate;
  if(next==='loan')lastAuto=true;
  if(presetUsed)discardPreset();
  mode=next;demo=null;
 }
 all('[data-mode]').forEach(b=>b.onclick=()=>{setMode(b.dataset.mode);refresh()});
 function setup(){
  const loan=mode==='loan',promo=mode==='promo',parts=isParts(),tranche=mode==='tranche';
  for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  show('programs',loan);show('programDetails',loan);show('exampleLine',!!example());show('stage',tranche||promo);show('parts',parts);
  fields[2].hidden=fields[3].hidden=parts;
  $('label[for=rate]').textContent=promo?'Ставка после акции':'Годовая ставка';
  show('drawBox',tranche);show('onlyBox',tranche);show('earlyBox',promo);
  put('stageInfo',promo?'Платеж пересчитается по новой ставке на остаток долга и срока. Обе ставки указаны для примера.':'Банк выдает остаток после первого периода. Срок общий. Без галочки первый платеж рассчитан на весь срок кредита. Введите ставку банка.');
  put('showExamples','Пример рассрочки');
  if(!demo)put('applied','');
  show('applied',!!demo);
  if(demo){
   put('applied',demo.note+' ');link(el('applied'),'Источник',demo.url);
  }
  const style=val('stylePay'),split=style==='split',steps=style==='staged',regular=style==='equal'||split;
  for(const id of ['delayBox','nextBox'])show(id,split);
  show('stepBox',regular);show('firstBox',!regular);show('changeBox',steps);show('laterBox',steps);
  put('partInfo',regular?(split?'До второго взноса платежей нет. Затем остаток делится на равные части. ':'')+'Если срок не делится на интервал, последняя часть вносится в конце срока. Проценты не начисляются.':'В последний месяц вместо обычного платежа вносится весь остаток. Если регулярных платежей нет, введите 0.');
  const needArea=loan&&options.find(o=>o.checked).value==='crimea';
  show('sqm',perMetre||needArea);
  el('sqmRate').closest('label').hidden=!perMetre;
  el('sqm').classList.toggle('areaOnly',needArea&&!perMetre);show('downBox',byPercent);
  put('metres',perMetre?'Ввести полную цену':'Цена за м²');
  el('metres').setAttribute('aria-expanded',String(perMetre));
  show('feeBox',val('adjust')!=='none');show('net',val('adjust')==='none');show('dealSum',val('adjust')!=='none');
 }
 function pricing(){
  const area=read('area'),square=read('sqmRate');
  if(perMetre&&!exactPrice)set('price',area>0&&square>0&&area*square<=999999999?Math.round(Math.round(area*100)*Math.round(square*100)/100)/100:NaN);
  const raw=read('price'),fee=val('adjust')==='none'?0:read('fee')*(val('adjust')==='plus'?1:-1);
  const price=fee<=100&&fee> -100?(Math.round(raw*100)+Math.round(Purchase.portion(raw,fee)*100))/100:NaN;
  const priceText=Number.isFinite(price)&&price>=100000&&price<=999999999?money(price):'Проверьте цену';
  $('#net b').textContent=priceText;put('dealSum','Цена по договору · '+priceText);
  if(byPercent)set('down',read('downPct')<=100?Purchase.portion(price,read('downPct')):NaN);
  const down=read('down'),share=price>0?down*100/price:NaN;
  put('pct',share>=0&&share<=100?pct(share):'В %');
  all('[data-pct]').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(share-Number(b.dataset.pct))<.0001)));
  ranges[0].max=Math.max(50000000,raw||0);ranges[1].max=Math.max(price||0,1);
  return {raw,price,fee,down,area,share};
 }
 function familyRate(c){
  const base=cfg.rates['f'+val('children')][0],special=cfg.rates.special[0],kind=val('kind');
  if(kind==='house')return special;
  return kind==='special'||c.down>=c.price*.5?Math.min(base,special):base;
 }
 function programme(c){
  const id=options.find(o=>o.checked).value,family=id==='family',standard=id==='standard',auto=id!=='own';
  const kind=val('kind'),key=family?'f'+val('children'):standard?'own':id;
  const [normal,limitM=null,min=null]=id==='crimea'?[8,8,20.1]:cfg.rates[key],limit=limitM===null?null:Math.min(id==='it'?9:Infinity,limitM)*1e6;
  put('standardHint',cfg.date?pct(cfg.rates.own[0])+' · усредненная':'Нет ставки');
  put('familyHint',!cfg.date?'Нет ставки':kind==='other'?'Уточните условия':pct(familyRate(c)));
  let rate=normal,note=Loans.conditions[id],warning='';
  const crimea=id==='crimea';
  show('afterBox',crimea&&read('years')>15);
  if(crimea){
   if(read('years')>15)note+=' С 16-го года показан сценарий по выбранной вами ставке. Фактическую ставку уточните в банке.';
   warning=Purchase.eligibility({id,price:c.price,area:c.area,prior:val('priorLoan'),years:read('years')});
  }
  if(family){
   if(kind==='other'){
    note='Для вторичного жилья нужны дополнительные основания и проверка населенного пункта.';
    warning='Для вторичного жилья проверьте право на программу в банке или выберите свою ставку.';
   }else if(kind==='house'||kind==='special'||c.down>=c.price*.5){
    rate=familyRate(c);
    note=(kind==='house'?'Строительство дома.':kind==='special'?'Ребенок с инвалидностью до 18 лет.':'Взнос от 50%, есть ребенок младше 7 лет.')+' Лимит по числу детей для примера. Уточните порог взноса и ставку в банке.';
    if(normal<rate)note+=' Сравните с обычными условиями для многодетных семей.';
   }
  }
  if(family){
   const prior=Loans.history(val('priorLoan'));
   if(prior.blocked)warning=prior.message;
   else if(prior.message)note+=' '+prior.message;
  }
  const outside=id==='rural'||id==='east';
  show('otherArea',outside);
  if(outside&&!el('okArea').checked)warning='Для квартиры в выбранном городе эта программа не подходит. Выберите другую программу или подтвердите расчет вне города.';
  if(!warning&&outside&&read('years')>(id==='rural'?25:20))warning='Сократите срок до '+(id==='rural'?25:20)+' лет.';
  if(auto){
   if(!lastAuto)own=rateInput.value;
   set('rate',warning?NaN:rate);
  }else if(lastAuto)rateInput.value=own;
  lastAuto=auto;
  for(const field of ['children','kind'])el(field).closest('label').hidden=!family;
  const previous=el('priorLoan');
  previous.parentElement.firstChild.textContent=crimea?'Заемщик уже получал ипотеку по другой федеральной программе?':'Раньше у семьи была льготная ипотека?';
  previous.options[2].hidden=crimea&&previous.value!=='both';
  previous.options[2].textContent=crimea?'Да, кредит погашен':'Да, погасили и родился еще ребенок';
  previous.options[3].textContent=crimea?'Да':'Да, условия повтора не выполнены';
  show('family',family||crimea);show('rules',auto&&!standard);if(auto&&!standard)el('rules').href=Loans.sources[id];
  put('eligibility',note+(auto&&!standard&&!crimea&&cfg.date?' Условия на '+cfg.date.split('-').reverse().join('.')+'.':''));
  put('terms',!cfg.date?'Ставки не загрузились. Введите ставку банка.':warning?'Проверьте программу':standard?pct(rate)+' годовых · усредненная ставка':auto?pct(rate)+' годовых · до '+num(limit/1e6)+' млн ₽ · взнос от '+pct(min):'Индивидуальные условия');
  const over=auto&&!standard&&!warning&&Math.round(c.price*100)-Math.round(c.down*100)>Math.round(limit*100);
  const combo=over&&(family||id==='it');
  show('combo',combo);
  const split=combo&&el('splitLoan').checked;show('marketBox',split);
  if(combo)put('splitInfo','Сверх лимита '+money(c.price-c.down-limit)+'. Модель двух частей на один срок. Уточните у банка доступность и ставку, фактический расчет может отличаться.');
  if(!warning&&auto&&!standard&&c.price>=100000&&c.down>=0&&c.down<c.price){
   minDown=Purchase.minimumDown(c.price,min,limit,split);
   if(c.down<minDown){
    warning='Увеличьте первый взнос до '+money(minDown)+(combo&&!split?' или рассчитайте сумму сверх лимита отдельно.':'.');
    put('enough','Внести '+money(minDown));show('enough',true);
   }
  }
  if(id==='it'){
   const issue=Purchase.eligibility({...c,id,years:read('years'),split,limit});
   if(issue&&(!warning||read('years')>30||c.price-c.down>18e6))warning=issue;
   if(c.price-c.down>18e6||split&&c.price-c.down<9150000){
    minDown=Purchase.minimumDown(c.price,min,c.price-c.down>18e6&&split?18e6:limit,false);
    put('enough','Внести '+money(minDown));show('enough',true);
   }
  }
  return {id,prior:val('priorLoan'),warning,family,auto,split,outside,limit,market:split?read('market'):null,name:Loans.names[id]+(standard?' · усредненная ставка':'')+(family?' · '+el('children').selectedOptions[0].text+' · '+familyKinds[kind]:'')};
 }
 function readDeal(){
  setup();
  const c=pricing(),years=read('years');
  show('combo',false);show('enough',false);
  const pr=mode==='loan'?programme(c):{auto:false,name:Purchase.modes[mode]};
  const fixed=pr.id==='standard'||pr.id==='own';
  show('standardTools',fixed);show('backTerms',fixed);
  el('bankRate').hidden=!cfg.date;
  put('bankRate',pr.id==='standard'?'Ввести ставку банка':'Вернуть стандартную ставку '+pct(cfg.rates.own[0]));
  for(const b of all('[data-years]'))b.setAttribute('aria-pressed',String(years===Number(b.dataset.years)));
  rateInput.readOnly=ranges[3].disabled=pr.auto;fields[3].classList.toggle('automatic',pr.auto);
  put('unit',yearUnit(years));
  ranges[3].max=Math.max(Math.min(read('rate')||0,100),40);
  ranges.forEach((r,i)=>{
   r.value=read(['price','down','years','rate'][i])||0;
   r.style.setProperty('--fill',(100*(r.value-r.min)/(r.max-r.min))+'%');
  });
  if(perMetre&&!(c.area>0&&read('sqmRate')>0&&c.raw>0))throw Error('Укажите площадь и цену квадратного метра.');
  if(!Number.isFinite(c.raw)||c.raw<100000||c.raw>999999999)throw Error('Проверьте цену. Пример ввода 8 000 000,55.');
  if(!Number.isFinite(c.price))throw Error('Проверьте наценку или скидку. Скидка должна быть меньше 100%.');
  if(byPercent&&!(read('downPct')<100))throw Error('Взнос в процентах должен быть меньше 100%.');
  if(pr.warning)throw Error(pr.warning);
  if(policy){
   const sum=(Math.round(c.price*100)-Math.round(c.down*100))/100;
   if(isParts()||sum>0){
    policy=isParts()?null:Policy.reprice(policy,sum);
    set('policyCost',policy?.amount||0);
    policyReset=!policy;
   }
  }
  const extra=all('.extra').reduce((sum,x)=>sum+(x.value.trim()?Purchase.read(x.value):0),0);
  const capital=extended&&val('capital').trim()?read('capital'):0;
  const args={mode,years,afterRate:read('afterRate'),hasCapital:extended?capital>0:el('hasCapital').checked,byMetre:perMetre,sqmRate:read('sqmRate'),rate:read('rate'),duration:read('duration'),draw:read('draw'),only:el('only').checked,early:read('early'),
   months:read('months'),step:Number(val('step')),style:val('stylePay'),first:read('first'),later:read('later'),change:read('change'),
   delay:read('delay'),next:Purchase.portion(c.price,read('nextPct')),extra,capital,place:pr.outside?'Расчет для подходящей территории вне выбранного города':title(),sample:demo?.company,...c,...pr};
  return {...Purchase.calculate(args),policy};
 }

 function explain(c){
  const parts=c.mode==='parts',promo=c.mode==='promo',tranche=c.mode==='tranche';
  const rows=c.rows,n=rows.at(-1)[0],first=rows[0][0];
  const tag=(from,to)=>from===to?from+'-й месяц':'Месяцы '+from+'–'+to;
  const phases=[];
  let headline='Ежемесячный платеж',detail='',alert='',label=c.name;
  if(parts){
   const frequency={1:'Ежемесячно',3:'Раз в квартал',6:'Раз в полгода'}[c.step];
   const equal=c.style==='equal',split=c.style==='split',staged=c.style==='staged';
   label+=' · '+n+' мес.';
   if(equal||split){
    const row=rows[split?1:0];
    headline=split?'Вторая часть взноса · '+tag(first,first):frequency;
    detail='Платежи '+frequency.toLowerCase()+'. Всего '+(rows.length-Number(split))+(split?' после второго взноса.':'.');
    phases.push([split?frequency+' с '+row[0]+'-го мес.':'Первый платеж · '+tag(first,first),money(row[1])]);
    if(rows.length>1&&row!==rows.at(-1))phases.push(['Последний · '+tag(n,n),money(c.last)]);
   }else{
    headline=tag(1,staged?c.change:n-1);
    if(staged)phases.push([tag(c.change+1,n-1),money(c.later)]);
    phases.push(['Остаток · '+tag(n,n),money(c.last)]);
    detail='В последний месяц платите только остаток.';
   }
  }else{
   label+=' · '+n+' мес.';
   if(promo||tranche){
    headline=tag(1,c.duration);
    if(promo)detail=pct(c.early)+' годовых первые '+c.duration+' мес., затем '+pct(c.rate)+'.';
    else detail='Ставка '+pct(c.rate)+'. Первый транш '+money(c.draw)+', второй '+money(c.principal-c.draw)+' после '+c.duration+' мес. До этого '+(c.only?'платите только проценты.':'платежи с погашением долга.');
    phases.push([tag(c.duration+1,n),rounded(rows[c.duration][1])]);
   }else{
    detail=c.split?money(c.limit)+' под '+pct(c.rate)+', еще '+money(c.principal-c.limit)+' под '+pct(c.market)+'. Две части, один срок.':pct(c.rate)+' годовых.';
    if(c.id==='standard'||c.id==='own'){
      const periods=n%10>=2&&n%10<=4&&n%100!==12?'платежа':'платежей';
      detail=(c.id==='standard'?'Стандартная ипотека. Усредненная ставка ':'Своя ставка ')+pct(c.rate)+' на '+c.years+' '+yearUnit(c.years)+'. Всего '+n+' '+periods+'.';
    }
    if(c.id==='crimea'&&n>180){
     headline='В месяц первые 15 лет';
     alert='С 16-го года при '+pct(c.afterRate)+' в месяц '+rounded(rows[180][1]);
     detail='Первые 15 лет под 8%. Далее расчет по ставке '+pct(c.afterRate)+'. Уточните ее в банке.';
    }
    if(c.family&&n>180){
     headline='В месяц первые 15 лет';
     alert='С 16-го года до '+rounded(rows[180][1])+' в месяц';
     detail+=' Показан верхний сценарий. После 15 лет для льготной части берем до '+pct(c.rate+4)+'. Ставка может быть ниже и зависит от ключевой ставки в будущем.';
    }
   }
  }
  return {headline,detail,alert,phases,label};
 }
 function compare(){
  el('keep').disabled=!current&&!baseQuote;
  const d=el('diff');d.replaceChildren();d.hidden=!baseQuote;
  if(!baseQuote)return;
  node('strong',d,'Первый вариант');
  node('p',d,baseQuote.place+' · '+baseQuote.label,'note');
  if(!current){node('p',d,'Сначала проверьте новый расчет.');return}
  node('p',d,'Измените условия выше для сравнения. Суммы в рублях.','note');
  for(const [name,key] of [['',''],['На старте','initial'],['Первый платеж','monthly'],['Самый большой','peak'],['Последний','last'],['Всего','cost']]){
   const row=node('div',d,'','diffRow');
   for(const v of [name,key?num(Math.round(baseQuote[key])):'Первый',key?num(Math.round(current[key])):'Сейчас'])node('span',row,v);
  }
  const delta=Math.round(current.cost-baseQuote.cost);
  node('strong',d,delta===0?'Итоговая сумма одинаковая':'Сейчас на '+money(Math.abs(delta))+(delta>0?' дороже':' дешевле'));
  node('p',d,'Сравнение по сумме за весь срок, без учета инфляции.','note');
  node('button',d,'Вернуться к первому варианту','plain').onclick=()=>{
   const back=baseQuote.state;restore(back);refresh();el('mortgage').scrollIntoView();
  };
 }
 function refresh(){
  let error='';
  try{
   current=readDeal();Object.assign(current,explain(current));
  }catch(e){current=null;error=e.message}
  put('error',error);
  const c=current;
  put('rateCaution',isParts()?'Уточните график и итоговую стоимость у застройщика.':'Ставка примерная. Банк может изменить условия с учетом индивидуальных особенностей заемщика.');
  show('finishBlock',!extended&&!preview);
  notice.update(c);
  ['schedule','discuss','share'].forEach(id=>el(id).disabled=!c);
  const float=$('.floating-pay');
  float.href=c?'#estimate':'#error';
  float.querySelector('strong').textContent=c?visiblePay(c):'Проверьте поля';
  float.querySelector('span').textContent=!c?'Расчет':isParts()?'Первый платеж':c.id==='standard'?'Стандартная / мес.':c.id==='own'?'Своя ставка / мес.':'В месяц';
  float.setAttribute('aria-label',c?'Перейти к расчету. '+c.name+'. '+visiblePay(c):'Перейти к ошибке расчета');
  show('second',!!c?.alert);put('second',c?.alert||'');
  put('labelProject',c?.place||title());put('paymentTitle',c?.headline||'Проверьте условия');
  put('monthly',c?visiblePay(c):'–');
  put('forecast',c?c.detail:error);
  put('principalName',isParts()?'Остаток после взноса':'Сумма кредита');
  put('totalName',isParts()?'Сумма наценки или скидки':'Всего выплат банку');
  const insurance=el('policyLink');
  if(insurance){
   insurance.hidden=isParts()||!c;
   const city=selected()?.city==='kr'?'krasnodar':'sochi';
   insurance.href='strahovanie.html#policy'+(c&&!isParts()?'?sum='+c.principal.toFixed(2)+'&city='+city:'');
   insurance.textContent=policy?'Изменить страховку':'Рассчитать страховку';
   show('policyBadge',!!c&&!isParts()&&!!(policy||policyReset));
   put('policyBadge',policy?policy.name+' · '+money(policy.amount)+' за первый год'+(policy.manual?'':' (ориентир)'):'Сумма изменилась. Выберите полис заново.');
   insurance.onclick=e=>{
    if(!current||isParts()||e.metaKey||e.ctrlKey||e.shiftKey||typeof Policy==='undefined')return;
    e.preventDefault();
    const sum=current.principal;
    Policy.open({sum,city:policy?.city||city,previous:policy,accept:q=>{
     if(!current||current.principal!==sum||isParts())return;
     policy=q;policyReset=false;
     set('policyCost',q?.amount||0);refresh();
    }});
   };
  }
  show('interestLine',!isParts());show('breakdown',!!c);
  for(const [id,value] of Object.entries({principal:c?.principal,contract:c?.price,interest:c?.interest,initial:c?.initial,total:isParts()?c?.price-c?.raw:c?.total,overall:c?.cost})){
   put(id,!c?'–':isParts()||c.id==='standard'||c.id==='own'||['contract','principal','initial'].includes(id)?money(value):rounded(value));
  }
  el('periods').replaceChildren();
  if(c){
   for(const [name,value] of c.phases){
    const r=node('div',el('periods'),'');node('span',r,name);node('b',r,value);
   }
   const pieces=[c.down,c.principal,c.interest];
   all('#breakdown i').forEach((item,i)=>item.style.width=100*pieces[i]/(c.price+c.interest)+'%');
   el('breakdown').title='Первый взнос, сумма финансирования и проценты';
  }
  compare();
 }
 function summary(c){
  const lines=[c.place,c.label,c.byMetre||c.id==='crimea'?'Площадь '+num(c.area)+' м², цена за м² '+money(c.price/c.area)+'.':'','Стоимость '+money(c.raw)+(c.fee?', '+(c.fee>0?'наценка ':'скидка ')+pct(Math.abs(c.fee))+', по договору '+money(c.price):'')+'.',
   'Взнос '+money(c.down)+' ('+pct(c.share)+').'+(c.capital?' В том числе маткапитал '+money(c.capital)+'.':''),
   !extended?'Маткапитал во взносе: '+(c.hasCapital?'есть':'нет')+'.':'',
   c.policy?'В расходах страховка на первый год, '+c.policy.name+', '+c.policy.titles.toLowerCase()+', '+money(c.policy.amount)+(c.policy.manual?' (введенная цена).':' (ориентир).'):'',
   'Расходы '+money(c.extra)+(extended?'. Своих денег на старте ':'. Взнос и расходы ')+money(c.initial)+'.',
   (c.mode==='parts'?'Остаток':'Кредит')+' '+money(c.principal)+'.',
   c.headline+' · '+visiblePay(c),...c.phases.map(p=>p.join(' · ')),c.alert,c.detail];
  if(c.mode!=='parts')lines.push('Проценты за весь срок '+money(c.interest)+'.');
  lines.push('Итого с расходами '+money(c.cost)+'.');
  if(c.sample)lines.push('Условный пример. Уточните график у застройщика.');
  return lines.filter(Boolean).join('\n');
 }
 const quote=()=>['2К Сделка. Предварительный расчет',preview?'Предпросмотр ставок.':'',
    baseQuote?'Первый вариант\n'+summary(baseQuote):'',(baseQuote?'Текущий вариант\n':'')+summary(current),
    el('rateCaution').textContent,'Сверьте условия с банком и застройщиком. Не оферта.'].filter(Boolean).join('\n\n');
 const formItems=all('#mortgage .fields input:not([type=range]),#mortgage .fields select');
 const numberFields=formItems.filter(x=>x.tagName==='INPUT'&&x.type==='text'&&x.id!=='project');
 function snapshot(){
  return {policy,policyReset,mode,firm,demo,presetUsed,lastFullPrice,exactPrice,perMetre,byPercent,own,promoRate,drawRate,lastAuto,values:formItems.map(i=>['checkbox','radio'].includes(i.type)?i.checked:i.value)};
 }
 function restore(s){
  resetFirm(s.firm);
  ({policy,policyReset,mode,demo,presetUsed,lastFullPrice,exactPrice,byPercent,perMetre,own,promoRate,drawRate,lastAuto}=s);
  formItems.forEach((input,i)=>{
   if(['checkbox','radio'].includes(input.type))input.checked=s.values[i];
   else input.value=s.values[i];
  });
 }
 function reset(){
  notice.reset();
  policy=null;policyReset=false;
  formItems.forEach(x=>{
   if(x.tagName==='SELECT')x.selectedIndex=0;
   else if(x.type==='checkbox'||x.type==='radio')x.checked=x.defaultChecked;
   else x.value=x.defaultValue;
  });
  mode='loan';perMetre=byPercent=false;lastAuto=true;resetFirm(initialFirm());
  drawRate=promoRate='16';own=num(cfg.rates.own[0]);
  el('children').value='2';$('.costs').open=false;
  set('afterRate',cfg.rates.own[0]);set('market',cfg.rates.own[0]);
  const requested=query.get('program');
  choose(!cfg.date?'own':options.some(i=>i.value===requested&&!i.disabled)?requested:manager||requested?'standard':'family');
  if(Object.hasOwn(Purchase.modes,query.get('mode')))setMode(query.get('mode'));
  baseQuote=null;put('keep','Сравнить два варианта');refresh();
 }
 el('keep').onclick=()=>{
  if(baseQuote){baseQuote=null;put('keep','Сравнить два варианта')}
  else if(current){baseQuote={...current,state:snapshot()};put('keep','Завершить сравнение')}
  compare();
  if(baseQuote)el('mortgage').scrollIntoView();
 };
 function removeExample(){
  if(!demo)return;
  demo=null;
 }
 function update(input){
  if(input.id==='policyCost'){policy=null;policyReset=false}
  if(input.id==='offerPick'&&policy){policy=null;policyReset=true;set('policyCost',0)}
  if(input===priceInput)perMetre=false;
  if(input.id==='area'||input.id==='sqmRate')exactPrice=false;
  if(perMetre&&input===el('area')&&!val('sqmRate').trim()&&read('area')>0&&lastFullPrice>0)set('sqmRate',lastFullPrice/read('area'));
  if(input.name==='program'||input===el('offerPick'))el('okArea').checked=false;
  if(input===downInput)byPercent=false;
  if(input===el('offerPick')){discardPreset();resetFirm(val('offerPick'))}
  if(!['price','area','sqmRate','capital'].includes(input.id)&&!input.classList.contains('extra'))removeExample();
  refresh();
 }
 for(const i of formItems){
  if(['radio','checkbox'].includes(i.type)||i.tagName==='SELECT')i.onchange=()=>update(i);
  else i.oninput=()=>update(i);
 }
 for(const i of numberFields){
  i.inputMode=['years','change','delay','months','duration'].includes(i.id)?'numeric':'decimal';
  i.onfocus=()=>{
   const v=Purchase.read(i.value);
   if(!i.readOnly&&Number.isFinite(v))i.value=String(v).replace('.',',');
   i.select();
  };
  i.onblur=()=>{
   const v=i.id?read(i.id):Purchase.read(i.value);
   if(Number.isFinite(v))i.value=num(v);
   refresh();
  };
 }
 ranges.forEach((r,i)=>r.oninput=()=>{
  const input=el(['price','down','years','rate'][i]);input.value=num(+r.value);update(input);
 });
 el('enough').onclick=()=>{byPercent=false;set('down',minDown);refresh()};
 el('metres').onclick=()=>{
  if(!perMetre){
   lastFullPrice=read('price');
   exactPrice=lastFullPrice>0;
   if(exactPrice&&read('area')>0)set('sqmRate',lastFullPrice/read('area'));
  }else if(!val('price').trim()&&lastFullPrice>0)set('price',lastFullPrice);
  perMetre=!perMetre;refresh();if(perMetre)el('area').focus();
 };
 all('[data-pct]').forEach(b=>b.onclick=()=>{byPercent=true;set('downPct',Number(b.dataset.pct));removeExample();refresh()});
 el('customPct').onclick=el('pct').onclick=()=>{
  if(!byPercent){
   const share=pricing().share;
   set('downPct',share>=0&&share<100?share:30);
  }
  byPercent=true;removeExample();refresh();el('downPct').focus();
 };
 el('cashDown').onclick=()=>{byPercent=false;removeExample();refresh();downInput.focus()};
 for(const b of all('[data-years]'))b.onclick=()=>{
  set('years',Number(b.dataset.years));update(el('years'));
 };
 el('bankRate').onclick=()=>{
  const manual=options.find(o=>o.checked).value==='standard';
  if(!cfg.date)return;
  choose(manual?'own':'standard');
  update(options.find(o=>o.checked));
  if(manual){rateInput.focus();rateInput.select()}
 };
 el('backTerms').onclick=()=>{
  el('programs').scrollIntoView({block:'start',behavior:'instant'});
  options.find(o=>o.checked).focus({preventScroll:true});
 };
 el('reset').onclick=reset;
 el('discuss').onclick=()=>{if(current)consult('Расчет покупки',quote())};
 el('share').onclick=()=>{
  if(!current)return;
  el('message').value=quote();put('copyText','Скопировать текст');
  el('sendQuote').showModal();
 };
 if(navigator.share){
  const send=node('button',el('sendQuote'),'Отправить с телефона','native');
  send.onclick=async()=>{
   try{await navigator.share({title:'Расчет покупки',text:el('message').value})}
   catch(e){if(e.name!=='AbortError')send.textContent='Скопируйте текст вручную'}
  };
 }
 el('copyText').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('message').value);put('copyText','Скопировано')}
  catch{el('message').focus();el('message').select();put('copyText','Скопируйте выделенный текст')}
 };
 el('printDeal').onclick=()=>{
  $('.printQuote')?.remove();
  const receipt=node('section',document.body,'','printQuote');
  node('h1',receipt,'2К Сделка');node('p',receipt,'Предварительный расчет покупки');
  for(const [i,c] of (baseQuote?[baseQuote,current]:[current]).entries()){
   const box=node('section',receipt,'');
   node('h2',box,(baseQuote?(i?'Второй вариант. ':'Первый вариант. '):'')+c.place);
   for(const line of summary(c).split('\n').slice(1))node('div',box,line,line.startsWith('Итого')?'sum':'');
  }
  node('small',receipt,(preview?'Предпросмотр ставок. ':'')+'Сверьте условия с банком и застройщиком. Не оферта.');
  el('sendQuote').close();
  window.addEventListener('afterprint',()=>receipt.remove(),{once:true});window.print();
 };
 el('schedule').onclick=()=>{
  if(!current)return;
  const c=current;
  put('loanInfo',c.place+' · '+c.label+'. Взнос '+money(c.down)+'. '+c.detail+(c.alert?' '+c.alert+'.':'')+
   (c.mode==='tranche'?' В графе остатка показан только выданный долг.':''));
  const body=$('#payments tbody');body.replaceChildren();
  const labels=isParts()?['Месяц','Платеж','Остаток']:['Месяц','Платеж','Проценты','В счет долга','Остаток'];
  const head=$('#payments thead tr');head.replaceChildren();
  for(const v of labels)node('th',head,v);
  if(c.id==='standard'||c.id==='own')el('loanInfo').append(' Суммы округлены до копеек. Из-за округления платежи в графике могут отличаться на несколько копеек.');
  for(const row of Purchase.schedule(c)){
   const tr=node('tr',body,'');
   if(row[0]===c.duration+1&&['promo','tranche'].includes(mode)||(c.family||c.id==='crimea')&&row[0]===181||isParts()&&row[0]===c.months)tr.className='shift';
   for(const v of (isParts()?[row[0],row[1],row[4]]:row))node('td',tr,num(v));
  }
  el('payments').showModal();$('.table').scrollTop=0;
 };
 el('csv').onclick=()=>{
  if(!current)return;
  const header=all('#payments th').map(t=>t.textContent).join(';');
  const data=Purchase.schedule(current).map(row=>{
   const [m,...values]=isParts()?[row[0],row[1],row[4]]:row;
   return [m,...values.map(v=>v.toFixed(2).replace('.',','))].join(';');
  });
  const file=new Blob(['\uFEFF'+[header,...data].join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='График покупки.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 };
 const notice=DealNotice.bind();
 el('mortgage').inert=true;
 put('paymentTitle','Загружаю условия');
 const visibility=extended?Offers.read(3200).catch(()=>null):Promise.resolve({enabled:[]});
 if(query.get('preview')==='1'){
  try{cfg=JSON.parse(sessionStorage.getItem(Loans.previewKey));preview=Loans.valid(cfg)}catch{}
 }
 show('previewBanner',preview);
 if(!preview){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
  try{cfg=await Loans.load('rates.json',{signal:controller.signal})}catch{
   try{
    const r=await fetch('rates.json?v=2',{cache:'no-store',signal:AbortSignal.timeout(3500)});
    cfg=await r.json();if(!r.ok||!Loans.valid(cfg))throw Error();
    put('previewBanner','Показаны сохраненные ставки. Сверьте их с банком.');show('previewBanner',true);
   }catch{options.forEach(o=>o.disabled=o.value!=='own');cfg={date:'',rates:{own:[19]}}}
  }finally{clearTimeout(timer)}
 }
 const state=await visibility;configure(state,true);
 reset();el('mortgage').inert=false;
 if(!state){
  put('offerNote','Список ЖК пока недоступен. Можно сделать общий расчет.');show('offerNote',true);
  setTimeout(sync,5000);
 }
 if(!extended)return;
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
 setInterval(sync,45000);
})();
