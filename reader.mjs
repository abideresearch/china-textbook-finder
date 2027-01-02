import './compat.js';
import {getDocument,GlobalWorkerOptions,PDFDataRangeTransport} from './pdf.min.mjs';
GlobalWorkerOptions.workerSrc=new URL('worker.mjs',import.meta.url).href;
const $=id=>document.getElementById(id);
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const partSize=90*1024*1024,block=192*1024,pinnedCommit='a986e4f3193b384d25413b267c776c5e26de4b8d';
const hint='双指缩放，双击放大或还原，整页时左右滑动翻页';
const sameSite=typeof location!=='undefined'&&location.protocol!=='file:'&&!/\.github\.io$/i.test(location.hostname||'');
function splitURL(b,i){
 return b.parts?'https://raw.githubusercontent.com/NBrangerF/China-Textbook-New/main/'+b.path.split('/').map(encodeURIComponent).join('/')+'.part'+(i+1):b.pdfUrl;
}
async function partBytes(b,i,start,end,signal,notify,mode){
 const direct=splitURL(b,i),pinned=direct.replace('/main/','/'+pinnedCommit+'/');
 const local='/book-data/'+b.id+'/'+i+'/'+start+'-'+(end-1);
 const choices=sameSite?(mode.direct?[direct,pinned,local]:[local,direct,pinned]):[direct,pinned];
 for(let index=0;index<choices.length;index++){
  if(signal.aborted)throw Error('Closed');
  const url=choices[index],relay=url===local;
  const ctrl=new AbortController(),abort=()=>ctrl.abort();
  signal.addEventListener('abort',abort,{once:true});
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
   if(signal.aborted||index===choices.length-1)throw err;
   notify(0);
  }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
 }
}
async function readBytes(b,begin,end,signal,notify=()=>{},mode={}){
 const cacheKey=mode.cache?begin+'-'+end:null;
 if(cacheKey&&mode.cache.has(cacheKey)){
  const hit=mode.cache.get(cacheKey);
  mode.cache.delete(cacheKey);mode.cache.set(cacheKey,hit);
  return hit;
 }
 const pieces=[];
 for(let at=begin;at<end;){
  const span=b.parts?partSize:b.bytes,part=Math.floor(at/span),offset=part*span;
  const last=Math.min(end,offset+span,at+8*block);
  pieces.push(await partBytes(b,part,at-offset,last-offset,signal,notify,mode));at=last;
 }
 let data;
 if(pieces.length===1)data=pieces[0];
 else{
  data=new Uint8Array(end-begin);
  let offset=0;for(const p of pieces){data.set(p,offset);offset+=p.length}
 }
 if(cacheKey){
  mode.cache.set(cacheKey,data);
  mode.cacheBytes=(mode.cacheBytes||0)+data.length;
  while(mode.cacheBytes>24*1024*1024&&mode.cache.size>1){
   const firstKey=mode.cache.keys().next().value;
   mode.cacheBytes-=mode.cache.get(firstKey).length;
   mode.cache.delete(firstKey);
  }
 }
 return data;
}
export function mount(b,start,update,opts={}){
 const zone=$('sheet'),ctx=$('paper').getContext('2d',{alpha:false});
 const ctrl=new AbortController(),signal=ctrl.signal;
 let task,doc,job,closed=false,failed=false,current=start,serial=0,watch,slow,prefetchTimer,resize,ready=false;
 let received=0,activeOffset=typeof opts.offset==='number'?opts.offset:null;
 const mode={cache:new Map(),cacheBytes:0};
 function hasOffset(){return typeof activeOffset==='number'&&activeOffset>=0&&activeOffset<b.pages}
 function displayPage(pdfPage){
  if(!hasOffset())return {printed:null,label:String(pdfPage),total:'/ '+b.pages,sub:'PDF 页码（未校准）'};
  const p=pdfPage-activeOffset,maxP=Math.max(1,b.pages-activeOffset);
  if(p>=1)return {printed:p,label:String(p),total:'/ '+maxP,sub:'纸质第 '+p+' 页 · PDF 第 '+pdfPage+' 页'};
  return {printed:null,label:'前'+pdfPage,total:'/ '+maxP,sub:'封面/目录 · PDF 第 '+pdfPage+' 页'};
 }
 function syncPageUI(n){
  const info=displayPage(n);
  if($('leaf'))$('leaf').value=info.printed!==null?info.printed:n;
  if($('total'))$('total').textContent=info.total;
  if($('pageMeta'))$('pageMeta').textContent=info.sub;
  if($('prev'))$('prev').disabled=n<=1;
  if($('next'))$('next').disabled=n>=b.pages;
 }
 function progress(count){
  if(closed||failed||ready)return;
  received+=count;
  if(count&&$('rescue'))$('rescue').hidden=true;
  const amount=received<1048576?Math.ceil(received/1024)+' KB':(received/1048576).toFixed(1)+' MB';
  const info=displayPage(current);
  const label=info.printed!==null?'第 '+info.printed+' 页':'PDF 第 '+current+' 页';
  if($('loading'))$('loading').textContent=count?'正在读取'+label+'，已接收 '+amount:'正在切换阅读线路…';
  clearTimeout(slow);clearTimeout(watch);
  slow=setTimeout(()=>{if(!closed&&!ready&&!failed){if($('rescue'))$('rescue').hidden=false;if($('loading'))$('loading').textContent='暂时没有收到新数据。可继续等待，或切换备用线路。'}},15000);
  watch=setTimeout(fail,34000);
 }
 let baseW=0,baseH=0,zoom=1,x=0,y=0,fitMode='page';
 const points=new Map();
 function fail(){
  if(closed||failed)return;
  failed=true;ready=false;if($('busy'))$('busy').hidden=true;clearTimeout(watch);clearTimeout(slow);clearTimeout(prefetchTimer);ctrl.abort();
  if($('progress'))$('progress').hidden=false;if($('rescue'))$('rescue').hidden=false;
  if($('loading'))$('loading').textContent='未能打开这一页。请点“重新加载”，或点微信右上角“…”用浏览器打开。';
 }
 function begin(){
  clearTimeout(watch);clearTimeout(slow);clearTimeout(prefetchTimer);
  if($('progress'))$('progress').hidden=false;if($('rescue'))$('rescue').hidden=true;if($('paper'))$('paper').hidden=true;
  received=0;progress(0);
  const info=displayPage(current);
  if($('loading'))$('loading').textContent='正在打开'+(info.printed!==null?'第 '+info.printed+' 页':'第 '+current+' 页')+'…';
 }
 function paint(){
  if(!ready)return;
  const w=zone.clientWidth,h=zone.clientHeight;
  x=baseW*zoom>w?clamp(x,w-baseW*zoom,0):(w-baseW*zoom)/2;
  y=baseH*zoom>h?clamp(y,h-baseH*zoom,0):(h-baseH*zoom)/2;
  const style=$('paper').style;
  style.width=baseW+'px';style.height=baseH+'px';
  style.transform='translate3d('+x+'px,'+y+'px,0) scale('+zoom+')';
  if($('scaleText'))$('scaleText').textContent=Math.round(zoom*100)+'%';
  if($('minus'))$('minus').disabled=zoom<=1;if($('plus'))$('plus').disabled=zoom>=6;
 }
 function fit(nextMode){
  if(!ready)return;
  fitMode=nextMode;
  let s=Math.min((zone.clientWidth-4)/ctx.canvas.width,(zone.clientHeight-4)/ctx.canvas.height);
  baseW=ctx.canvas.width*s;baseH=ctx.canvas.height*s;
  zoom=nextMode==='width'?clamp((zone.clientWidth-4)/baseW,1,6):1;
  x=0;y=0;paint();
 }
 function scale(value,cx=zone.clientWidth/2,cy=zone.clientHeight/2,dx=0,dy=0){
  if(!ready)return;
  const z=clamp(value,1,6);if(z===1)fitMode='page';
  x=cx-(cx-x)*z/zoom+dx;y=cy-(cy-y)*z/zoom+dy;zoom=z;paint();
 }
 function schedulePrefetch(n){
  clearTimeout(prefetchTimer);
  if(!doc||closed||failed||n>=doc.numPages||opts.lowData)return;
  prefetchTimer=setTimeout(()=>{
   if(!closed&&!failed&&doc&&current===n)doc.getPage(n+1).catch(()=>{});
  },700);
 }
 async function show(n){
  if(!doc||failed||closed||n<1||n>doc.numPages)return;
  const id=++serial;current=n;ready=false;points.clear();begin();update(n);
  syncPageUI(n);
  if($('tip'))$('tip').textContent=hint;
  const old=job;
  try{
   if(old){old.cancel();await old.promise.catch(()=>{})}
   const page=await doc.getPage(n);
   if(id!==serial||closed||failed)return;
   const v=page.getViewport({scale:1}),sc=Math.min(2200/Math.max(v.width,v.height),Math.sqrt(3400000/v.width/v.height));
   const view=page.getViewport({scale:sc});
   ctx.canvas.width=Math.ceil(view.width);ctx.canvas.height=Math.ceil(view.height);
   if($('loading'))$('loading').textContent='正在渲染书页…';
   job=page.render({canvasContext:ctx,viewport:view});await job.promise;
   if(closed||failed||id!==serial)return;
   job=null;page.cleanup();clearTimeout(watch);clearTimeout(slow);
   if($('progress'))$('progress').hidden=true;if($('paper'))$('paper').hidden=false;ready=true;fit(fitMode);
   const info=displayPage(n);
   ctx.canvas.setAttribute('aria-label',b.title+' '+(info.printed!==null?'第 '+info.printed+' 页':'PDF 第 '+n+' 页'));
   schedulePrefetch(n);
  }catch(e){if(id===serial)fail()}
 }
 function buildExportDataUrl(bw){
  if(!ready||!ctx.canvas.width)return '';
  const src=ctx.canvas;
  const out=document.createElement('canvas');
  out.width=src.width;out.height=src.height;
  const octx=out.getContext('2d',{alpha:false});
  octx.fillStyle='#ffffff';octx.fillRect(0,0,out.width,out.height);
  octx.drawImage(src,0,0);
  if(bw){
   const img=octx.getImageData(0,0,out.width,out.height),d=img.data;
   for(let i=0;i<d.length;i+=4){
    const lum=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];
    // Bleach yellowish/gray scanned backgrounds to pure white, crisp up text for ink-saving printing.
    let v=lum>210?255:lum<95?Math.max(0,Math.round(lum*0.65)):Math.round((lum-95)/(210-95)*255);
    d[i]=d[i+1]=d[i+2]=v;
   }
   octx.putImageData(img,0,0);
  }
  return out.toDataURL('image/jpeg',bw?0.88:0.92);
 }
 if($('fit'))$('fit').onclick=()=>fit('page');
 if($('widthFit'))$('widthFit').onclick=()=>fit('width');
 if($('plus'))$('plus').onclick=()=>scale(zoom*1.35);
 if($('minus'))$('minus').onclick=()=>scale(zoom/1.35);
 if($('prev'))$('prev').onclick=()=>show(current-1);
 if($('next'))$('next').onclick=()=>show(current+1);
 if($('go'))$('go').onsubmit=e=>{
  e.preventDefault();if($('leaf'))$('leaf').blur();
  const raw=Number($('leaf').value.normalize('NFKC'));
  if(!doc||!Number.isInteger(raw)||raw<1){
   syncPageUI(current);
   if($('tip'))$('tip').textContent='请输入正确的页码数字';
   return;
  }
  const targetPdf=hasOffset()?raw+activeOffset:raw;
  if(targetPdf<1||targetPdf>doc.numPages){
   syncPageUI(current);
   const maxShown=hasOffset()?Math.max(1,doc.numPages-activeOffset):doc.numPages;
   if($('tip'))$('tip').textContent='请输入 1 至 '+maxShown+' 之间的页码';
   return;
  }
  show(targetPdf);
 };
 if($('readerBookmarks')){
  $('readerBookmarks').onclick=e=>{
   const btn=e.target.closest('button[data-pdf]');
   if(!btn)return;
   const p=Number(btn.dataset.pdf);
   if(p>=1&&p<=b.pages)show(p);
  };
 }
 if($('exportBtn')&&opts.onExport){
  $('exportBtn').onclick=()=>opts.onExport({
   book:b,pdfPage:current,printedPage:displayPage(current).printed,
   renderImage:bw=>buildExportDataUrl(bw)
  });
 }
 if($('sharePageBtn')&&opts.onSharePage){
  $('sharePageBtn').onclick=()=>opts.onSharePage({
   book:b,pdfPage:current,printedPage:displayPage(current).printed
  });
 }
 if($('calibrateBtn')&&opts.onCalibrate){
  $('calibrateBtn').onclick=()=>opts.onCalibrate({
   book:b,pdfPage:current,currentOffset:activeOffset,
   applyOffset:nextOff=>{
    activeOffset=typeof nextOff==='number'?nextOff:null;
    syncPageUI(current);
   }
  });
 }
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
  closed=true;serial++;clearTimeout(watch);clearTimeout(slow);clearTimeout(prefetchTimer);
  if(resize)resize.disconnect();else window.removeEventListener('resize',adapt);ctrl.abort();
  if(job)job.cancel();if(task)task.destroy().catch(()=>{});
  mode.cache.clear();
  zone.onpointerdown=zone.onpointerup=zone.onpointermove=zone.onpointercancel=zone.onlostpointercapture=null;
  for(const id of ['fit','widthFit','plus','minus','prev','next','exportBtn','sharePageBtn','calibrateBtn','readerBookmarks']){if($(id))$(id).onclick=null}
  if($('go'))$('go').onsubmit=null;
  ctx.canvas.width=ctx.canvas.height=1;
 };
}
