const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const context={window:{}};
for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
 if(match[1].includes('window.TANGO_COURSE =')||match[1].includes('window.TANGO_EN ='))vm.runInNewContext(match[1],context);
}
const course=context.window.TANGO_COURSE,l5=course.find(l=>l.id==='l5');
test('Lesson 5 kanji covers exactly the eight characters from the supplied page',()=>{
 const note=l5.notes.find(n=>n.t.startsWith('Кандзи урока 5'));
 assert.equal(note.b.find(b=>b.tb).tb.r.map(r=>r[0]).join(''),'山川元気天私今田');
 assert.equal(l5.topics.find(t=>t.id==='l5kanjiWords').items.length,12);
});
test('New vocabulary does not duplicate existing progress IDs',()=>{
 const topic=l5.topics.find(t=>t.id==='l5kanjiWords');
 const existing=new Set(course.flatMap(l=>l.topics.filter(t=>t.id!==topic.id).flatMap(t=>t.items.map(w=>w[0]+'|'+w[1]))));
 const own=new Set();
 for(const w of topic.items){const key=w[0]+'|'+w[1];assert(!existing.has(key),key);assert(!own.has(key),key);own.add(key);assert(w.every(v=>v!==undefined));}
});
test('Kanji reading exercises have a unique answer and distractors',()=>{
 const drill=l5.drills.find(d=>d.id==='l5kanjiRead');assert.equal(drill.items.length,12);
 for(const q of drill.items){assert(!q.w.includes(q.a));assert.equal(new Set(q.w).size,q.w.length);assert(q.jp&&q.ex);}
 assert.equal(drill.items.find(q=>q.jp==='富士山').a,'ふじさん');
 assert.equal(drill.items.find(q=>q.jp==='元日').a,'がんじつ');
});
