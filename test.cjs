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

