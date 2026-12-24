'use strict';
const TrainingIntake=(()=>{
 const api='https://sdelka-2k-training.trenershelest.workers.dev/v1/';
 const get=id=>document.getElementById(id);
 const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽';
 async function request(path,data){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
  try{
   const res=await fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
    redirect:'error',credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer',body:JSON.stringify(data)});
   if(!res.ok)throw Error(String(res.status));
   return await res.json();
  }finally{clearTimeout(timer)}
 }
 function open(c,back){
   const box=get('application');
   const screen=document.createElement('section');
   screen.className='sheet';
   box.replaceChildren(screen);
   get('desk').hidden=true;box.hidden=false;
   const packet={price:Math.round(c.price),down:Math.round(c.down),bps:Math.round(c.rate*100),family:c.program==='Семейная ипотека',
    years:c.years,tea:c.place.includes('Чайные холмы'),sample:1};
   let challenge=null,busy=false;
   const alive=()=>screen.isConnected;
   screen.innerHTML=`
    <button id="reviewBack">Вернуться к расчету</button>
    <h2 tabindex="-1">Заявка на консультацию</h2>
    <div class="summary"><b id="recap"></b><p id="param"></p></div>
    <div id="prepare">
    <h3>Контакты и документы</h3>
    <p class="small">Выберите учебный пример. Настоящие контакты и фотографии здесь не нужны.</p>
    <label>Пример клиента<select id="sample"><option value="1">Клиент 1</option><option value="2">Клиент 2</option></select></label>
    <p id="contacts"></p>
    <button id="attach" class="secondary">Добавить учебные документы</button>
    <div id="docs" hidden>
      <p>Паспорт · макет 00 00 000000</p><p>СНИЛС · макет 000-000-000 00</p>
      <button id="removeDocs">Убрать макеты</button>
    </div>
    <hr><h3>Подтверждение клиента</h3>
    <label class="check"><input type="checkbox" id="agree">Проверить согласие на обработку данных в учебном режиме</label>
    <p class="small">В кабинет на сутки попадут только параметры ипотеки, отметка ЖК и номер примера. Тестовый код появится здесь. Он не подтверждает согласие реального клиента.</p>
    <button id="getCode" class="action" disabled>Получить учебный код</button>
    </div>
    <div id="confirmStage" hidden>
      <h3>Код для проверки</h3>
      <p id="mockCode" class="summary"></p>
      <label>Введите 4 цифры<input id="code" inputmode="numeric" autocomplete="off" maxlength="4"></label>
      <button class="action" id="confirmCode" disabled>Передать в демо-кабинет</button>
      <button id="again">Запросить другой код</button>
    </div>
    <p id="problem" role="alert"></p>`;
   window.scrollTo(0,0);
   screen.querySelector('h2').focus({preventScroll:true});
   const recap=c.program+' · '+money(c.monthly)+' в месяц'+(packet.family&&c.years>15?' первые 15 лет':'');
   get('recap').textContent=recap;
   get('param').textContent=c.place+'. Квартира '+money(c.price)+', взнос '+money(c.down)+', срок '+c.years+' г., ставка '+c.rate.toLocaleString('ru-RU')+'%.';
   const enable=()=>{
     get('getCode').disabled=busy||get('docs').hidden||!get('agree').checked;
     get('confirmCode').disabled=busy||!challenge||!/^\d{4}$/.test(get('code').value);
     for(const id of ['sample','attach','removeDocs','agree','again','reviewBack','code','fresh','restart'])get(id).disabled=busy;
   };
   const attach=attached=>{
     get('docs').hidden=!attached;get('attach').hidden=attached;get('agree').checked=false;enable();
   };
   const sample=()=>{
     packet.sample=Number(get('sample').value);
     get('contacts').textContent='+7 (000) 000-00-0'+packet.sample+' · demo'+packet.sample+'@example.invalid';
     attach(false);
   };
   get('sample').onchange=sample;sample();
   get('attach').onclick=()=>attach(true);
   get('removeDocs').onclick=()=>attach(false);
   get('agree').onchange=get('code').oninput=enable;
   get('reviewBack').onclick=()=>{box.replaceChildren();box.hidden=true;get('desk').hidden=false;back();get('quote').scrollIntoView()};
   const problem=msg=>{get('problem').textContent=msg};
   async function start(){
     if(busy||get('docs').hidden||!get('agree').checked)return;
     busy=true;challenge=null;enable();problem('Запрашиваю учебный код…');
     try{
       const r=await request('challenge',packet);
       if(!alive())return;
       if(!/^\d{4}$/.test(r.code)||typeof r.token!=='string')throw Error();
       challenge=r.token;get('code').value='';
       get('mockCode').textContent='Учебный код '+r.code+'. Действует 3 минуты. СМС не отправлено.';
       get('confirmStage').hidden=false;get('prepare').hidden=true;
       get('mockCode').scrollIntoView({block:'center'});problem('');
     }catch(e){if(alive()){
       get('confirmStage').hidden=true;get('prepare').hidden=false;
       problem(e.message==='429'?'Много запросов. Повторите через минуту.':'Не удалось получить код. Проверьте сеть и повторите.');
     }}finally{busy=false;if(alive())enable()}
   }
   get('getCode').onclick=get('again').onclick=start;
   get('confirmCode').onclick=async()=>{
     if(busy||!challenge||get('confirmCode').disabled)return;
     busy=true;enable();problem('Проверяю код…');
     try{
       const r=await request('confirm',{token:challenge,code:get('code').value,demo:true});
       if(!alive())return;
       if(typeof r.receipt!=='string'||!/^[A-F0-9]{8}$/.test(r.receipt))throw Error();
       screen.innerHTML=`
        <h2 tabindex="-1">Заявка в демо-кабинете</h2><div class="summary"><b id="receipt"></b><p id="resume"></p></div>
        <p>Откройте "Заявки от отдела продаж" в кабинете. Запись доступна 24 часа.</p>
        <h3>Что сказать клиенту</h3>
        <p>Если понадобятся уточнения, ипотечный специалист свяжется с вами в течение 1–2 дней.</p>
        <h3>Пример уведомлений</h3><div id="messages"><p id="letter"></p><p id="max"></p></div>
        <p class="small">Это предварительный просмотр. Почта и MAX не подключены. Документы и контакты не отправлены.</p>
        <button id="finish" class="action">Следующий клиент</button>`;
       get('receipt').textContent='№ '+r.receipt;
       get('resume').textContent=recap;
       get('letter').textContent='Почта · Заявка № '+r.receipt+'. '+recap+'. Подробности в кабинете.';
       get('max').textContent='MAX · Новая заявка № '+r.receipt+'. Проверьте кабинет.';
       get('restart').disabled=get('fresh').disabled=false;
       get('finish').onclick=()=>get('fresh').click();
       window.scrollTo(0,0);screen.querySelector('h2').focus({preventScroll:true});
     }catch(e){
       if(!alive())return;
       busy=false;
       if(e.message==='410'){challenge=null;problem('Код истек или использованы три попытки. Запросите новый код.')}
       else if(e.message==='422')problem('Код не совпал. Проверьте 4 цифры.');
       else problem('Нет подтверждения от сервера. Повторите с тем же кодом, чтобы избежать дубля.');
       enable();
     }
   };
 }
 return {open};
})();
