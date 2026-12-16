/* VEJDANTA v1.3.6 Smart Review: local study drill. Never clinical assessment. */
(()=>{'use strict';
const KEY='vejdanta-smart-review-v136',HKEY='vejdanta-learning-v133';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function validate(d){
 if(!d||d.schema!==1||!Array.isArray(d.attempts)||d.attempts.length>2000)throw Error('ข้อมูลฝึกจุดอ่อนไม่ถูกต้อง');
 for(const a of d.attempts)if(!a||typeof a.id!=='string'||a.id.length>180||typeof a.at!=='string'||a.at.length>50||typeof a.correct!=='boolean')throw Error('ประวัติฝึกจุดอ่อนไม่ถูกต้อง');
 return [d.attempts.length];
}
function read(){try{const d=JSON.parse(window.VEJDANTA_LOCAL.storage.getItem(KEY)||'{"schema":1,"attempts":[]}');validate(d);return d}catch(e){return {schema:1,attempts:[]}}}
function history(){try{return JSON.parse(window.VEJDANTA_LOCAL.storage.getItem(HKEY)||'{}').history||[]}catch(e){return []}}
const hash=q=>[q.kind,q.toolId||'',q.prompt,q.question,q.answer].join('\u241f').slice(0,180);
function pool(){
 const wrong=new Map();for(const exam of [...history()].reverse())for(const a of exam.answers||[]){if(a.correct)continue;const id=hash(a);wrong.set(id,{...a,id});}
 return [...wrong.values()];
}
const shuffle=a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
function options(q){
 if(Array.isArray(q.options)&&q.options.length===4&&new Set(q.options).size===4&&q.options.includes(q.answer))return shuffle(q.options);
 // For earlier history without original answer options, rebuild *only* name-recall distractors.
 if(q.kind!=='text'||!q.toolId)return null;
 const tool=(window.VEJDANTA_DB?.ITEMS||[]).find(t=>t.id===q.toolId);
 if(!tool)return null;
 const field=q.answer===tool.th?'th':q.answer===tool.en?'en':null;
 if(!field)return null;
 const distractors=shuffle((window.VEJDANTA_DB?.ITEMS||[]).filter(t=>t.id!==tool.id).map(t=>t[field]).filter(t=>t&&t!==q.answer));
 const uniques=[q.answer,...new Set(distractors)].slice(0,4);
 return uniques.length===4?shuffle(uniques):null;
}
let session=null;
function start(){const qs=shuffle(pool()).map(q=>({...q,choices:options(q)})).filter(q=>q.choices).slice(0,10);if(!qs.length){alert('ยังไม่มีข้อผิดที่มีตัวเลือกพร้อมฝึก กรุณาทำข้อสอบอีกครั้งหรือเปิดดูเฉลยย้อนหลัง');return;}session={qs,index:0,selected:null,confirmed:false,score:0,done:false};refresh();}
function refresh(){const host=document.getElementById('vej136-smart-slot');if(!host)return;const keep=host.getBoundingClientRect().top;host.innerHTML=panelBody();requestAnimationFrame(()=>{const el=document.getElementById('vej136-smart-slot');if(el){const delta=el.getBoundingClientRect().top-keep;if(Math.abs(delta)>2)window.scrollBy(0,delta);}})}
function summary(){const d=read(),a=pool(),ever=new Set(d.attempts.filter(x=>x.correct).map(x=>x.id)),ready=a.filter(x=>options(x));return {all:a.length,ready:ready.length,recovered:a.filter(x=>ever.has(x.id)).length,tries:d.attempts.length};}
function panelBody(){const m=summary();
 const intro=`<div class="vej136-mini"><div><strong>${m.all}</strong><small>ข้อที่เคยผิด</small></div><div><strong>${m.recovered}</strong><small>เคยกลับมาตอบถูก</small></div><div><strong>${m.ready}</strong><small>ข้อพร้อมฝึก</small></div></div><p class="subtle">วิเคราะห์จากข้อที่เคยตอบผิดในประวัติข้อสอบ 10 ข้อ · จำนวนเคยตอบถูกเป็นผลจากการฝึก ไม่ใช่การวัดความสามารถทางคลินิก</p>`;
 if(!session)return intro+`<button class="btn" data-smart="start" ${!m.ready?'disabled':''}>🎯 เริ่มฝึกข้อที่เคยผิด (สูงสุด 10 ข้อ)</button>${m.all&&!m.ready?'<p class="subtle">ข้อมูลเก่าบางข้อไม่มีตัวเลือกครบ 4 ข้อ จึงเปิดดูเฉลยในประวัติได้ แต่จะไม่สร้างคำตอบลวงที่ไม่ได้ตรวจสอบขึ้นเอง</p>':''}`;
 if(session.done)return intro+`<div class="vej136-result"><strong>ฝึกจบแล้ว · ${session.score}/${session.qs.length} คะแนน</strong><p>ผลรอบฝึกแยกจากประวัติคะแนนข้อสอบหลัก</p><button class="btn" data-smart="start">🔁 ฝึกใหม่</button> <button class="btn white" data-smart="close">ปิด</button></div>`;
 const q=session.qs[session.index];return intro+`<div class="vej136-drill"><div class="vej129-quiz-head"><span>ฝึกข้อ ${session.index+1}/${session.qs.length}</span><strong>ตอบถูก ${session.score}</strong></div><h4>${esc(q.prompt)}</h4><p>${esc(q.question)}</p>${q.choices.map((op,i)=>`<button type="button" data-smart="pick" data-pos="${i}" class="quiz-option vej129-choice${session.selected===op?' selected':''}${session.confirmed?(op===q.answer?' good':session.selected===op?' bad':''):''}" ${session.confirmed?'disabled':''}>${'กขคง'[i]}. ${esc(op)}</button>`).join('')}${session.confirmed?`<div class="vej129-explanation ${session.selected===q.answer?'success':'error'}">${session.selected===q.answer?'✅ ตอบถูกต้อง':'❌ ลองทบทวนอีกครั้ง'}<br>เฉลย: ${esc(q.answer)}</div><button class="btn vej129-full" data-smart="next">${session.index===session.qs.length-1?'สรุปผลการฝึก':'ข้อถัดไป →'}</button>`:`<button class="btn vej129-full" data-smart="confirm" ${session.selected===null?'disabled':''}>ยืนยันคำตอบ</button>`}<button class="btn white vej129-full" data-smart="close">ออกจากการฝึก</button></div>`;
}
function renderPanel(){return `<section class="card vej133-card vej136-smart" id="vej136-smart-slot"><h3>🧠 ฝึกทบทวนจุดอ่อน (Smart Review)</h3>${panelBody()}</section>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-smart]');if(!b)return;const act=b.dataset.smart;
 if(act==='start'){start();return}if(act==='close'){session=null;refresh();return}if(!session||session.done)return;
 const q=session.qs[session.index];if(act==='pick'&&!session.confirmed){session.selected=q.choices[Number(b.dataset.pos)]??null;refresh();return}
 if(act==='confirm'&&!session.confirmed&&session.selected!==null){session.confirmed=true;const good=session.selected===q.answer;if(good)session.score++;const db=read();db.attempts.unshift({id:q.id,at:new Date().toISOString(),correct:good});db.attempts=db.attempts.slice(0,2000);try{window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(db))}catch(err){alert('บันทึกการฝึกไม่ได้: '+err.message)}refresh();return}
 if(act==='next'&&session.confirmed){if(session.index===session.qs.length-1)session.done=true;else{session.index++;session.selected=null;session.confirmed=false}refresh();}
});
window.VEJDANTA_SMART_REVIEW={key:KEY,validate,renderPanel,summary};
})();
