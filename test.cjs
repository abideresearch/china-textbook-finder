const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('index.html','utf8');
const src = html.split('<script>')[1].split('const BATCH=')[0];
const {catalog,filterBook,queryParts,pageNumber,pdfLink,readerLink,shareLink} = new Function('location',src+'\nreturn {catalog,filterBook,queryParts,pageNumber,pdfLink,readerLink,shareLink}')({origin:'https://china-textbook-finder.pages.dev',pathname:'/'});
const search=(input,filters={})=>catalog.filter(b=>filterBook(b,{parts:queryParts(input),...filters}));
const count=(input,n,filters={})=>assert.equal(search(input,filters).length,n,input+JSON.stringify(filters));
count('',239);count('',150,{stage:'小学'});count('',89,{stage:'初中'});count('',2,{stage:'初中',grade:6});
count('',189,{rev:'2022修订版'});count('',46,{rev:'现行版'});count('',4,{rev:'地理图册'});
count('',143,{online:true});count('',10,{term:'全一册'});count('初三物理',1);count('初一英语人教版',2);
count('二年级数学下册',4);count('二下数学',4);count('二下数学北师',1);count('2年级数学人教版下册',1);count('三上英语PEP',1);
count('初一上道法',1);count('六下数学',5);count('语文 部编版',18);count('五四学制',6);count('三年级英语',6);
count('二年级数学下册',1,{online:true});count('七上地理图册',1);count('九年级英语人教版下册',0);
for (const s of ['-1','3.5','1e2','0','0.2','3 4'])assert.equal(pageNumber(s),null);
assert.equal(pageNumber('３５'),35);assert.equal(pageNumber(''),0);
assert.equal(new Set(catalog.map(b=>b.id)).size,239);
assert.equal(catalog.filter(b=>b.big).length,23);
const links=new Set();
for (const b of catalog) {
 assert(search(b.title).some(x=>x===b),b.title);
 assert(search('',{grade:b.grade,stage:b.stage,subject:b.subject,term:b.term,edition:b.edition,rev:b.revision,page:b.pages}).includes(b));
 assert(!search('',{page:b.pages+1}).includes(b));
 if(b.onlineUrl){
  assert(/^https:\/\/www\.kebiao\.org\/textbooks\/ed_[a-z0-9]+$/.test(b.onlineUrl));
  assert.equal(readerLink(b,35),b.onlineUrl+'/read?page=35');
  assert.equal(readerLink(b,0),b.onlineUrl+'/read');
 }else assert.equal(readerLink(b,35),'');
 assert.equal(pdfLink(b,35),b.pdfUrl+'#page=35');
 assert.equal(new URL(shareLink(b,35)).searchParams.get('book'),b.id);
 for(const url of [b.pdfUrl,b.githubUrl,b.onlineUrl].filter(Boolean)){
  assert(/^https:\/\/(raw\.githubusercontent\.com|github\.com|www\.kebiao\.org)\//.test(url));links.add(url);
 }
}
assert.equal(links.size,599);
console.log('Passed. 239 books, 599 unique catalog URLs, search, filters, shared IDs and PDF fragments.');
console.log(shareLink(search('二下数学人教版')[0],35));


assert.equal(catalog.filter(b=>b.ref).length,216);
assert.equal(catalog.filter(b=>b.revision==='现行版'&&b.term==='下册').length,44);
assert.equal(catalog.filter(b=>b.revision==='现行版'&&b.term==='上册').length,2);
for(const b of catalog){
 assert(b.bytes>0);
 if(b.big)assert.equal(Math.ceil(b.bytes/94371840),b.parts);
 if(b.ref)assert.match(b.ref,/^[a-f0-9-]{36}$/);
}
assert(html.includes('class="main open"'));
new Function(html.split('<script>')[1].split('</script>')[0]);

// Exercise the real reader event handlers with a synthetic PDF page and no network.
async function readerTests(){
 const code=fs.readFileSync('reader.mjs','utf8').split('const $=')[1];
 const nodes={};
 const element=id=>nodes[id]??={style:{},setAttribute(){},getBoundingClientRect:()=>({left:0,top:48})};
 const sheet=element('sheet'),paper=element('paper');
 sheet.clientWidth=390;sheet.clientHeight=581;
 paper.getContext=()=>({canvas:paper});
 const fakePage={getViewport:({scale})=>({width:700*scale,height:1000*scale}),cleanup(){},render:()=>({promise:Promise.resolve(),cancel(){}})};
 let seen=0,requests=[];
 const getDocument=()=>({promise:Promise.resolve({numPages:2,getPage:async()=>fakePage}),destroy:async()=>{}});
 const fetch=async(url,options)=>{
  requests.push([url,options.headers.Range]);
  if(requests.length===1)return {status:503};
  return {status:206,arrayBuffer:async()=>Buffer.from('%PDF-')};
 };
 const factory=new Function('document','getDocument','fetch','ResizeObserver','const $='+code.replace('export function mount','function mount')+';return {mount,readBytes}');
 const {mount,readBytes}=factory({getElementById:element},getDocument,fetch,class{observe(){}disconnect(){}});
 const b={title:'Sample',bytes:5,pdfUrl:'https://raw.githubusercontent.com/test/test/main/sample.pdf',pages:2};
 const done=mount(b,1,n=>seen=n);
 try{
  await new Promise(r=>setTimeout(r,850));
  assert.equal(seen,1);assert(requests[1][0].includes('a986e4f'));
  const point=(pointerId,clientX,clientY=310)=>({pointerId,clientX,clientY,pointerType:'touch',button:0});
  const down=(...p)=>sheet.onpointerdown(point(...p)),move=(...p)=>sheet.onpointermove(point(...p)),up=(...p)=>sheet.onpointerup(point(...p));
  const percent=()=>element('scaleText').textContent;
  assert.equal(percent(),'100%');
  down(1,145);down(2,245);move(1,85);move(2,305);
  assert.equal(percent(),'220%');
  const before=paper.style.transform;up(2,305);move(1,170);up(1,170);
  assert.notEqual(paper.style.transform,before);assert.equal(seen,1);
  down(1,85);down(2,305);move(1,145);move(2,245);up(1,145);up(2,245);
  assert.equal(percent(),'100%');
  const doubleTap=()=>{down(1,196);up(1,196);down(1,196);up(1,196)};
  doubleTap();assert.equal(percent(),'240%');doubleTap();assert.equal(percent(),'100%');
  down(1,300);up(1,55);assert.equal(seen,2);
  await new Promise(r=>setImmediate(r));
  sheet.clientWidth=740;sheet.clientHeight=258;element('widthFit').onclick();
  assert(parseInt(percent())>400);element('fit').onclick();assert.equal(percent(),'100%');
  const boundary=90*1024*1024;
  await readBytes({...b,bytes:boundary+5,path:'example.pdf',parts:2},boundary-5,boundary+5,new AbortController().signal);
  assert.equal(requests.at(-2)[1],'bytes=94371835-94371839');assert.equal(requests.at(-1)[1],'bytes=0-4');
  console.log('Reader passed: retry, pinch, pan, double tap, swipe, landscape, multipart ranges.');
 }finally{done()}
}
readerTests().catch(err=>{console.error(err);process.exitCode=1});

// Validate the constrained Cloudflare route without any network traffic.
async function routeTest(){
 const source=fs.readFileSync('_worker.js','utf8');
 let calls=0;
 const mock=async(url,{headers})=>{
  calls++;
  assert(url.startsWith('https://raw.githubusercontent.com/NBrangerF/China-Textbook-New/main/'));
  assert.equal(headers.Range,'bytes=0-9');
  return new Response(new Uint8Array(10),{status:206,headers:{'Content-Range':'bytes 0-9/'+catalog[0].bytes}});
 };
 const worker=new Function('fetch',source.replace('export default {','const worker={')+';return worker;')(mock);
 const endpoint='https://example.com/book-data/'+catalog[0].id+'/0/';
 for(const invalid of ['0-9999999','2-1','0-9?url=http://example.com','1-xyz']){
  assert((await worker.fetch(new Request(endpoint+invalid))).status>=400);
 }
 assert.equal(calls,0);
 const ok=await worker.fetch(new Request(endpoint+'0-9'));
 assert.equal(ok.status,206);
 assert.equal((await ok.arrayBuffer()).byteLength,10);
 assert.equal(calls,1);
 const paths=new Function(source.replace('export default {','const worker={')+';return books;')();
 for(const b of catalog){
  assert.deepEqual(paths[b.id],[b.path||decodeURIComponent(b.pdfUrl.split('/main/')[1]),b.bytes,b.parts||0]);
 }
 assert(!html.includes('加载较慢'));
 console.log('Checked 239 allowed paths, ranges and response validation.');
}
routeTest().catch(e=>{console.error(e);process.exitCode=1});

// Simulate 24 seconds of continuous delivery without waiting on a real clock.
async function streamTest(){
 const code=fs.readFileSync('reader.mjs','utf8').split('const $=')[1].split('export function mount')[0];
 let now=0,seq=0,calls=0;
 const jobs=new Map(),progress=[];
 const start=(fn,ms)=>{jobs.set(++seq,{fn,at:now+ms});return seq};
 const mock=async(url,{signal})=>{
  calls++;
  let i=0;
  return {status:206,body:{getReader:()=>({
   async read(){
    if(i===4)return {done:true};
    now+=6000;
    for(const t of jobs.values())if(t.at<=now)t.fn();
    assert.equal(signal.aborted,false);
    return {done:false,value:Uint8Array.of(++i)};
   },releaseLock(){}
  })}};
 };
 const read=new Function('fetch','location','setTimeout','clearTimeout','const $='+code+';return readBytes')(mock,{hostname:'china-textbook-finder.pages.dev'},start,id=>jobs.delete(id));
 const data=await read(catalog[0],0,4,new AbortController().signal,n=>progress.push(n));
 assert.deepEqual([...data],[1,2,3,4]);assert.deepEqual(progress,[1,1,1,1]);
 assert.equal(calls,1);assert.equal(jobs.size,0);
 console.log('Passed 24s simulated stream without retries.');
}
streamTest().catch(e=>{console.error(e);process.exitCode=1});
