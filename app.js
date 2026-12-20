'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const burger=$('#burger'),menu=$('#menu');
function toggleMenu(show){
  menu.classList.toggle('show',show);
  burger.setAttribute('aria-expanded',show);
  burger.setAttribute('aria-label',show?'Закрыть меню':'Открыть меню');
}
burger.onclick=()=>toggleMenu(!menu.classList.contains('show'));
document.addEventListener('click',e=>{if(!burger.contains(e.target))toggleMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('show')){toggleMenu(false);burger.focus()}});
for(const dialog of all('dialog')){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  });
}
function consult(topic='',quote=''){
  $('#topic').textContent=(topic?topic+'. ':'')+'Выберите эксперта в Telegram или напишите на почту. Первая консультация бесплатная.';
  $('#copybox').hidden=!quote;
  $('#quote').textContent=quote;
  $('#copy').textContent='Скопировать расчет';
  $('#email').href='mailto:2k.sdelka@gmail.com?subject='+encodeURIComponent(topic||'Консультация по недвижимости')+(quote?'&body='+encodeURIComponent(quote):'');
  $('#consult').showModal();
}
all('[data-contact]').forEach(b=>b.onclick=()=>consult(b.dataset.contact));
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('#quote').textContent);$('#copy').textContent='Расчет скопирован'}
  catch{getSelection().selectAllChildren($('#quote'));$('#copy').textContent='Скопируйте выделенный текст'}
};
function story(){
  const v=$('#film'),scenes=all('.scene'),poster=$('.poster');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const frames=['hero','room','villa'];
  let index=0,visible=true,fallback=false,timer,watchdog,freeze=false;
  function show(i){
    if(i===index)return;
    index=i;
    scenes.forEach((s,j)=>{s.classList.toggle('active',i===j);s.setAttribute('aria-hidden',i!==j)});
    poster.src='assets/'+frames[i]+'.webp';
  }
  function allowed(){return !media.matches&&visible&&!document.hidden&&!$('dialog[open]')&&!freeze}
  function slides(){
    if(!allowed()||fallback)return;
    fallback=true;
    v.classList.remove('ready');
    v.pause();
    clearTimeout(watchdog);
    frames.forEach(f=>{const img=new Image();img.src='assets/'+f+'.webp'});
    timer=setInterval(()=>show((index+1)%3),6000);
  }
  function update(){
    clearTimeout(watchdog);
    clearInterval(timer);
    fallback=false;
    if(!allowed()){
      v.pause();
      if(media.matches){show(0);v.classList.remove('ready')}
      return;
    }
    if(v.error||navigator.connection?.saveData){slides();return}
    v.muted=true;
    if(!v.getAttribute('src'))v.src='assets/story.mp4?v=2';
    if(v.paused){
      watchdog=setTimeout(slides,5000);
      v.play().catch(e=>{if(e.name!=='AbortError')slides()});
    }
  }
  v.onplaying=()=>{
    if(!allowed()||fallback){v.pause();return}
    clearTimeout(watchdog);
    v.classList.add('ready');
  };
  v.ontimeupdate=()=>{if(!fallback&&allowed())show(Math.min(2,Math.floor(((v.currentTime+.39)%18)/6)))};
  v.onerror=slides;
  v.onwaiting=()=>{clearTimeout(watchdog);watchdog=setTimeout(slides,4500)};
  document.addEventListener('visibilitychange',update);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&visible&&!$('dialog[open]')&&!menu.classList.contains('show')&&e.target===document.body){freeze=!freeze;update()}
  });
  media.addEventListener('change',update);
  new IntersectionObserver(([entry])=>{if(visible!==entry.isIntersecting){visible=entry.isIntersecting;update()}}).observe($('.hero'));
  const dialogs=new MutationObserver(update);
  all('dialog').forEach(el=>dialogs.observe(el,{attributes:true,attributeFilter:['open']}));
  update();
}
if($('#film'))story();

async function calculator(){
  const fields=all('.field'), extras=all('.extra'),inputs=fields.map(f=>f.querySelector('input')),ranges=all('input[type=range]');
  const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const money=n=>fmt.format(Math.round(n))+' ₽';
  function read(el){
    const value=el.value.trim().replace(/[\u00A0\u202F]/g,' ');
    if(el.id==='years')return /^\d{1,2}$/.test(value)?Number(value):NaN;
    if(el.id==='rate')return /^\d{1,3}([.,]\d{1,2})?$/.test(value)?Number(value.replace(',','.')):NaN;
    if(!value&&extras.includes(el))return 0;
    const m=value.match(/^(\d{1,9}|\d{1,3}(?: \d{3}){1,2}|\d{1,3}(?:\.\d{3}){2}|\d{1,3}(?:\.\d{3}){1,2}(?=,))([,.]\d{1,2})?(?:\s*₽)?$/);
    if(!m||(m[1].includes('.')&&m[2]?.startsWith('.')))return NaN;
    return (Number(m[1].replace(/[ .]/g,''))*100+Number((m[2]?.slice(1)||'').padEnd(2,'0')))/100;
  }
  let calc,rows;
  let saved=null;
  const keep=$('#keep'),diff=$('#diff');
  const familyBox=$('#family'),kind=$('#kind'),kids=$('#children'),options=all('input[name=program]');
  const query=new URLSearchParams(location.search);
  let preview=false,db;
  if(query.get('preview')==='1'){
    try{db=JSON.parse(sessionStorage.getItem(Loans.previewKey));preview=Loans.valid(db)}catch{}
  }
  $('#previewBanner').hidden=!preview;
  if(!preview){
    try{db=await Loans.load()}catch{
      $('#terms').textContent='Не удалось загрузить программы. Укажите свою ставку.';
      options.forEach(el=>{el.disabled=el.value!=='own'});
      db={date:'',rates:{own:[12]}};
    }
  }
  let own=fmt.format(db.rates.own[0]),wasOwn=false,minDown=0;
  function resetProgram(){
    const initial=!db.date?'own':Object.hasOwn(Loans.names,query.get('program'))?query.get('program'):'family';
    options.find(el=>el.value===initial).checked=true;
    kids.value='2';kind.value='flat';wasOwn=false;own=fmt.format(db.rates.own[0]);
  }
  resetProgram();
  function program(){
    const id=options.find(el=>el.checked).value,family=id==='family',auto=id!=='own';
    const [price,down,years]=inputs.map(read),key=family?'f'+kids.value:id;
    familyBox.hidden=!family;
    const [normal,limit,min]=db.rates[key];
    let rate=normal,msg='',text=Loans.conditions[id];
    let note='';
    if(family){
      const exception=kind.value==='house'||kind.value==='special'||down>=price*.5;
      if(kind.value==='other'){
        msg='Уточните доступность программы в банке. Для расчета выберите свою ставку.';
        text='Для вторичного жилья нужны дополнительные основания и проверка населенного пункта.';
      }else if(exception){
        rate=db.rates.special[0];
        text='Расчет для особых условий в Краснодарском крае. '+(kind.value==='special'?'В семье есть ребенок с инвалидностью до 18 лет.':kind.value==='house'?'Строительство частного дома при наличии ребенка до 7 лет.':'Взнос от 50%, есть ребенок до 7 лет. Подтвердите минимальный взнос у банка.')+' Лимит показан по числу детей, уточните его в банке.';
        if(normal<rate)text+=' Сравните с обычными условиями для многодетных семей.';
      }
      if(years>15)note='Для срока свыше 15 лет показан верхний сценарий. С 16-го года берется меньшая из двух ставок, начальная плюс 4 п. п. или будущая ключевая плюс 3 п. п.';
    }
    const header=$('#terms'),enough=$('#enough');
    enough.hidden=true;
    if(auto){
      minDown=Math.max(Math.ceil(price*min/100),price-Math.round(limit*1e6));
      if(!msg&&price>=100000&&price>down&&down<minDown){
        msg='Для этой программы увеличьте взнос минимум до '+money(minDown)+' или уменьшите цену объекта.';
        enough.textContent='Взнос '+money(minDown);enough.hidden=false;
      }
      if(!msg&&((id==='rural'&&years>25)||(id==='east'&&years>20)))msg='Сократите срок до '+(id==='east'?20:25)+' лет.';
      if(wasOwn)own=inputs[3].value;
      inputs[3].value=kind.value==='other'&&family?'':fmt.format(rate);
      header.textContent=family&&kind.value==='other'?'Нужна проверка банка':fmt.format(rate)+'% годовых · до '+fmt.format(limit)+' млн ₽ · взнос от '+fmt.format(min)+'%';
    }else{
      if(!wasOwn)inputs[3].value=own;
      if(db.date)header.textContent='Индивидуальные условия';
    }
    wasOwn=!auto;
    inputs[3].readOnly=auto;ranges[3].disabled=auto;
    fields[3].classList.toggle('automatic',auto);
    $('#eligibility').textContent=text+(db.date?' Условия на '+db.date.split('-').reverse().join('.')+'.':'');
    $('#rules').hidden=!auto;
    if(auto)$('#rules').href=Loans.sources[id];
    $('#forecast').textContent=note;
    return {msg,family,name:Loans.names[id]+(family?' ('+kids.options[kids.selectedIndex].text.toLowerCase()+')':'')};
  }
  for(const el of [...options,kind,kids])el.onchange=render;
  $('#enough').onclick=()=>{inputs[1].value=fmt.format(minDown);render()};

  function compare(valid){
    keep.disabled=!valid&&!saved;
    diff.hidden=!saved;
    if(!saved)return;
    const desc=c=>c.name+' · '+fmt.format(c.rate)+'% · '+c.years+' г. · '+money(c.principal);
    diff.innerHTML='<strong>Первый вариант</strong><p>'+desc(saved)+'</p><p>'+money(saved.monthly)+' в месяц</p>';
    if(!valid)return;
    const delta=(key,value)=>key+': '+(Math.round(value)>0?'+':'')+money(value);
    const a=calc,b=saved;
    diff.innerHTML+='<strong>Текущий вариант</strong><p>'+desc(a)+'</p><p>'+money(a.monthly)+' в месяц</p><hr><p>'+delta('В месяц',a.monthly-b.monthly)+'</p><p>'+delta('На старте',a.initial-b.initial)+'</p><p>'+delta('По процентам',a.total-a.principal-b.total+b.principal)+'</p>';
  }
  keep.onclick=()=>{
    saved=saved?null:{...calc};
    keep.innerHTML=saved?'Завершить сравнение':'<svg><use href="#plus"/></svg>Сравнить два варианта';
    render();
    if(saved)diff.insertAdjacentHTML('afterbegin','<p class="hint">Измените ставку, срок или сумму выше, чтобы увидеть разницу.</p>');
  };

  function render(){
    const pr=program();
    const [price,down,years,rate]=inputs.map(read),extra=extras.reduce((s,e)=>s+read(e),0);
    const principal=(Math.round(price*100)-Math.round(down*100))/100,n=years*12,r=rate/1200;
    ranges[0].max=Math.max(50000000,price||0);
    ranges[1].max=Math.max(price||0,1);
    ranges[3].max=Math.max(rate||0,40);
    ranges.forEach((el,i)=>{
      el.value=read(inputs[i])||0;
      el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
    });
    $('#pct').textContent=price>0&&down<=price?fmt.format(100*down/price)+'%':'–';
    $('#unit').textContent=years===1||years===21||years===31?'год':years%10>=2&&years%10<=4&&Math.floor(years/10)!==1?'года':'лет';
    const msg=pr.msg|| (inputs.some(el=>!el.value.trim())?'Заполните все поля расчета.':
      [...inputs,...extras].some(el=>!Number.isFinite(read(el)))?'Проверьте числа. Пример цены 8 000 000,55. Срок укажите в целых годах.':
      price<100000||price>999999999?'Укажите стоимость от 100 000 до 999 999 999 ₽.':
      down>=price?'Первоначальный взнос должен быть меньше стоимости жилья.':
      years<1||years>40?'Укажите срок от 1 до 40 лет.':rate>100?'Укажите ставку от 0 до 100%.':'');
    $('#error').textContent=msg;
    $('#discuss').disabled=$('#schedule').disabled=!!msg;
    const {monthly,total,rows:paymentRows,second}=msg?{}:Loans.plan(principal,rate,n,pr.family);
    const initial=down+extra;
    calc={price,down,years,rate,principal,monthly,initial,n,r,total,second,name:pr.name};
    rows=paymentRows;
    $('#second').hidden=!second;
    $('#second').textContent=second?'С 16-го года до '+money(second)+' в месяц при '+fmt.format(rate+4)+'%':'';
    $('#estimate>span').textContent=second?'В месяц первые 15 лет':'Ежемесячный платеж';
    if(msg)$('#forecast').textContent='';
    $('.floating-pay strong').textContent=msg?'Проверьте поля':money(monthly);
    $('.floating-pay').href=msg?'#error':'#estimate';
    compare(!msg);
    Object.entries({monthly,principal,interest:total-principal,total,initial}).forEach(([id,value])=>{
      $('#'+id).textContent=msg?'–':(['principal','initial'].includes(id)?fmt.format(value)+' ₽':money(value));
    });
  }
  [...inputs,...extras].forEach(el=>{
    // Validate the entire paste before formatting it. Native maxlength truncates
    // prices with kopecks, or even the first two digits of an invalid term.
    el.removeAttribute('maxlength');
    if(el.id!=='years')el.inputMode='decimal';
    el.oninput=render;
    el.onblur=()=>{
      const v=read(el);
      if(Number.isFinite(v))el.value=fmt.format(v);
      render();
    };
    el.onfocus=()=>{
      const v=read(el);
      if(Number.isFinite(v)&&!el.readOnly)el.value=String(v).replace('.',',');
      el.select();
    };
  });
  ranges.forEach((el,i)=>el.oninput=()=>{inputs[i].value=fmt.format(+el.value);render()});
  $('#reset').onclick=()=>{if(saved)keep.click();[...inputs,...extras].forEach(e=>e.value=e.defaultValue);$('.costs').open=false;resetProgram();render()};
  $('#discuss').onclick=()=>{
    const c=calc;
    consult('Расчет ипотеки',c.name+'. Стоимость жилья '+money(c.price)+', взнос '+money(c.down)+', срок '+c.years+' '+$('#unit').textContent+', ставка '+fmt.format(c.rate)+'%. Платеж '+money(c.monthly)+' в месяц.'+(c.second?' С 16-го года до '+money(c.second)+' в месяц.':'')+' С учетом взноса и расходов на старте нужно '+money(c.initial)+'.');
  };
  $('#schedule').onclick=()=>{
    const {principal,n,r,monthly,rate}=calc;
    $('tbody').innerHTML=rows.map(row=>'<tr>'+row.map(x=>'<td>'+fmt.format(x)+'</td>').join('')+'</tr>').join('');
    $('#loanInfo').textContent=money(principal)+' · '+fmt.format(rate)+'% годовых · '+n+' мес.'+(calc.second?' · с 16-го года до '+fmt.format(rate+4)+'%':'');
    $('#payments').showModal();$('.table').scrollTop=0;
  };
  $('#csv').onclick=()=>{
    const data=rows.map(([i,...r])=>[i,...r.map(v=>v.toFixed(2).replace('.',','))].join(';')).join('\r\n');
    const blob=new Blob(['\uFEFFМесяц;Платеж;Проценты;В счет долга;Остаток\r\n'+data],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='График ипотеки.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  render();
}
if($('#mortgage'))calculator();
all('.options button').forEach(button=>button.onclick=()=>{
  all('.options button').forEach(b=>b.setAttribute('aria-pressed',b===button));
  all('.match article').forEach(art=>art.hidden=art.id!=='choice'+button.dataset.idx);
});
if($('.checks')){
  const checks=all('.checks input'), key='2k:check:'+location.pathname;
  function refresh(){
    const n=checks.filter(c=>c.checked).length;
    $('.progress i').style.width=100*n/checks.length+'%';
    $('#done').textContent=n+' из '+checks.length+(n===checks.length?' готово':'');
    try{localStorage.setItem(key,JSON.stringify(checks.map(c=>c.checked)))}catch{}
  }
  checks.forEach((c,i)=>{
    try{c.checked=!!JSON.parse(localStorage.getItem(key))?.[i]}catch{}
    c.onchange=refresh;
  });
  refresh();
}
function revealQuestion(){
  const target=document.getElementById(location.hash.slice(1));
  if(target?.tagName==='DETAILS')target.open=true;
}
window.addEventListener('hashchange',revealQuestion);
revealQuestion();
