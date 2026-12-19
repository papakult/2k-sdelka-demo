'use strict';
const $=q=>document.querySelector(q),list=q=>[...document.querySelectorAll(q)],field=k=>$('#f_'+k);
const demo=$('meta[name=mode]').content==='demo';
let current,signs={},drawing,pen=false,touched=false,revision=0,file,url;
const reader=scanner();
const info=$('#result'),check=$('#verified'),pad=$('#pad'),brush=pad.getContext('2d');
const today=()=>new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric'});
const sample={
 titleProof:'Учебный договор от 10.01.2020, запись 00:00:0000000:00-00/000/2020-0 от 15.01.2020.',
 restrictions:'В учебной ситуации отсутствуют.',residents:'Таких лиц нет.',finance:'Собственные средства покупателя.',transfer:'По акту в течение пяти дней после регистрации перехода права. К этому моменту квартира свободна, зарегистрированных лиц нет.',
 filing:'Стороны подают документы вместе. Покупатель оплачивает госпошлину. При приостановке стороны совместно устраняют ее причины в срок, указанный регистратором.',
 aName:'Примерова Алиса Тестовна',bName:'Образцов Глеб Тестович',aPass:'00 00 000000',bPass:'00 00 000001',aCode:'000-000',bCode:'000-001',aBy:'Учебный отдел',bBy:'Учебный отдел',
 aBorn:'07.03.1992',bBorn:'24.08.1990',aIssued:'14.02.2020',bIssued:'14.05.2021',aAddress:'Сочи, Учебная ул., 1',bAddress:'Сочи, Учебная ул., 2',
 bTax:'000000000000, учебный пример',bBank:'Демонстрационные реквизиты',bAgent:'Представитель по тестовой доверенности',
 address:'Сочи, ул. Примерная, д. 0, кв. 0',area:'62,5',cad:'00:00:0000000:00',goal:'Квартира в новостройке Сочи',fee:'10000',credit:'6000000',
 payment:'Перевод по реквизитам в день подписания.',deadline:'В течение 10 дней с даты заключения договора, письменно.',
 period:'Декабрь 2026 г.',scope:'Передан список программ ипотеки.',base:'Т-01 от 01.12.2026',notes:'Замечаний нет.',price:'8000000',amount:'100000',words:'сто тысяч рублей',refusal:'Условия возврата определены в учебном приложении № 1.',
 state:'Без повреждений',keys:'Два комплекта ключей',meters:'Холодная вода 10 м³, электричество 30 кВт·ч',number:'ДЕМО-01'
};
function showPage(id){
 for(const s of list('main>section'))s.hidden=s.id!==id;
 for(const b of list('nav button'))b.setAttribute('aria-pressed',(b.id==='settings')===(id==='config'));
 window.scrollTo(0,0);
}
function invalidate(){
 revision++;file=null;
 if(url)URL.revokeObjectURL(url);
 url=null;$('#download').removeAttribute('href');$('#actions').hidden=true;$('#prepare').hidden=false;
 $('#preview').replaceChildren();check.checked=false;$('#prepare').disabled=true;info.textContent='';
}
function clear(){
 invalidate();signs={};current=null;drawing=null;reader.reset();$('#fields').replaceChildren();$('#marks').replaceChildren();
 $('#draw').close();erase();$('#current').textContent='';
}
function leave(){
 if(current&&!confirm('Закрыть документ и удалить все его данные из кабинета?'))return false;
 clear();return true;
}
$('#wipe').onclick=$('#home').onclick=$('#toList').onclick=()=>{if(leave())showPage('catalog')};
$('#settings').onclick=()=>{if(leave()){showPage('config');openRates()}};
$('#logout').onclick=async()=>{
 if(!leave())return;
 showPage('catalog');
 try{await fetch('../session/logout',{method:'POST'});location.reload()}
 catch{$('#warning').textContent='Сеть недоступна. Данные очищены, но сервер не подтвердил выход. Повторите выход.'}
};
if(!demo){
 let timer;
 const end=()=>{clear();location.replace('./')};
 async function session(){
  try{
   const r=await fetch('../session/status',{cache:'no-store'});
   if(!r.ok)return end();
   const remaining=Number(await r.text());
   if(!remaining)return end();
   clearTimeout(timer);timer=setTimeout(end,remaining);
   $('#mode').textContent='Вход до '+new Date(Date.now()+remaining).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  }catch{if(!timer)end()}
 }
 session();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)session()});
 $('#mode').textContent='Рабочий доступ';$('#logout').hidden=false;
 $('#warning').textContent='Снимки и текст обрабатываются на устройстве. После закрытия вкладки заполнение не сохранится. Используйте данные только при наличии законного основания.';
}
window.addEventListener('pagehide',()=>{clear();showPage('catalog')});
window.addEventListener('pageshow',e=>{if(e.persisted&&!demo)location.reload()});
for(const [i,d] of docs.entries()){
 const b=document.createElement('button');b.className='choice';
 b.innerHTML='<span class="num">0'+(i+1)+'</span><span class="goto" aria-hidden="true"></span><strong>'+d.title+'</strong><span>'+d.sub+'</span>';
 b.onclick=()=>begin(d);$('#choices').append(b);
}
function count(){
 const required=list('#fields [required]');
 $('#count').textContent=required.filter(el=>el.value.trim()).length+' из '+required.length;
 for(const group of list('#fields details')){
  const items=[...group.querySelectorAll('[required]')];
  group.querySelector('small').textContent=items.filter(el=>el.value.trim()).length+' / '+items.length;
 }
}
function begin(d){
 clear();current=d;reader.reset();showPage('editor');$('#current').textContent=d.title;
 $('#tryScan').hidden=$('#sample').hidden=!demo;
 for(const [i,[name,group]] of d.groups.entries()){
  const block=document.createElement('details');block.open=!i;
  block.innerHTML='<summary>'+name+'<small></small></summary><div class="grid"></div>';
  for(const [key,title] of Object.entries(group)){
   const wide=/titleProof|restrictions|residents|finance|transfer|filing|Name|Address|By|Tax|Bank|Agent|^(scope|goal|address|base|payment|words|deadline|refusal|state|keys|meters|notes|extra)$/.test(key);
   const item=document.createElement('label');item.textContent=title;
   if(wide)item.className='full';
   const long=/^(titleProof|restrictions|residents|finance|transfer|filing|scope|extra|payment|refusal|notes|deadline|bBank|state)$/.test(key);
   const input=document.createElement(long?'textarea':'input');
   input.id='f_'+key;input.required=!title.endsWith('*');input.autocomplete='off';input.spellcheck=false;input.maxLength=long?1100:wide?170:85;
   if(long)input.rows=3;
   if(/Born|Issued|^date$/.test(key))input.placeholder='ДД.ММ.ГГГГ';
   if(/^(price|amount|credit|area|fee)$/.test(key))input.inputMode='decimal';
   if(key==='city')input.value='Сочи';
   if(key==='date')input.value=today();
   if(key==='scope'&&d.scope)input.value=d.scope;
   input.oninput=()=>{input.classList.remove('scanned');input.setCustomValidity('');count();reader.update()};
   item.append(input);block.lastElementChild.append(item);
  }
  $('#fields').append(block);
 }
 $('#reuseDoc').replaceChildren(...docs.filter(other=>other.id!==d.id&&other.service===d.service).map(other=>new Option(other.title,other.id)));
 if(d.service&&d.id!=='report')$('#reuseDoc').value='report';
 if(d.id==='preliminary')$('#reuseDoc').value='deposit';
 if(d.id==='sale')$('#reuseDoc').value='handover';
 $('#reuse').open=false;
 count();goEdit();
}
$('#carry').onclick=()=>{
 if(!confirm('Перейти к следующему документу? Текущий PDF и снимки будут удалены из кабинета.'))return;
 const prev=current,d=values(),next=docs.find(doc=>doc.id===$('#reuseDoc').value);
 const copy=['city','area','address','cad',...Object.keys(prev.groups[0][1]),...Object.keys(prev.groups[1][1])];
 if(next.id==='report'){copy.push('fee');if(d.number){d.base=d.number+' от '+d.date;copy.push('base')}}
 if(!prev.service&&prev.id!=='receipt'&&prev.id!=='handover')copy.push('price');
 if((prev.id==='preliminary'&&next.id==='deposit')||(prev.id==='sale'&&['handover','receipt'].includes(next.id))){
  if(d.number){d.base=d.number+' от '+d.date;copy.push('base')}
 }
 if(prev.id==='preliminary'&&next.id==='sale')copy.push(...Object.keys(propertyTerms));
 if(prev.id==='handover'&&next.id==='receipt'||prev.id==='receipt'&&next.id==='handover')copy.push('base');
 begin(next);
 for(const key of copy)if(d[key]&&next.fields[key])setFromScan(key,d[key]);
 $('#status').textContent='Перенесенные сведения выделены в полях. Сверьте их с документами.';
};
$('#sample').onclick=()=>{
 for(const key of Object.keys(current.fields)){
  if(field(key).value||!sample[key])continue;
  const overrides={};
  if(current.service)overrides.bName='ИП Образцов Глеб Тестович';
  if(current.id==='preliminary'||current.id==='sale')overrides.words='восемь миллионов рублей';
  if(current.id==='preliminary'||current.id==='deposit')overrides.deadline='До 10.02.2027, по согласованию сторон в офисе банка';
  if(current.id==='receipt')overrides.notes='Расчет завершен.';
  field(key).value=overrides[key]||sample[key];
 }
 count();reader.update();
};
function setFromScan(key,value){
 const f=field(key);f.value=value;f.classList.add('scanned');f.setCustomValidity('');count();
}
const values=()=>Object.fromEntries(Object.keys(current.fields).map(k=>[k,field(k).value.trim()]));
function validate(){
 const d=values(),num=k=>Number(d[k].replace(/\s/g,'').replace(',','.'));
 for(const [key,v] of Object.entries(d)){
  const input=field(key);let err='';
  if(!v&&input.required)err='Заполните поле';
  else if(v.length>input.maxLength)err='Сократите текст до '+input.maxLength+' знаков';
  else if(/Born|Issued|^date$/.test(key)){
   const [day,month,year]=v.split('.').map(Number),dt=new Date(year,month-1,day);
   if(!/^\d\d\.\d\d\.\d{4}$/.test(v)||dt.getDate()!==day||dt.getMonth()!==month-1||year<1900)err='Проверьте дату в формате ДД.ММ.ГГГГ';
  }else if(key.endsWith('Pass')&&!/^\d{10}$/.test(v.replace(/\s/g,'')))err='В серии и номере должно быть 10 цифр';
  else if(key.endsWith('Code')&&!/^\d{3}-?\d{3}$/.test(v))err='Укажите код в формате 123-456';
  else if(key==='cad'&&!/^\d{2}:\d{2}:\d+:\d+$/.test(v))err='Проверьте кадастровый номер';
  else if(/^(price|fee|amount|area|credit)$/.test(key)&&(!/^\d{1,12}([,.]\d{1,2})?$/.test(v.replace(/\s/g,''))||num(key)<=0))err='Проверьте сумму или площадь';
  else if(key==='amount'&&d.price&&num(key)>num('price'))err='Задаток превышает цену квартиры';
  input.setCustomValidity(err);
  if(err){input.closest('details').open=true;input.focus();input.reportValidity();return false}
 }
 return true;
}
function goEdit(){
 invalidate();signs={};$('#marks').replaceChildren();$('#fill').hidden=false;$('#review').hidden=true;
 $('#progress').dataset.step='1';window.scrollTo(0,0);
}
$('#edit').onclick=()=>{if(!Object.keys(signs).length||confirm('При редактировании подписи и печать будут сняты. Продолжить?'))goEdit()};
$('#next').onclick=()=>{
 if(!validate())return;
 $('#fill').hidden=true;$('#review').hidden=false;$('#progress').dataset.step='2';window.scrollTo(0,0);
 marksUI();preview();
};
async function preview(){
 invalidate();const id=revision;
 info.textContent='Готовлю предпросмотр…';
 try{
  const sheet=await makePaper(current,values(),{...signs});if(id!==revision)return;
  $('#preview').replaceChildren(...sheet.canvases);file=sheet.file;
  info.textContent='Страниц в документе: '+sheet.canvases.length+'.';$('#prepare').disabled=!check.checked;
 }catch(e){if(id===revision)info.textContent=e.message==='chars'?'В тексте есть символы вне шрифта. Уберите необычные знаки и повторите.':'Не удалось сформировать PDF. Проверьте соединение и повторите.'}
}
check.onchange=()=>{
 $('#prepare').disabled=!check.checked||!file;
 if(!check.checked){$('#actions').hidden=true;$('#prepare').hidden=false;$('#progress').dataset.step='2'}
};
$('#prepare').onclick=()=>{
 if(!check.checked||!file)return;
 if(!url)url=URL.createObjectURL(file);
 const a=$('#download');a.href=url;a.download=file.name;
 $('#actions').hidden=false;$('#prepare').hidden=true;$('#progress').dataset.step='3';
 info.textContent='PDF готов. Перед отправкой проверьте получателя.';
};
$('#share').onclick=async()=>{
 if(!check.checked||!file)return;
 try{
  if(!navigator.canShare?.({files:[file]}))throw Error();
  await navigator.share({files:[file],title:current.title});
  info.textContent='Файл передан в меню отправки. Доставку проверьте в приложении.';
 }catch(e){info.textContent=e.name==='AbortError'?'Отправка отменена.':'Браузер не открыл меню отправки. Скачайте PDF и приложите его к сообщению.'}
};
$('#print').onclick=()=>{if(check.checked&&file)window.print()};
function marksUI(){
 $('#marks').replaceChildren();
 for(const k of (current.id==='receipt'?['b','seal']:['a','b','seal'])){
  const name=k==='seal'?'Печать ('+current.roles[1].toLowerCase()+')':'Подпись ('+current.roles[k==='a'?0:1].toLowerCase()+')';
  const box=document.createElement('div');box.className='sign';
  box.innerHTML='<b>'+name+'</b><div class="buttons"><label class="btn">Из файла<input type="file" accept="image/*" id="mark_'+k+'"></label></div>';
  const buttons=box.querySelector('.buttons');
  if(k!=='seal'){
   const button=document.createElement('button');button.textContent='Нарисовать';
   button.onclick=()=>{drawing=k;erase();$('#drawName').textContent=name;$('#draw').showModal()};buttons.prepend(button);
  }
  if(signs[k]){
   const img=new Image();img.src=signs[k];img.alt=name;box.append(img);
   const del=document.createElement('button');del.className='plain';del.textContent='Удалить';
   del.onclick=()=>{delete signs[k];marksUI();preview()};box.append(del);
  }
  box.querySelector('input').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   const version=revision;
   try{const c=await picture(f,900);if(version!==revision)return;signs[k]=c.toDataURL();marksUI();preview()}
   catch{info.textContent='Не удалось открыть изображение. Выберите JPEG или PNG до 24 МБ.'}
  };
  $('#marks').append(box);
 }
}
function erase(){touched=pen=false;brush.clearRect(0,0,pad.width,pad.height);$('#accept').disabled=true}
function point(e){const r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]}
pad.onpointerdown=e=>{
 pad.setPointerCapture(e.pointerId);pen=true;brush.lineWidth=5;brush.lineCap='round';brush.lineJoin='round';brush.strokeStyle='#174482';
 brush.beginPath();brush.moveTo(...point(e));
};
pad.onpointermove=e=>{if(pen){brush.lineTo(...point(e));brush.stroke();touched=true;$('#accept').disabled=false}};
pad.onpointerup=pad.onpointercancel=()=>{pen=false};
$('#erase').onclick=erase;$('#cancel').onclick=()=>$('#draw').close();
$('#accept').onclick=()=>{if(touched){signs[drawing]=pad.toDataURL();$('#draw').close();marksUI();preview()}};
$('#draw').onclose=erase;
