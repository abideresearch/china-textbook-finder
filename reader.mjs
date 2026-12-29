import './compat.js';
import {getDocument,GlobalWorkerOptions,PDFDataRangeTransport} from './pdf.min.mjs';
GlobalWorkerOptions.workerSrc=new URL('worker.mjs',import.meta.url).href;
const $=id=>document.getElementById(id);
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const partSize=90*1024*1024,block=192*1024;
const hint='双指缩放，双击放大或还原，整页时左右滑动翻页';
const sameSite=typeof location!=='undefined'&&/(^|\.)china-textbook-finder\.pages\.dev$/.test(location.hostname);
function splitURL(b,i){
 return b.parts?'https://raw.githubusercontent.com/NBrangerF/China-Textbook-New/main/'+b.path.split('/').map(encodeURIComponent).join('/')+'.part'+(i+1):b.pdfUrl;
}
async function partBytes(b,i,start,end,signal,notify,mode){
 const direct=splitURL(b,i),local='/book-data/'+b.id+'/'+i+'/'+start+'-'+(end-1);
 const choices=sameSite?(mode.direct?[direct,local]:[local,direct]):[direct,direct.replace('/main/','/a986e4f3193b384d25413b267c776c5e26de4b8d/')];
 for(let index=0;index<choices.length;index++){
  if(signal.aborted)throw Error('Closed');
  const url=choices[index],relay=url===local;
  const ctrl=new AbortController(),abort=()=>ctrl.abort();
  signal.addEventListener('abort',abort,{once:true});
  // Allow slow connections to finish while bytes keep arriving.
  let timer;
  const reset=()=>{clearTimeout(timer);timer=setTimeout(abort,index?16000:12000)};
  reset();
  try{
   const r=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',
    headers:relay?{}:{Range:'bytes='+start+'-'+(end-1)}});
   if(r.status!==206&&!(r.status===200&&!relay&&!b.parts&&start===0&&b.bytes<=24000000)){
    abort();throw Error('Range unavailable');
   }
   reset();
   const expected=r.status===206?end-start:b.bytes;
   let data;
   if(r.body&&typeof r.body.getReader==='function'){
    const stream=r.body.getReader();
    data=new Uint8Array(expected);
    let offset=0;
    try{
     for(;;){
      const {done,value}=await stream.read();
      if(done)break;
      if(!value.length)continue;
      if(offset+value.length>expected){abort();throw Error('Oversized range')}
      data.set(value,offset);offset+=value.length;
      reset();notify(value.length);
     }
    }finally{stream.releaseLock()}
    if(offset!==expected)throw Error('Incomplete range');
   }else{
    data=new Uint8Array(await r.arrayBuffer());
    if(data.length!==expected)throw Error('Incomplete range');
    notify(data.length);
   }
   if(index)mode.direct=!relay;
   return data;
  }catch(err){
   if(signal.aborted||index)throw err;
   notify(0);
  }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
 }
}
async function readBytes(b,begin,end,signal,notify=()=>{},mode={}){
 const pieces=[];
 for(let at=begin;at<end;){
  const span=b.parts?partSize:b.bytes,part=Math.floor(at/span),offset=part*span;
  const last=Math.min(end,offset+span,at+8*block);
  pieces.push(await partBytes(b,part,at-offset,last-offset,signal,notify,mode));at=last;
 }
 if(pieces.length===1)return pieces[0];
 const data=new Uint8Array(end-begin);
 let offset=0;for(const p of pieces){data.set(p,offset);offset+=p.length}
 return data;
}
export function mount(b,start,update){
 const zone=$('sheet'),ctx=$('paper').getContext('2d',{alpha:false});
 const ctrl=new AbortController(),signal=ctrl.signal;
 let task,doc,job,closed=false,failed=false,current=start,serial=0,watch,slow,resize,ready=false;
 let received=0;
 const mode={};
 function progress(count){
  if(closed||failed||ready)return;
  received+=count;
  if(count)$('rescue').hidden=true;
  const amount=received<1048576?Math.ceil(received/1024)+' KB':(received/1048576).toFixed(1)+' MB';
  $('loading').textContent=count?'正在读取第 '+current+' 页，已接收 '+amount:'正在切换阅读线路…';
  clearTimeout(slow);clearTimeout(watch);
  slow=setTimeout(()=>{if(!closed&&!ready&&!failed){$('rescue').hidden=false;$('loading').textContent='暂时没有收到新数据。可继续等待，或选择其他方式阅读。'}},15000);
  watch=setTimeout(fail,32000);
 }
 let baseW=0,baseH=0,zoom=1,x=0,y=0,fitMode='page';
 const points=new Map();
 function fail(){
  if(closed||failed)return;
  failed=true;ready=false;$('busy').hidden=true;clearTimeout(watch);clearTimeout(slow);ctrl.abort();
  $('progress').hidden=false;$('rescue').hidden=false;
  $('loading').textContent='未能打开这一页。请重试，或点微信右上角的“…”选择在浏览器中打开。';
 }
 function begin(){
  clearTimeout(watch);clearTimeout(slow);
  $('progress').hidden=false;$('rescue').hidden=true;$('paper').hidden=true;
  received=0;progress(0);
  $('loading').textContent='正在打开第 '+current+' 页…';
 }
 function paint(){
  if(!ready)return;
  const w=zone.clientWidth,h=zone.clientHeight;
  x=baseW*zoom>w?clamp(x,w-baseW*zoom,0):(w-baseW*zoom)/2;
  y=baseH*zoom>h?clamp(y,h-baseH*zoom,0):(h-baseH*zoom)/2;
  const style=$('paper').style;
  style.width=baseW+'px';style.height=baseH+'px';
  style.transform='translate3d('+x+'px,'+y+'px,0) scale('+zoom+')';
  $('scaleText').textContent=Math.round(zoom*100)+'%';
  $('minus').disabled=zoom<=1;$('plus').disabled=zoom>=6;
 }
 function fit(mode){
  if(!ready)return;
  fitMode=mode;
  let s=Math.min((zone.clientWidth-4)/ctx.canvas.width,(zone.clientHeight-4)/ctx.canvas.height);
  baseW=ctx.canvas.width*s;baseH=ctx.canvas.height*s;
  zoom=mode==='width'?clamp((zone.clientWidth-4)/baseW,1,6):1;
  x=0;y=0;paint();
 }
 function scale(value,cx=zone.clientWidth/2,cy=zone.clientHeight/2,dx=0,dy=0){
  if(!ready)return;
  const z=clamp(value,1,6);if(z===1)fitMode='page';
  x=cx-(cx-x)*z/zoom+dx;y=cy-(cy-y)*z/zoom+dy;zoom=z;paint();
 }
 async function show(n){
  if(!doc||failed||closed||n<1||n>doc.numPages)return;
  const id=++serial;current=n;ready=false;points.clear();begin();update(n);
  $('leaf').value=n;$('total').textContent='/ '+doc.numPages;
  $('prev').disabled=n===1;$('next').disabled=n===doc.numPages;$('tip').textContent=hint;
  const old=job;
  try{
   if(old){old.cancel();await old.promise.catch(()=>{})}
   const page=await doc.getPage(n);
   if(id!==serial||closed||failed)return;
   const v=page.getViewport({scale:1}),scale=Math.min(2200/Math.max(v.width,v.height),Math.sqrt(3400000/v.width/v.height));
   const view=page.getViewport({scale});
   ctx.canvas.width=Math.ceil(view.width);ctx.canvas.height=Math.ceil(view.height);
   $('loading').textContent='正在显示第 '+n+' 页…';
   job=page.render({canvasContext:ctx,viewport:view});await job.promise;
   if(closed||failed||id!==serial)return;
   job=null;page.cleanup();clearTimeout(watch);clearTimeout(slow);
   $('progress').hidden=true;$('paper').hidden=false;ready=true;fit(fitMode);
   ctx.canvas.setAttribute('aria-label',b.title+' 第 '+n+' 页');
  }catch(e){if(id===serial)fail()}
 }
 $('fit').onclick=()=>fit('page');$('widthFit').onclick=()=>fit('width');
 $('plus').onclick=()=>scale(zoom*1.35);$('minus').onclick=()=>scale(zoom/1.35);
 $('prev').onclick=()=>show(current-1);$('next').onclick=()=>show(current+1);
 $('go').onsubmit=e=>{
  e.preventDefault();$('leaf').blur();
  const n=Number($('leaf').value.normalize('NFKC'));
  if(!doc||!Number.isInteger(n)||n<1||n>doc.numPages){$('leaf').value=current;$('tip').textContent='请输入 1 至 '+b.pages+' 之间的页码';return}
  show(n);
 };
 let first,lastTap;
 const pair=()=>{
  const [a,c]=points.values();
  return {x:(a.x+c.x)/2,y:(a.y+c.y)/2,d:Math.max(1,Math.hypot(a.x-c.x,a.y-c.y))};
 };
 function pos(e){const r=zone.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 zone.onpointerdown=e=>{
  if(!ready||(e.pointerType==='mouse'&&e.button!==0)||points.size>=2)return;
  if(zone.setPointerCapture)zone.setPointerCapture(e.pointerId);points.set(e.pointerId,pos(e));
  first=points.size===1?{...pos(e),time:Date.now()}:null;
  if(!first)lastTap=null;
 };
 zone.onpointermove=e=>{
  const p=points.get(e.pointerId);if(!p||!ready)return;
  const pre=points.size===2&&pair(),q=pos(e);points.set(e.pointerId,q);
  if(pre){const cur=pair();scale(zoom*cur.d/pre.d,pre.x,pre.y,cur.x-pre.x,cur.y-pre.y)}
  else{x+=q.x-p.x;y+=q.y-p.y;paint()}
 };
 zone.onlostpointercapture=zone.onpointercancel=e=>{if(points.delete(e.pointerId))first=null};
 zone.onpointerup=e=>{
  if(!points.delete(e.pointerId)||!first||points.size)return;
  const q=pos(e),dx=q.x-first.x,dy=q.y-first.y,t=Date.now();
  if(zoom<=1.01&&Math.abs(dx)>50&&Math.abs(dx)>1.6*Math.abs(dy)&&t-first.time<850)show(current+(dx<0?1:-1));
  else if(Math.hypot(dx,dy)<12&&t-first.time<400){
   if(lastTap&&t-lastTap.time<340&&Math.hypot(q.x-lastTap.x,q.y-lastTap.y)<42){
    if(zoom>1.01)fit('page');else scale(2.4,q.x,q.y);
    lastTap=null;
   }else lastTap={...q,time:t};
  }
 };
 const adapt=()=>fit(fitMode);
 if(typeof ResizeObserver!=='undefined'){resize=new ResizeObserver(adapt);resize.observe(zone)}
 else window.addEventListener('resize',adapt);
 begin();
 (async()=>{
  // A PDF viewer needs both the header and the cross-reference table near the end.
  const last=Math.floor((b.bytes-1)/block)*block;
  const read=(from,to)=>readBytes(b,from,to,signal,progress,mode);
  let tail=last?read(last,b.bytes).catch(()=>null):null;
  const initial=await read(0,Math.min(block,b.bytes));
  if(closed||failed)return;
  if(String.fromCharCode(...initial.slice(0,5))!=='%PDF-')throw Error('Invalid PDF');
  const options={disableAutoFetch:true,disableStream:true,rangeChunkSize:block,isEvalSupported:false,enableXfa:false};
  if(initial.length===b.bytes)options.data=initial;
  else{
   const range=new PDFDataRangeTransport(b.bytes,initial);
   range.requestDataRange=(from,to)=>{
    const pending=from===last&&to===b.bytes&&tail?tail.then(d=>d||read(from,to)):read(from,to);
    if(from===last)tail=null;
    pending.then(bytes=>{
    if(!closed&&!failed)range.onDataRange(from,bytes);
    }).catch(fail);
   };
   options.range=range;
  }
  task=getDocument(options);
  doc=await task.promise;
  if(doc.numPages!==b.pages)throw Error('File changed');
  await show(start);
 })().catch(fail);
 return ()=>{
  closed=true;serial++;clearTimeout(watch);clearTimeout(slow);if(resize)resize.disconnect();else window.removeEventListener('resize',adapt);ctrl.abort();
  if(job)job.cancel();if(task)task.destroy().catch(()=>{});
  zone.onpointerdown=zone.onpointerup=zone.onpointermove=zone.onpointercancel=zone.onlostpointercapture=null;
  for(const id of ['fit','widthFit','plus','minus','prev','next'])$(id).onclick=null;
  $('go').onsubmit=null;
  ctx.canvas.width=ctx.canvas.height=1;
 };
}
