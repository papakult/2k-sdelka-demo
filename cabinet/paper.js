'use strict';
let fontFiles;
async function makePaper(doc,d,signs){
 const pdf=await PDFLib.PDFDocument.create({updateMetadata:false});
 pdf.registerFontkit(fontkit);
 if(!fontFiles)fontFiles=Promise.all(['Regular','Bold'].map(async name=>{
  const r=await fetch('pdf/PT_Sans-Web-'+name+'.ttf');if(!r.ok)throw Error();
  return r.arrayBuffer();
 })).catch(e=>{fontFiles=null;throw e});
 const fonts=await Promise.all((await fontFiles).map(b=>pdf.embedFont(b.slice(0),{subset:true})));
 await Promise.all(['400','700'].map(w=>document.fonts.load(w+' 12px PTDesk')));
 const supported=new Set(fonts[0].getCharacterSet());
 const width=595,height=842,x=49,right=550,limit=779,ink='#172c40',gold='#855b2f';
 const pages=[],canvases=[];let page,y,ctx;
 function color(hex){return PDFLib.rgb(...hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255))}
 function put(t,px,py,size=11,b=0,h=ink){
  page.drawText(t,{x:px,y:height-py,size,font:fonts[b],color:color(h)});
  ctx.fillStyle=h;ctx.font=(b?'700 ':'400 ')+size+'px PTDesk';ctx.fillText(t,px,py);
 }
 function rule(x1,x2,py){
  page.drawLine({start:{x:x1,y:height-py},end:{x:x2,y:height-py},thickness:.6,color:color('#baaa93')});
  ctx.fillStyle='#baaa93';ctx.fillRect(x1,py,x2-x1,.6);
 }
 function start(){
  page=pdf.addPage([width,height]);pages.push(page);
  const c=document.createElement('canvas');c.width=width*2;c.height=height*2;canvases.push(c);ctx=c.getContext('2d');ctx.scale(2,2);
  ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  put('2К   /   СДЕЛКА',x,39,11,1);
  put(demo?'ДЕМО    /    ОБРАЗЕЦ    /    НЕ ДЛЯ ПОДПИСАНИЯ':'ПРОЕКТ    /    ДЛЯ ПРОВЕРКИ',320,39,9,1,gold);
  rule(x,right,50);rule(x,right,796);
  put('2К Сделка     /     '+doc.title,x,813,9);put('Стр. '+pages.length,510,813,9);
  y=64;
 }
 function wrap(t,size,b,w){
  const out=[];let row='';
  const len=s=>fonts[b].widthOfTextAtSize(s,size);
  for(let word of t.split(/\s+/)){
   if(row&&len(row+' '+word)>w){out.push(row);row=''}
   if(len(word)>w){
    for(const ch of word){if(len(row+ch)>w){out.push(row);row=''}row+=ch}
   }else row+=(row?' ':'')+word;
  }
  if(row)out.push(row);
  return out;
 }
 start();
 for(const [kind,t] of documentLines(doc,d)){
  const [size,step,b,extra]=({title:[19,23,1,0],meta:[11,15,0,0],h:[12,16,1,6],p:[11,14,0,0]})[kind];
  const clean=t.replace(/\s+/g,' ').trim();
  if([...clean].some(ch=>!supported.has(ch.codePointAt(0))))throw Error('chars');
  const lines=wrap(clean,size,b,right-x-4);
  if(y+extra+step*(lines.length===1?1:2)+(kind==='h'?29:0)>limit)start();
  y+=extra;
  for(const s of lines){if(y+step>limit)start();y+=step;put(s,x,y,size,b,kind==='meta'?gold:ink)}
  y+=4;
 }
 const keys=doc.id==='receipt'?['b']:['a','b'];
 const names=keys.map(k=>wrap(d[k+'Name'],10,0,233));
 const needed=95+Math.max(...names.map(a=>a.length))*13;
 if(y+needed>limit)start();
 y+=22;
 for(let i=0;i<keys.length;i++){
  const k=keys[i],xx=x+260*i;
  put(doc.roles[k==='a'?0:1],xx,y,11,1);
  rule(xx,xx+225,y+53);
  names[i].forEach((t,n)=>put(t,xx,y+67+n*13,10));
  async function add(src,dx,dy,w,h){
    const pic=await pdf.embedPng(src),scale=Math.min(w/pic.width,h/pic.height),pw=scale*pic.width,ph=scale*pic.height;
    const px=dx+(w-pw)/2,py=dy+(h-ph)/2;
    page.drawImage(pic,{x:px,y:height-py-ph,width:pw,height:ph});
    const img=new Image();img.src=src;await img.decode();ctx.drawImage(img,px,py,pw,ph);
  }
  if(signs[k])await add(signs[k],xx,y+3,151,49);
  if(k==='b'&&signs.seal)await add(signs.seal,xx+153,y-16,70,70);
 }
 const bytes=await pdf.save();
 return {canvases,file:new File([bytes],(demo?'Демо ':'')+doc.title+'.pdf',{type:'application/pdf'})};
}
