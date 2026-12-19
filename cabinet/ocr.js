'use strict';
function extract(text,keys){
 const found={}, lines=text.replace(/[|_]+/g,' ').replace(/[\t ]+/g,' ').trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const full=lines.join('\n'), p=keys.includes('aName')?'a':'b';
 function save(k,val){if(keys.includes(k)&&val&&!found[k])found[k]=val.trim()}
 function after(pattern){
  for(let i=0;i<lines.length;i++){
   const m=lines[i].match(pattern);
   if(m)return lines[i].slice(m[0].length).replace(/^[.:№,\s-]+/,'').trim()||lines[i+1]||'';
  }
  return '';
 }
 const date=/\d{2}[./-]\d{2}[./-]\d{4}/,dates=[...full.matchAll(new RegExp(date,'g'))].map(m=>m[0].replace(/[/-]/g,'.'));
 function day(k,pattern){const m=after(pattern).match(date);if(m)save(k,m[0].replace(/[/-]/g,'.'))}
 const fields=keys.includes(p+'Pass');
 if(fields){
  const surname=after(/^фамилия/i),name=after(/^имя/i),middle=after(/^отчество/i);
  let fio=after(/^(?:ф\.?\s*и\.?\s*о\.?|фамилия имя отчество|заказчик|покупатель|продавец)/i);
  if(!fio&&surname&&name)fio=[surname,name,middle].filter(Boolean).join(' ');
  if(!fio){
   const parts=lines.filter(x=>/^[А-ЯЁ-]{3,30}$/.test(x)&&!/РОССИЯ|ПАСПОРТ|ФЕДЕРАЦИЯ|ОТДЕЛ|ВЫДАН|ФАМИЛИЯ|ОТЧЕСТВО|ИМЯ|РОЖДЕНИЯ|МУЖ|ЖЕН|РОССИЙСКАЯ/.test(x));
   if(parts.length===3&&/(ВИЧ|ВНА|ИЧНА)$/i.test(parts[2]))fio=parts.join(' ');
  }
  if(/^[а-яё-]+( [а-яё-]+){1,3}$/i.test(fio))save(p+'Name',fio);
  const number=full.match(/(?:^|[^\d])(\d{2})\s?(\d{2})[ \n№:-]*(\d{6})(?!\d)/);
  if(number)save(p+'Pass',number.slice(1).join(' '));
  save(p+'Code',full.match(/\b\d{3}[-– ]\d{3}\b/)?.[0].replace(/[– ]/,'-'));
  day(p+'Born',/^(?:дата рождения|рождения|родился|родилась|пол (?:муж|жен)\.?)/i);
  day(p+'Issued',/^(?:дата выдачи|выдан)\s*(?=\d|[:.]|$)/i);
  if(dates.length===2&&found[p+'Code']){
    const sorted=dates.sort((a,b)=>a.split('.').reverse().join('').localeCompare(b.split('.').reverse().join('')));
    save(p+'Born',sorted[0]);save(p+'Issued',sorted[1]);
  }
  const by=after(/^(?:кем выдан|паспорт выдан|выдан)/i);
  if(/[а-я]{2}/i.test(by))save(p+'By',by);
  save(p+'Address',after(/^(?:адрес регистрации|место жительства|зарегистрирован[аы]? по адресу|регистрация|адрес)/i));
 }else if(keys.includes('bTax')){
  save('bTax',full.match(/ИНН\s*[:№]?\s*(\d{10,12})/i)?.[1]);
  save('bName',after(/^(?:исполнитель|наименование)/i)||lines.find(x=>/^(ИП|ООО) /i.test(x)));
  save('bAddress',after(/^(?:юридический адрес|адрес)/i)); save('bAgent',after(/^(?:подписант|руководитель)/i));
  save('bBank',after(/^(?:реквизиты для оплаты|банковские реквизиты|расчетный счет)/i));
 }
 save('cad',full.match(/\d{2}\s*:\s*\d{2}\s*:\s*\d{5,8}\s*:\s*\d+/)?.[0].replace(/\s/g,''));
 save('address',after(/^(?:адрес(?: квартиры| объекта)?|местоположение)/i));
 save('area',after(/^(?:общая )?площадь(?: квартиры)?/i).match(/\d+(?:[,.]\d+)?/)?.[0]);
 for(const [k,re] of Object.entries({fee:/^(?:стоимость услуг|вознаграждение|цена услуг)/i,credit:/^(?:сумма кредита|кредит)/i,price:/^(?:цена квартиры|цена объекта|стоимость квартиры)/i,amount:/^(?:задаток|полученная сумма|сумма задатка|сумма платежа)/i})){
  save(k,after(re).match(/^\d[\d ]*(?:[,.]\d{1,2})?/)?.[0]);
 }
 for(const [k,re] of Object.entries({payment:/^(?:порядок оплаты|оплата|способ платежа)/i,goal:/^цель/i,deadline:/^срок(?: исполнения)?/i,city:/^(?:город|место заключения)/i,number:/^номер документа/i,base:/^(?:основание|договор)/i,notes:/^замечания/i,scope:/^(?:работы|перечень услуг|предмет договора)/i,extra:/^дополнительные условия/i,period:/^период/i,words:/^сумма прописью/i,state:/^состояние квартиры/i,meters:/^показания счетчиков/i,keys:/^ключи/i,refusal:/^отказ банка/i}))save(k,after(re));
 day('date',/^дата(?: документа)?/i);
 return found;
}
async function picture(file,limit){
 const source=URL.createObjectURL(file),img=new Image();
 try{
  if(file.size>24*1024*1024||!/^image\/(jpe?g|png|webp|heic|heif|avif)$/i.test(file.type||'image/jpeg'))throw Error();
  img.src=source;await img.decode();
  const c=document.createElement('canvas'),s=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));
  c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;
 }finally{URL.revokeObjectURL(source)}
}
function scanner(){
 let scans=[],worker,job=0;
 const target=$('#target'),status=$('#status'),load=$('#load'),raw=$('#raw'),which=$('#which'),thumb=$('#thumb'),dest=$('#destination');
 const active=()=>scans[Number(which.value)];
 function update(){
  if(!active())return;
  active().text=raw.value;
  const key=active().to;
  if(current.fields[key]){
   const rawText=raw.value.trim().replace(/\s+/g,' ');
   const clean=extract(raw.value,[key])[key]||rawText;
   active().data=clean?{[key]:clean}:{};
  }else active().data=extract(raw.value,Object.keys(current.groups[+key][1]));
  const candidates=Object.keys(active().data);
  $('#matches').textContent=candidates.length?'Найдены поля ('+candidates.length+'). '+candidates.map(k=>current.fields[k]).join(', ')+'.':'Нет уверенных совпадений. Перенесите нужный текст вручную.';
  $('#apply').disabled=!candidates.some(k=>!field(k).value.trim()||key===k);
  $('#apply').textContent=current.fields[key]?'Перенести текст в поле':'Заполнить пустые поля';
 }
 function show(i){
  which.replaceChildren(...scans.map((s,i)=>new Option('Фото '+(i+1)+' / '+(current.fields[s.to]||current.groups[s.to][0]),i)));
  $('#scans').hidden=!scans.length;
  thumb.width=thumb.height=0;raw.value='';
  if(!scans.length)return;
  which.value=String(i);
  const s=active();
  thumb.width=s.img.width;thumb.height=s.img.height;thumb.getContext('2d').drawImage(s.img,0,0);
  raw.value=s.text;update();
 }
 function apply(){
  const s=active();let count=0;
  for(const [key,val] of Object.entries(s.data)){
   if(field(key).value.trim()){
    if(s.to!==key||!confirm('Заменить значение поля "' +current.fields[key]+'" текстом снимка?'))continue;
   }
   setFromScan(key,val);count++;
  }
  update();return count;
 }
 function busy(on){
  load.hidden=!on;
  for(const el of list('aside input[type=file],#rotate,#remove,#which,#target,#next,#apply,#insert,#tryScan,#sample,#raw'))el.disabled=on;
  if(!on)update();
 }
 async function process(files,rotated=false){
  if(!files.length)return;
  const id=++job,to=rotated?active().to:target.value;let count=0,failed=0;
  busy(true);
  try{
   for(let i=0;i<files.length;i++){
    status.textContent='Распознаю на устройстве. Фото '+(i+1)+' из '+files.length;
    load.value=0;
    try{
     const img=rotated?files[i]:await picture(files[i],2200);
     if(job!==id)return;
     const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
     const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.filter='grayscale(100%) contrast(135%)';ctx.drawImage(img,0,0);
     const url=name=>new URL('ocr/'+name,document.baseURI).href;
     if(!worker){
      const w=await Tesseract.createWorker('rus',1,{workerPath:url('worker.min.js'),workerBlobURL:false,corePath:url('tesseract-core-lstm.js'),langPath:url('rus.traineddata').replace('/rus.traineddata',''),gzip:false,cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')load.value=m.progress},errorHandler:()=>{}});
      if(job!==id){w.terminate();return}
      worker=w;await w.setParameters({tessedit_pageseg_mode:'6'});
     }
     const res=await worker.recognize(c);
     if(job!==id)return;
     // Series and number may run vertically along the edge of a passport spread.
     const prefix=to==='0'?'a':to==='1'?'b':'';
     if(prefix&&current.fields[prefix+'Pass']&&!field(prefix+'Pass').value&&!extract(res.data.text,[prefix+'Pass'])[prefix+'Pass']){
      const strip=document.createElement('canvas');
      strip.width=c.height;strip.height=Math.round(c.width*.20);
      const side=strip.getContext('2d');
      side.translate(0,strip.height);side.rotate(-Math.PI/2);
      side.drawImage(c,c.width-strip.height,0,strip.height,c.height,0,0,strip.height,c.height);
      const read=await worker.recognize(strip);
      const number=extract(read.data.text,[prefix+'Pass'])[prefix+'Pass'];
      if(number)res.data.text+='\nПаспорт '+number;
      strip.width=0;
     }
     c.width=0;
     if(job!==id)return;
     if(rotated)scans.splice(+which.value,1,{img,text:res.data.text,to});
     else scans.push({img,text:res.data.text,to});
     show(rotated?+which.value:scans.length-1);
     count+=apply();
    }catch{if(job!==id)return;failed++;worker?.terminate();worker=null}
   }
   status.textContent='Заполнено полей с фото: '+count+'. Проверьте текст и цифры.'+(failed?' Не прочитано фото: '+failed+'. Попробуйте четкий JPEG или PNG до 24 МБ либо заполните поля вручную.':'');
  }finally{if(job===id)busy(false)}
 }
 $('#tryScan').onclick=()=>{
  if(!demo||scans.length>=10)return;
  const c=document.createElement('canvas');c.width=1250;c.height=620;
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#13273a';ctx.font='38px Arial';
  ['Учебные данные','Фамилия Примерова','Имя Алиса','Отчество Тестовна','Дата рождения 07.03.1992','Паспорт 00 00 000000','Дата выдачи 14.02.2020','Кем выдан Учебный отдел','Код подразделения 000-000','Адрес регистрации Сочи, улица Учебная, дом 1'].forEach((t,i)=>ctx.fillText(t,44,55*i+55));
  const key=job;
  c.toBlob(file=>{if(key===job){target.value='0';process([file])}});
 };
 for(const input of list('#images,#camera'))input.onchange=()=>{
  const files=Array.from(input.files);input.value='';
  if(scans.length+files.length>10){status.textContent='До 10 фото за раз. Уберите обработанные снимки.';return}
  process(files);
 };
 which.onchange=()=>show(+which.value);
 raw.oninput=update;
 $('#apply').onclick=()=>{status.textContent='Перенесено полей: '+apply()+'.'};
 $('#insert').onclick=()=>{
  const value=(raw.value.slice(raw.selectionStart,raw.selectionEnd)||raw.value).trim();
  if(!value)return;
  if(field(dest.value).value&&!confirm('Заменить текущее значение поля?'))return;
  setFromScan(dest.value,value);field(dest.value).closest('details').open=true;field(dest.value).focus();update();
 };
 $('#remove').onclick=()=>{scans.splice(+which.value,1);show(0);status.textContent='Снимок удален. Перенесенные значения остались в полях.'};
 $('#rotate').onclick=()=>{
  const img=active().img,c=document.createElement('canvas');
  c.width=img.height;c.height=img.width;const ctx=c.getContext('2d');ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(img,0,0);
  process([c],true);
 };
 return {reset(){
  job++;worker?.terminate();worker=null;scans=[];show(0);status.textContent='';busy(false);
  dest.replaceChildren();target.replaceChildren();
  current?.groups.forEach(([name,group],i)=>{
    target.add(new Option(name,i));for(const [k,t] of Object.entries(group))dest.add(new Option(name+' / '+t,k));
  });
  current?.groups.forEach(([name,group])=>{
    const options=document.createElement('optgroup');options.label='Одно поле / '+name;
    for(const [k,t] of Object.entries(group))options.append(new Option(name+' / '+t,k));
    target.append(options);
  });
 },update};
}
