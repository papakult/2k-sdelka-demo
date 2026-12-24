'use strict';
const TrainingIntake=(()=>{
 const pilot=location.hostname!=='papakult.github.io'&&document.querySelector('meta[name=intake]')?.content==='pilot';
 const api=pilot?'/intake/':'https://sdelka-2k-training.trenershelest.workers.dev/v1/';
 const get=id=>document.getElementById(id);
 const money=n=>Math.round(n).toLocaleString('ru-RU')+' ₽';
 const titles=['Паспорт','СНИЛС'];
 const empty=()=>({phone:pilot?'':'0000001',mail:'demo1',images:['','']});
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
 const statusText={accepted:'Сервис принял сообщение',queued:'В очереди',sending:'Отправляется',off:'Канал отключен',unconfirmed:'Нет подтверждения от сервиса',demo:'Учебный пример, не отправлено'};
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
   let challenge=null,envelope=null,busy=false,config=pilot?null:{version:'training-v2'};
   let deadline=0,ticker;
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
    <section class="consentStep">
    <h3>Согласие клиента</h3>
    <p class="small">Передайте телефон клиенту, чтобы он сам проверил заявку и ввел код.</p>
    <details id="consentTerms"><summary>Прочитать текст согласия</summary><p id="consentCopy"></p></details>
    <label class="check" id="demoConsent"><input type="checkbox" id="agree"><span id="consentLabel">Я проверил учебную заявку и согласен передать ее в демо-кабинет.</span></label>
    <p class="small" id="modeHint">Это тренировка. СМС не отправляется. Учебный код не подтверждает согласие реального клиента.</p>
    </section>
    <button id="getCode" class="action" disabled>Получить учебный код</button>
    <p id="pending" class="small" aria-live="polite"></p>
    </div>
    <div id="confirmStage" hidden>
      <h3>Подтвердите согласие</h3>
      <p id="mockCode" class="summary"></p>
      <button id="useCode" class="secondary">Вставить учебный код</button>
      <label>Введите 6 цифр<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" enterkeyhint="done"></label>
      <p id="remaining" class="small"></p>
      <button class="action" id="confirmCode" disabled>Подтвердить и отправить</button>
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
   get('consentCopy').textContent='Учебный пример. Я передаю в кабинет ипотечного специалиста расчет, вымышленные контакты и два макета для проверки заявки. В кабинете они доступны 24 часа. Настоящие документы использовать нельзя.';
   if(pilot){
     get('phone').previousElementSibling.textContent='+7';
     get('phone').maxLength=10;get('phone').setAttribute('aria-label','Номер для СМС, 10 цифр');
     get('contactHint').textContent='Проверка СМС на согласованном номере. Почта и снимки учебные.';
     get('consentLabel').textContent='Я прочитал текст согласия и согласен на обработку данных на указанных условиях.';
     get('modeHint').textContent='Код поступит в СМС. Введите его самостоятельно. Никому не сообщайте код.';
     get('getCode').textContent='Получить СМС';get('useCode').hidden=true;
     get('consentCopy').textContent='Загружаю текст согласия…';
     fetch('/intake/config',{cache:'no-store',redirect:'error',credentials:'omit'}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{
       if(!alive()||typeof data.consent!=='string'||!data.consent||!/^[a-f0-9]{64}$/.test(data.version))throw Error();
       config=data;get('consentCopy').textContent=data.consent;get('consentTerms').open=true;enable();
     }).catch(()=>{if(alive())get('consentCopy').textContent='Текст согласия недоступен. Вернитесь к расчету и откройте заявку заново.'});
   }
   const validPhone=()=>pilot?/^9\d{9}$/.test(draft.phone):/^\d{7}$/.test(draft.phone);
   const validMail=()=>/^[a-z0-9][a-z0-9_-]{0,23}$/i.test(draft.mail);
   function enable(){
     const count=draft.images.filter(Boolean).length;
     const missing=!config?'Нужен текст согласия.':!validPhone()?(pilot?'Введите 10 цифр после +7.':'Введите 7 цифр номера.'):!validMail()?'Для почты используйте латинские буквы и цифры.':count<2?'Добавьте '+(draft.images[0]?'СНИЛС':draft.images[1]?'паспорт':'оба снимка')+'.':!get('agree').checked?'Подтвердите согласие клиента.':'';
     get('docCount').textContent=count+' из 2';
     get('pending').textContent=missing;
     get('getCode').disabled=busy||!!missing;
     get('confirmCode').disabled=busy||!challenge||Date.now()>=deadline||!envelope||!/^\d{6}$/.test(get('code').value);
     for(const id of ['phone','email','attach','removeDocs','agree','again','reviewBack','code','fresh','restart','revise','useCode'])get(id).disabled=busy;
     get('agree').disabled=busy||!config;
     for(const button of screen.querySelectorAll('#slots button,#slots input'))button.disabled=busy;
     if(challenge&&Date.now()>=deadline)get('code').disabled=get('useCode').disabled=true;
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
   get('photoView').onclose=event=>event.target.querySelector('img')?.removeAttribute('src');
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
   get('agree').onchange=enable;
   get('code').oninput=()=>{get('code').value=get('code').value.replace(/\D/g,'');enable()};
   function tick(){
     if(!alive())return;
     if(!get('confirmStage')||get('confirmStage').hidden||!challenge)return;
     const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
     get('remaining').textContent=seconds?'Осталось '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'. Три попытки на один код.':'Срок кода истек. Запросите новый.';
     if(!seconds){get('confirmCode').disabled=true;get('useCode').disabled=true;get('code').disabled=true;return}
     ticker=setTimeout(tick,1000);
   }
   get('reviewBack').onclick=()=>{box.replaceChildren();box.hidden=true;get('desk').hidden=false;back();get('quote').scrollIntoView()};
   get('revise').onclick=()=>{get('prepare').hidden=false;get('confirmStage').hidden=true;invalidate();get('slots').scrollIntoView()};
   async function start(){
     if(busy||get('getCode').disabled)return;
     busy=true;challenge=envelope=null;enable();problem('Готовлю заявку…');
     try{
       let r;
       if(pilot){
         const ref=crypto.randomUUID();
         envelope=await seal(ref,packet);
         const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(envelope));
         const stamp=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
         if(!alive())return;
         r=await request('challenge',{deal:packet,phone:'+7'+draft.phone,agreed:true,version:config.version,ref,stamp});
         if(!alive())return;
         if(!/^[a-f0-9]{48}$/.test(r.token)||r.code!==undefined)throw Error();
         get('mockCode').textContent='СМС для номера +7 ••• ••• '+draft.phone.slice(-4)+' принято сервисом. Введите код из сообщения.';
       }else{
         r=await request('challenge',{...packet,agreed:true,consent:config.version});
         if(!alive())return;
         if(!/^\d{6}$/.test(r.code)||typeof r.token!=='string')throw Error();
         envelope=await seal(r.token,packet);
         if(!alive())return;
         get('useCode').onclick=()=>{get('code').value=r.code;enable();get('confirmCode').focus()};
         get('mockCode').textContent='Учебный код '+r.code+'. СМС не отправлено.';
       }
       challenge=r.token;clearTimeout(ticker);deadline=r.expires||Date.now()+180000;get('code').value='';
       get('confirmStage').hidden=false;get('prepare').hidden=true;tick();
       get('mockCode').scrollIntoView({block:'center'});problem('');
     }catch(e){if(alive()){
       get('confirmStage').hidden=true;get('prepare').hidden=false;
       problem(e.message==='429'?'Слишком много запросов. Подождите перед повторной попыткой.':e.message==='422'?'Проверьте номер и обновите текст согласия.':'Не удалось получить код. Проверьте сеть или повторите позже.');
     }}finally{busy=false;if(alive())enable()}
   }
   get('getCode').onclick=get('again').onclick=start;
   get('confirmCode').onclick=async()=>{
     if(busy||!challenge||get('confirmCode').disabled||Date.now()>=deadline)return;
     busy=true;enable();problem('Отправляю расчет и два снимка…');
     try{
       const r=await request('confirm',{token:challenge,code:get('code').value,...(pilot?{}:{demo:true}),envelope});
       if(!alive())return;
       if(!r.attached||typeof r.receipt!=='string'||!/^[A-F0-9]{8}$/.test(r.receipt))throw Error();
       clear();challenge=envelope=null;
       screen.innerHTML=`
         <h2 tabindex="-1">Заявка в кабинете Евгении</h2><div class="summary"><b id="receipt"></b><p id="resume"></p></div>
         <p>Переданы расчет, учебные контакты и два снимка. Заявка доступна 24 часа в разделе "Заявки от отдела продаж".</p>
         <h3>Что сказать клиенту</h3>
         <p>Если понадобятся уточнения, ипотечный специалист свяжется с вами в течение 1–2 дней.</p>
         <button id="finish" class="action">Следующий клиент</button>
         <div id="dispatch"><h3>Статус заявки</h3>
         <p>Согласие <b id="verified"></b></p><p>Почта <b id="mailState"></b></p><p>MAX <b id="maxState"></b></p></div>
         <details><summary>Текст уведомлений</summary><div id="messages"><p id="letter"></p><p id="max"></p></div>
         <p class="small">Вложения и контакты остаются в кабинете.</p></details>`;
       get('receipt').textContent='№ '+r.receipt;
       get('resume').textContent=recap;
       get('verified').textContent=(pilot?'Код из СМС':'Учебный код')+' · '+new Date(r.confirmed).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'})+' мск';
       get('mailState').textContent=statusText[r.email]||'Уточните в кабинете';
       get('maxState').textContent=statusText[r.max]||'Уточните в кабинете';
       get('letter').textContent='Почта · Заявка № '+r.receipt+'. '+recap+'. '+c.place+'. Цена '+money(packet.price)+', взнос '+money(packet.down)+', срок '+packet.years+' г., ставка '+c.rate.toLocaleString('ru-RU')+'%. Подробности в кабинете.';
       get('max').textContent='MAX · Новая заявка № '+r.receipt+'. Откройте кабинет ипотечного специалиста.';
       get('restart').disabled=get('fresh').disabled=false;
       get('finish').onclick=()=>get('fresh').click();
       window.scrollTo(0,0);screen.querySelector('h2').focus({preventScroll:true});
     }catch(e){
       if(!alive())return;
       busy=false;
       if(e.message==='410'){challenge=null;get('remaining').textContent='';problem('Код истек или использованы три попытки. Запросите новый код.')}
       else if(e.message==='422')problem('Код не совпал. Проверьте 6 цифр.');
       else if(e.message==='409'){challenge=null;problem('Заявка изменилась. Запросите новый код.')}
       else if(e.message==='429')problem('Учебная очередь заполнена. Повторите позже.');
       else problem('Нет подтверждения от сервера. Повторите с тем же кодом, чтобы избежать дубля.');
       enable();
     }
   };
 }
 return {open,clear,pilot};
})();
