'use strict';
let lastConfig;
async function openRates(){
 const form=$('#rateForm');form.textContent='Загружаю ставки…';
 $('#rateInfo').textContent=demo?'Здесь можно проверить расчет с новыми ставками. Изменения будут видны только в этой вкладке в режиме просмотра.':'Изменения попадут в оба калькулятора сайта после сохранения. Укажите дату проверки и сверьте условия с банком.';
 try{
  lastConfig=await Loans.load('../rates.json');
  if(!$('#config').hidden)editRates(lastConfig);
 }catch{form.textContent='Не удалось прочитать действующие ставки. Обновите страницу.'}
}
function editRates(config){
 const form=$('#rateForm');form.replaceChildren();
 const box=document.createElement('div');box.className='rate-box';
 box.innerHTML='<h2>Семейная ипотека</h2><p>Сочи и Краснодарский край. Взнос в процентах от цены объекта, лимит в миллионах рублей. Для особых условий меняется только ставка.</p>';
 for(const [key,name] of Object.entries(Loans.labels)){
  if(key==='it')box.insertAdjacentHTML('beforeend','<h2>Другие программы</h2>');
  const item=document.createElement('div');item.className='rate-line';
  item.innerHTML='<b>'+name+'</b>';
  config.rates[key].forEach((value,i)=>{
   const label=document.createElement('label');label.textContent=['Ставка, %','Лимит, млн','Взнос, %'][i];
   const input=document.createElement('input');input.type='number';input.inputMode='decimal';input.required=true;
   input.min=i===1?'0.1':'0';input.max=i===2?'99':'100';input.step='0.01';input.value=value;input.id=key+'_'+i;input.setAttribute('aria-label',name+', '+label.textContent);
   label.append(input);item.append(label);
  });
  box.append(item);
 }
 const panel=document.createElement('div');panel.className='rate-box';
 panel.innerHTML='<h2>Проверка расчета</h2><p>Пример для кредита на 15 лет по выбранной ставке.</p><div class="grid"><label>Условие<select id="simulation"></select></label><label>Дата проверки условий<input type="date" id="asof" required></label></div><strong id="rateExample"></strong><p id="rateNotice" role="status"></p><div class="buttons"><button id="discard">Отменить правки</button><button class="dark" id="saveRates">'+(demo?'Посмотреть на сайте':'Сохранить на сайте')+'</button></div>';
 form.append(box,panel);
 const sel=$('#simulation'),msg=$('#rateNotice'),save=$('#saveRates');
 for(const [k,v] of Object.entries(Loans.labels))sel.add(new Option(v,k));
 sel.value='f2';$('#asof').value=config.date;
 $('#asof').max=today().split('.').reverse().join('-');
 function collect(){
  const rates={};
  for(const [key,arr] of Object.entries(config.rates))rates[key]=arr.map((_,i)=>$('#'+key+'_'+i).valueAsNumber);
  return {date:$('#asof').value,rates};
 }
 function display(){
  msg.textContent='';
  const c=collect();const [rate,max=6]=c.rates[sel.value],size=Math.min(max,6);
  $('#rateExample').textContent=Loans.valid(c)?size.toLocaleString('ru-RU')+' млн ₽ под '+rate.toLocaleString('ru-RU')+'% годовых. Платеж '+Math.round(Loans.plan(size*1e6,rate,180,false).monthly).toLocaleString('ru-RU')+' ₽ в месяц.':'Проверьте значения полей.';
 }
 form.oninput=display;display();
 $('#discard').onclick=()=>editRates(lastConfig);
 save.onclick=async()=>{
  for(const el of list('#rateForm input'))if(!el.reportValidity())return;
  const data=collect();if(!Loans.valid(data)){msg.textContent='Уточните ставки и лимиты.';return}
  if(demo){
   try{sessionStorage.setItem(Loans.previewKey,JSON.stringify(data));location.assign('../mortgage.html?preview=1#mortgage')}
   catch{msg.textContent='В браузере отключено временное хранение настроек.'}
   return;
  }
  if(!confirm('Применить изменения для всех посетителей сайта?'))return;
  save.disabled=true;
  try{
   const r=await fetch('../session/rates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,base:lastConfig})});
   if(!r.ok)throw Error(String(r.status));
   lastConfig=await r.json();editRates(lastConfig);$('#rateNotice').textContent='Ставки опубликованы. Обновите уже открытые страницы калькулятора.';
  }catch(e){msg.textContent=e.message==='409'?'Ставки изменились в другой вкладке. Откройте настройки заново.':'Не удалось сохранить. Проверьте вход и попробуйте снова.'}
  finally{save.disabled=false}
 };
}
