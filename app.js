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
