'use strict';
const TrainingIntake=(()=>{
 const api='https://sdelka-2k-training.trenershelest.workers.dev/v1/';
 const get=id=>document.getElementById(id);
 const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽';
 const titles=['Паспорт','СНИЛС'];
 const empty=()=>({phone:'0000001',mail:'demo1',images:['','']});
 let draft=empty();
 function clear(){draft=empty()}
 window.addEventListener('pagehide',clear);
 async function request(path,data){
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),path==='confirm'?35000:12000);
   try{
     const res=await fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
      redirect:'error',credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer',body:JSON.stringify(data)});
     if(!res.ok)throw Error(String(res.status));
     return await res.json();
   }finally{clearTimeout(timer)}
 }
 function example(i){
   const canvas=document.createElement('canvas');
   canvas.width=960;canvas.height=580;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle=i?'#e1f1e8':'#f8ead9';ctx.fillRect(0,0,960,580);
   ctx.fillStyle='#132a3c';ctx.font='bold 34px sans-serif';ctx.fillText('2К Сделка   /   Учебный пример',60,90);
   ctx.font='bold 76px sans-serif';ctx.fillText(titles[i],60,235);
   ctx.font='52px monospace';ctx.fillText(i?'000-000-000 00':'00 00 000000',60,340);
   ctx.font='bold 34px sans-serif';ctx.fillText('МАКЕТ   /   НЕДЕЙСТВИТЕЛЕН',60,510);
   return canvas.toDataURL('image/jpeg',.88);
 }
 async function compress(file){
   if(file.size>24*1024*1024)throw Error('Фото больше 24 МБ. Выберите снимок поменьше.');
   if(!file.size||!/^image\/(jpeg|png|webp|heic|heif|jpg)$/i.test(file.type||''))
     throw Error('Выберите фото в формате JPG, PNG или WebP. Подойдут и HEIC, если телефон их открывает.');
   const url=URL.createObjectURL(file),img=new Image(),canvas=document.createElement('canvas');
   try{
     img.src=url;
     try{await img.decode()}catch{throw Error('Фото не открылось. Попробуйте JPG или сделайте другой снимок.')}
     const longest=Math.max(img.naturalWidth,img.naturalHeight);
     if(longest<320)throw Error('Снимок слишком мелкий. Сфотографируйте документ крупнее.');
     const ctx=canvas.getContext('2d');
     for(const edge of [1800,1440,1120,900]){
       const scale=Math.min(1,edge/longest);
       canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
       ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
       ctx.drawImage(img,0,0,canvas.width,canvas.height);
       for(const quality of [.84,.69]){
         const data=canvas.toDataURL('image/jpeg',quality);
         if(data.startsWith('data:image/jpeg;base64,')&&data.length<=460000)return data;
       }
     }
     throw Error('Не удалось уменьшить фото. Снимите документ на однотонном фоне.');
   }finally{URL.revokeObjectURL(url);img.removeAttribute('src');canvas.width=canvas.height=1}
 }
 async function seal(token,packet){
   const key=await IntakeJose.importJWK(IntakePublic,'RSA-OAEP-256');
   const data=new TextEncoder().encode(JSON.stringify({version:1,token,packet,...draft}));
   return new IntakeJose.CompactEncrypt(data).setProtectedHeader({alg:'RSA-OAEP-256',enc:'A256GCM'}).encrypt(key);
 }
 function open(c,back){
   const box=get('application'),screen=document.createElement('section');
   screen.className='sheet requestSheet';box.replaceChildren(screen);
   get('desk').hidden=true;box.hidden=false;
   const packet={price:Math.round(c.price),down:Math.round(c.down),bps:Math.round(c.rate*100),family:c.program==='Семейная ипотека',
    years:c.years,tea:c.place.includes('Чайные холмы'),sample:1};
   let challenge=null,envelope=null,busy=false;
   const alive=()=>screen.isConnected;
   screen.innerHTML=`
    <button id="reviewBack">Изменить расчет</button>
    <h2 tabindex="-1">Заявка для Евгении</h2>
    <div class="summary"><b id="recap"></b><p id="param"></p></div>
    <div id="prepare">
    <h3>Учебные контакты</h3>
    <div class="demoFields">
     <label>Телефон<span class="fixedPart"><span>+7 000</span><input id="phone" aria-label="Последние 7 цифр учебного номера" inputmode="numeric" autocomplete="off" maxlength="7"></span></label>
     <label>Почта<span class="fixedPart"><input id="email" aria-label="Имя учебного почтового ящика" autocomplete="off" autocapitalize="off" maxlength="24" spellcheck="false"><span>@example.invalid</span></span></label>
    </div>
    <p class="small" id="contactHint">Код номера и домен учебные. Звонков и писем не будет.</p>
    <h3>Документы <span id="docCount" role="status"></span></h3>
    <p class="demoOnly">Только учебные фото. Не загружайте настоящие документы.</p>
    <button id="attach" class="secondary">Заполнить примерами</button>
    <div id="slots"></div>
    <button id="removeDocs" hidden>Убрать все фото</button>
    <label class="check" id="demoConsent"><input type="checkbox" id="agree">Проверил макеты и учебные контакты. Можно передать их в демо-кабинет.</label>
    <p class="small">Заявка доступна 24 часа. Учебный код появится на экране. Он не подтверждает согласие реального клиента.</p>
    <button id="getCode" class="action" disabled>Получить учебный код</button>
    <p id="pending" class="small" aria-live="polite"></p>
    </div>
    <div id="confirmStage" hidden>
      <h3>Подтвердите отправку</h3>
      <p id="mockCode" class="summary"></p>
      <button id="useCode" class="secondary">Вставить учебный код</button>
      <label>Введите 4 цифры<input id="code" inputmode="numeric" autocomplete="off" maxlength="4"></label>
      <button class="action" id="confirmCode" disabled>Отправить Евгении в кабинет</button>
      <button id="again">Запросить другой код</button>
      <button id="revise">Проверить вложения</button>
    </div>
    <p id="problem" role="alert"></p>
    <dialog id="photoView"><button id="closePhoto">Закрыть фото</button><img alt="Просмотр учебного снимка"></dialog>`;
   window.scrollTo(0,0);screen.querySelector('h2').focus({preventScroll:true});
   const recap=c.program+' · '+money(c.monthly)+' в месяц'+(packet.family&&c.years>15?' первые 15 лет':'');
   get('recap').textContent=recap;
   get('param').textContent=c.place+'. Квартира '+money(c.price)+', взнос '+money(c.down)+', срок '+c.years+' г., ставка '+c.rate.toLocaleString('ru-RU')+'%.';
   const problem=msg=>get('problem').textContent=msg;
   const validPhone=()=>/^\d{7}$/.test(draft.phone);
   const validMail=()=>/^[a-z0-9][a-z0-9_-]{0,23}$/i.test(draft.mail);
   function enable(){
     const count=draft.images.filter(Boolean).length;
     const missing=!validPhone()?'Введите 7 цифр номера.':!validMail()?'Для почты используйте латинские буквы и цифры.':count<2?'Добавьте '+(draft.images[0]?'СНИЛС':draft.images[1]?'паспорт':'оба снимка')+'.':!get('agree').checked?'Подтвердите проверку учебных данных.':'';
     get('docCount').textContent=count+' из 2';
     get('pending').textContent=missing;
     get('getCode').disabled=busy||!!missing;
     get('confirmCode').disabled=busy||!challenge||!envelope||!/^\d{4}$/.test(get('code').value);
     for(const id of ['phone','email','attach','removeDocs','agree','again','reviewBack','code','fresh','restart','revise','useCode'])get(id).disabled=busy;
     for(const button of screen.querySelectorAll('#slots button,#slots input'))button.disabled=busy;
     get('attach').hidden=count===2;get('removeDocs').hidden=!count;
     get('attach').textContent=count?'Дополнить комплект примером':'Заполнить примерами';
   }
   function invalidate(){
     challenge=envelope=null;get('agree').checked=false;get('code').value='';problem('');enable();
   }
   for(const [id,key] of [['phone','phone'],['email','mail']]){
     const field=get(id);field.value=draft[key];
     field.oninput=()=>{draft[key]=field.value.trim();invalidate()};
   }
   get('closePhoto').onclick=()=>get('photoView').close();
   get('photoView').onclose=()=>get('photoView').querySelector('img').removeAttribute('src');
   const slots=titles.map((title,i)=>{
     const el=document.createElement('div');el.className='docSlot';
     el.innerHTML=`<div class="slotHead"><strong></strong><button class="remove">Убрать</button></div>
       <button class="thumbnail" hidden><img alt=""><span>Проверить фото</span></button>
       <div class="fileActions"><button class="shoot">Снять фото</button><button class="choose">Выбрать файл</button></div>
       <input type="file" capture="environment" accept="image/*" hidden>
       <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden>
       <p class="uploadNote" role="status"></p>`;
     get('slots').append(el);
     const find=s=>el.querySelector(s),note=find('.uploadNote');
     find('strong').textContent=i?'СНИЛС':'Паспорт, разворот с фото';
     find('.remove').setAttribute('aria-label','Убрать фото: '+title);
     find('.remove').onclick=()=>{draft.images[i]='';draw();invalidate()};
     find('.thumbnail').onclick=()=>{
       const dialog=get('photoView');dialog.querySelector('img').src=draft.images[i];dialog.showModal();
     };
     const inputs=el.querySelectorAll('input');
     ['.shoot','.choose'].forEach((selector,k)=>{
       const button=find(selector),input=inputs[k];
       button.setAttribute('aria-label',title+'. '+button.textContent);
       button.onclick=()=>input.click();
       input.onchange=async()=>{
         const file=input.files[0];input.value='';if(!file||busy)return;
         busy=true;invalidate();note.textContent='Готовлю снимок…';
         try{
           const image=await compress(file);
           if(!alive())return;
           if(image===draft.images[1-i])throw Error('Этот снимок уже добавлен. Выберите другой.');
           draft.images[i]=image;draw();
         }catch(e){if(alive())note.textContent=e.message+(draft.images[i]?' Прежнее фото сохранено.':'')}
         finally{busy=false;if(alive())enable()}
       };
     });
     return el;
   });
   function draw(){
     slots.forEach((el,i)=>{
       const data=draft.images[i];
       el.querySelector('.thumbnail').hidden=el.querySelector('.remove').hidden=!data;
       const img=el.querySelector('img');
       if(data)img.src=data;else img.removeAttribute('src');
       el.querySelector('.uploadNote').textContent='';
     });
     enable();
   }
   draw();
   get('attach').onclick=()=>{draft.images=draft.images.map((image,i)=>image||example(i));draw();invalidate()};
   get('removeDocs').onclick=()=>{draft.images=['',''];draw();invalidate()};
   get('agree').onchange=get('code').oninput=enable;
   get('reviewBack').onclick=()=>{box.replaceChildren();box.hidden=true;get('desk').hidden=false;back();get('quote').scrollIntoView()};
   get('revise').onclick=()=>{get('prepare').hidden=false;get('confirmStage').hidden=true;invalidate();get('slots').scrollIntoView()};
   async function start(){
     if(busy||get('getCode').disabled)return;
     busy=true;challenge=envelope=null;enable();problem('Готовлю учебную заявку…');
     try{
       const r=await request('challenge',packet);
       if(!alive())return;
       if(!/^\d{4}$/.test(r.code)||typeof r.token!=='string')throw Error();
       envelope=await seal(r.token,packet);
       if(!alive())return;
       challenge=r.token;get('code').value='';
       get('useCode').onclick=()=>{get('code').value=r.code;enable();get('confirmCode').focus()};
       get('mockCode').textContent='Учебный код '+r.code+'. Действует 3 минуты. СМС не отправлено.';
       get('confirmStage').hidden=false;get('prepare').hidden=true;
       get('mockCode').scrollIntoView({block:'center'});problem('');
     }catch(e){if(alive()){
       get('confirmStage').hidden=true;get('prepare').hidden=false;
       problem(e.message==='429'?'Много запросов. Повторите через минуту.':'Не удалось подготовить заявку. Проверьте сеть и обновите браузер.');
     }}finally{busy=false;if(alive())enable()}
   }
   get('getCode').onclick=get('again').onclick=start;
   get('confirmCode').onclick=async()=>{
     if(busy||!challenge||get('confirmCode').disabled)return;
     busy=true;enable();problem('Отправляю расчет и два снимка…');
     try{
       const r=await request('confirm',{token:challenge,code:get('code').value,demo:true,envelope});
       if(!alive())return;
       if(!r.attached||typeof r.receipt!=='string'||!/^[A-F0-9]{8}$/.test(r.receipt))throw Error();
       clear();challenge=envelope=null;
       screen.innerHTML=`
         <h2 tabindex="-1">Заявка в кабинете Евгении</h2><div class="summary"><b id="receipt"></b><p id="resume"></p></div>
         <p>Переданы расчет, учебные контакты и два снимка. Заявка доступна 24 часа в разделе "Заявки от отдела продаж".</p>
         <h3>Что сказать клиенту</h3>
         <p>Если понадобятся уточнения, ипотечный специалист свяжется с вами в течение 1–2 дней.</p>
         <button id="finish" class="action">Следующий клиент</button>
         <details><summary>Пример уведомлений</summary><div id="messages"><p id="letter"></p><p id="max"></p></div>
         <p class="small">Почта, СМС и MAX не подключены.</p></details>`;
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
       else if(e.message==='429')problem('Учебная очередь заполнена. Повторите позже.');
       else problem('Нет подтверждения от сервера. Повторите с тем же кодом, чтобы избежать дубля.');
       enable();
     }
   };
 }
 return {open,clear};
})();
