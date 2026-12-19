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
  const v=$('#film'),toggle=$('#play'),scenes=all('.scene'),poster=$('.poster');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let index=0,auto=!media.matches&&!navigator.connection?.saveData,visible=true,frame=0,failed=false;
  function show(i){
    if(i===index)return;
    index=i;
    scenes.forEach((s,j)=>{s.classList.toggle('active',i===j);s.setAttribute('aria-hidden',i!==j)});
    $('#num').textContent='0'+(i+1);
    poster.src='assets/'+['hero','room','villa'][i]+'.webp';
  }
  function sync(){
    const t=v.currentTime;
    show(Math.min(2,Math.floor(t/8)));
    $('.track i').style.transform='scaleX('+Math.min(1,Math.max(.015,(t%8)/8))+')';
  }
  function tick(){sync();if(!v.paused)frame=requestAnimationFrame(tick)}
  function playing(on){
    toggle.classList.toggle('playing',on);
    toggle.setAttribute('aria-label',on?'Приостановить видео':'Воспроизвести видео');
  }
  function update(){
    if(!auto||!visible||document.hidden||$('dialog[open]')){v.pause();return}
    if(!v.getAttribute('src')){v.muted=true;v.src='assets/story.mp4';if(index)v.currentTime=index*8+.55}
    v.play().catch(e=>{if(e.name!=='AbortError'){auto=false;playing(false)}});
  }
  v.onplaying=()=>{v.classList.add('ready');playing(true);cancelAnimationFrame(frame);tick()};
  v.onpause=()=>{cancelAnimationFrame(frame);playing(false)};
  v.onseeked=sync;
  v.onerror=()=>{failed=true;v.classList.remove('ready');toggle.hidden=true;toggle.style.display='none';auto=false};
  toggle.onclick=()=>{auto=v.paused;update()};
  function jump(delta){
    const i=(index+delta+3)%3;
    show(i);
    if(v.getAttribute('src')&&!failed)v.currentTime=8*i+.55;
  }
  $('#prev').onclick=()=>jump(-1);$('#next').onclick=()=>jump(1);
  let start;
  $('.story').addEventListener('touchstart',e=>start=e.touches[0],{passive:true});
  $('.story').addEventListener('touchend',e=>{if(!start)return;const t=e.changedTouches[0],dx=t.clientX-start.clientX;if(Math.abs(dx)>60&&Math.abs(t.clientY-start.clientY)<40)jump(dx<0?1:-1)},{passive:true});
  document.addEventListener('visibilitychange',update);
  media.addEventListener('change',()=>{auto=!media.matches;update()});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe($('.hero'));
  const dialogs=new MutationObserver(update);
  all('dialog').forEach(el=>dialogs.observe(el,{attributes:true,attributeFilter:['open']}));
}
if($('#film'))story();

function calculator(){
  const fields=all('.field'), extras=all('.extra'),inputs=fields.map(f=>f.querySelector('input')),ranges=all('input[type=range]');
  const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  const money=n=>fmt.format(Math.round(n))+' ₽';
  const read=el=>Number(el.value.replace(/\s/g,'').replace(',','.'));
  let calc,rows;
  let saved=null;
  const keep=$('#keep'),diff=$('#diff');
  function compare(valid){
    keep.disabled=!valid&&!saved;
    diff.hidden=!saved;
    if(!saved)return;
    const desc=c=>fmt.format(c.rate)+'% · '+c.years+' г. · '+money(c.principal);
    diff.innerHTML='<strong>Первый вариант</strong><p>'+desc(saved)+'</p><p>'+money(saved.monthly)+' в месяц</p>';
    if(!valid)return;
    const delta=(key,value)=>key+': '+(Math.round(value)>0?'+':'')+money(value);
    const a=calc,b=saved;
    diff.innerHTML+='<strong>Текущий вариант</strong><p>'+desc(a)+'</p><p>'+money(a.monthly)+' в месяц</p><hr><p>'+delta('В месяц',a.monthly-b.monthly)+'</p><p>'+delta('На старте',a.initial-b.initial)+'</p><p>'+delta('По процентам',a.monthly*a.n-a.principal-b.monthly*b.n+b.principal)+'</p>';
  }
  keep.onclick=()=>{
    saved=saved?null:{...calc};
    keep.innerHTML=saved?'Завершить сравнение':'<svg><use href="#plus"/></svg>Сравнить два варианта';
    render();
    if(saved)diff.insertAdjacentHTML('afterbegin','<p class="hint">Измените ставку, срок или сумму выше, чтобы увидеть разницу.</p>');
  };

  function render(){
    const [price,down,years,rate]=inputs.map(read),extra=extras.reduce((s,e)=>s+read(e),0);
    const principal=price-down,n=years*12,r=rate/1200;
    ranges[0].max=Math.max(50000000,price);
    ranges[1].max=Math.max(price,1);
    ranges[3].max=Math.max(rate||0,40);
    ranges.forEach((el,i)=>{
      el.value=read(inputs[i]);
      el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
    });
    $('#pct').textContent=price>0&&down<=price?fmt.format(100*down/price)+'%':'–';
    $('#unit').textContent=years===1||years===21||years===31?'год':years%10>=2&&years%10<=4&&Math.floor(years/10)!==1?'года':'лет';
    const msg=inputs.some(el=>!el.value.trim()||!Number.isFinite(read(el)))?'Заполните все поля расчета.':
      price<100000||price>999999999?'Укажите стоимость от 100 000 до 999 999 999 ₽.':
      down>=price?'Первоначальный взнос должен быть меньше стоимости жилья.':
      years<1||years>40?'Укажите срок от 1 до 40 лет.':rate>100?'Укажите ставку от 0 до 100%.':'';
    $('#error').textContent=msg;
    $('#discuss').disabled=$('#schedule').disabled=!!msg;
    const monthly=r?principal*r/-Math.expm1(-n*Math.log1p(r)):principal/n;
    const total=monthly*n,initial=down+extra;
    calc={price,down,years,rate,principal,monthly,initial,n,r};
    compare(!msg);
    Object.entries({monthly,principal,interest:total-principal,total,initial}).forEach(([id,value])=>{
      $('#'+id).textContent=msg?'–':money(value);
    });
  }
  [...inputs,...extras].forEach(el=>{
    el.oninput=()=>{
      if(el.id==='rate'){
        const [whole,...parts]=el.value.replace(/[^\d.,]/g,'').split(/[.,]/);
        el.value=whole+(parts.length?','+parts.join('').slice(0,2):'');
      }else{
        const digits=el.value.replace(/\D/g,'').slice(0,9);
        el.value=digits?fmt.format(Number(digits)):'';
      }
      render();
    };
    el.onblur=()=>{if(extras.includes(el)&&!el.value)el.value='0';if(el.id==='rate'&&el.value&&isFinite(read(el)))el.value=fmt.format(read(el));render()};
    el.onfocus=()=>el.select();
  });
  ranges.forEach((el,i)=>el.oninput=()=>{inputs[i].value=fmt.format(+el.value);render()});
  $('#reset').onclick=()=>{if(saved)keep.click();[...inputs,...extras].forEach(e=>e.value=e.defaultValue);$('.costs').open=false;render()};
  $('#discuss').onclick=()=>{
    const c=calc;
    consult('Расчет ипотеки','Стоимость жилья '+money(c.price)+', взнос '+money(c.down)+', срок '+c.years+' '+$('#unit').textContent+', ставка '+fmt.format(c.rate)+'%. Платеж '+money(c.monthly)+' в месяц. С учетом взноса и расходов на старте нужно '+money(c.initial)+'.');
  };
  $('#schedule').onclick=()=>{
    const {principal,n,r,monthly,rate}=calc;
    let balance=principal;
    rows=[];
    for(let i=1;i<=n;i++){
      const interest=r*balance,body=i===n?balance:monthly-interest;
      balance-=body;
      rows.push([i,interest+body,interest,body,balance]);
    }
    $('tbody').innerHTML=rows.map(row=>'<tr>'+row.map(x=>'<td>'+fmt.format(Math.round(x))+'</td>').join('')+'</tr>').join('');
    $('#loanInfo').textContent=money(principal)+' · '+fmt.format(rate)+'% годовых · '+n+' мес.';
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
