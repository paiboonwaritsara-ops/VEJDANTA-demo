/* VEJDANTA v1.3.8: preserve 0–10 chart, include optional quiz metadata for future goal validation. */
(()=>{'use strict';
const KEY='vejdanta-learning-v133',LIMIT=200;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validText=(x,n)=>typeof x==='string'&&x.length<=n;
function validate(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||v.schema!==1||!Array.isArray(v.history)||v.history.length>LIMIT)throw Error('รูปแบบประวัติคะแนนไม่ถูกต้อง');
 const ids=new Set();
 for(const h of v.history){
  if(!h||typeof h!=='object'||!validText(h.id,100)||!h.id||ids.has(h.id)||!validText(h.finishedAt,50)||!Number.isInteger(h.total)||h.total!==10||!Number.isInteger(h.score)||h.score<0||h.score>10||!Array.isArray(h.answers)||h.answers.length!==10)throw Error('ประวัติคะแนนไม่ถูกต้อง');
  ids.add(h.id);let correct=0;
  for(const a of h.answers){if(!a||typeof a!=='object'||!validText(a.prompt,350)||!validText(a.question,350)||!validText(a.answer,220)||!validText(a.choice,220)||!validText(a.kind,20)||!['custom','image','text'].includes(a.kind)||typeof a.correct!=='boolean'||!validText(a.toolId,80))throw Error('คำตอบย้อนหลังไม่ถูกต้อง');if(a.options!==undefined&&(!Array.isArray(a.options)||a.options.length!==4||a.options.some(o=>!validText(o,220))||new Set(a.options).size!==4||!a.options.includes(a.answer)))throw Error('ตัวเลือกย้อนหลังไม่ถูกต้อง');if(a.correct)correct++}
  if(h.category!==undefined&&(!validText(h.category,100)||!h.category))throw Error('หมวดประวัติคะแนนไม่ถูกต้อง');
  if(h.difficulty!==undefined&&!['all','basic','intermediate','advanced'].includes(h.difficulty))throw Error('ระดับข้อสอบไม่ถูกต้อง');
  if(correct!==h.score)throw Error('คะแนนไม่ตรงกับคำตอบ');
 }
 return [v.history.length];
}
function load(){try{const raw=window.VEJDANTA_LOCAL.storage.getItem(KEY);if(!raw)return {schema:1,history:[]};const v=JSON.parse(raw);validate(v);return v}catch(e){return {schema:1,history:[]}}}
function save(d){validate(d);window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(d));}
function record(qs,answers,meta){
 if(!Array.isArray(qs)||!Array.isArray(answers)||qs.length!==10||answers.length!==10||answers.some(x=>!x))return;
 const d=load();const now=new Date();const a=qs.map((q,i)=>({kind:['custom','image'].includes(q.kind)?q.kind:'text',prompt:String(q.prompt||'').slice(0,350),question:String(q.question||'').slice(0,350),answer:String(q.answer||'').slice(0,220),choice:String(answers[i].choice||'').slice(0,220),correct:!!answers[i].correct,toolId:String(q.item?.id||q.toolId||'').slice(0,80),options:Array.isArray(q.options)?q.options.map(v=>String(v).slice(0,220)):undefined}));
 const id='exam-'+now.getTime()+'-'+Math.random().toString(36).slice(2,10);
 const category=typeof meta?.category==='string'&&meta.category.length<=100&&meta.category?meta.category:'all';
 const difficulty=['all','basic','intermediate','advanced'].includes(meta?.difficulty)?meta.difficulty:'all';
 d.history.unshift({id,finishedAt:now.toISOString(),total:10,score:a.filter(x=>x.correct).length,category,difficulty,answers:a});d.history=d.history.slice(0,LIMIT);
 try{save(d)}catch(e){alert('ไม่สามารถบันทึกประวัติคะแนนได้: พื้นที่จัดเก็บอาจเต็ม กรุณาสำรองข้อมูลและตรวจพื้นที่ในเบราว์เซอร์');}
}
function lineChart(chart){
 const W=760,H=230,L=42,R=28,T=28,B=40, pw=W-L-R, ph=H-T-B;
 const x=i=>L+(chart.length===1?pw/2:(i/(chart.length-1))*pw);
 const y=n=>T+(10-n)/10*ph;
 const points=chart.map((v,i)=>`${x(i).toFixed(2)},${y(v.score).toFixed(2)}`).join(' ');
 const ticks=Array.from({length:11},(_,n)=>`<line x1="${L}" y1="${y(n)}" x2="${W-R}" y2="${y(n)}" stroke="${n===0?'#8eb5d4':'#e1edf8'}" stroke-width="${n===0?1.6:1}"/><text x="${L-11}" y="${y(n)+4}" text-anchor="end" fill="#6786a5" font-size="12">${n}</text>`).join('');
 const labels=chart.map((v,i)=>`<text x="${x(i)}" y="${H-13}" text-anchor="middle" fill="#52789b" font-size="12">${i+1}</text>`).join('');
 const dots=chart.map((v,i)=>`<g><circle cx="${x(i)}" cy="${y(v.score)}" r="6" fill="#0878cf" stroke="white" stroke-width="3"/><text x="${x(i)}" y="${Math.max(15,y(v.score)-13)}" text-anchor="middle" font-size="13" font-weight="700" fill="#0a589a">${v.score}</text><title>รอบ ${i+1}: ${v.score} คะแนน จาก 10</title></g>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟเส้นคะแนนช่วง 0 ถึง 10 คะแนน ${chart.length} รอบเรียงจากเก่าไปใหม่ คะแนน ${chart.map(v=>v.score).join(', ')} จาก 10" style="width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">${ticks}<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#9bbdd8"/>${chart.length>1?`<polyline points="${points}" fill="none" stroke="#0878cf" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`:''}${dots}${labels}</svg>`;
}
function renderPage(){const d=load(),h=d.history;const avg=h.length?(h.reduce((s,x)=>s+x.score,0)/h.length).toFixed(1):'0.0';const top=h.length?Math.max(...h.map(x=>x.score)):0;const last=h[0]?.score??0;
 const chart=h.slice(0,12).reverse();
 return `<div class="topline"><button class="back" data-act="go" data-id="home">← กลับหน้าแรก</button></div><div class="heading"><h2>📊 ผลการเรียนรู้</h2></div><p class="subtle">บันทึกคะแนนในเบราว์เซอร์นี้เท่านั้น · ไม่ใช่ผลประเมินความสามารถทางคลินิก</p><section class="vej133-stats"><div><small>ทำข้อสอบแล้ว</small><strong>${h.length}</strong><small>รอบ</small></div><div><small>คะแนนเฉลี่ย</small><strong>${avg}</strong><small>จาก 10</small></div><div><small>คะแนนสูงสุด</small><strong>${top}</strong><small>จาก 10</small></div><div><small>คะแนนล่าสุด</small><strong>${last}</strong><small>จาก 10</small></div></section><section class="card vej133-card"><h3>📈 พัฒนาการล่าสุด</h3>${chart.length?`<div class="vej136-line-chart">${lineChart(chart)}</div><p class="subtle">แกนคะแนน 0–10 แบ่งทุก 1 คะแนน · แสดงสูงสุด 12 รอบล่าสุด เรียงจากเก่าไปใหม่</p>`:'<div class="empty">ยังไม่มีประวัติ ทำแบบทบทวนครบ 10 ข้อเพื่อเริ่มบันทึกค่ะ</div>'}<div class="actions"><button class="btn" data-act="go" data-id="quiz">📝 ไปทำข้อสอบ</button><button class="btn white" data-learning="clear" ${!h.length?'disabled':''}>🗑️ ล้างประวัติคะแนน</button></div></section>${window.VEJDANTA_SMART_REVIEW?.renderPanel()||''}<section class="card vej133-card"><button class="btn white" id="score-history-link" data-act="go" data-id="score-history">🕘 ดูประวัติคะแนน (${h.length} รอบ)</button></section>`;
}

function renderHistory(){
 const h=load().history.sort((a,b)=>(Date.parse(b.finishedAt)||0)-(Date.parse(a.finishedAt)||0));
 return `<div class="topline"><button class="back" data-act="go" data-id="learning">← กลับผลการเรียนรู้</button></div>
 <div class="heading"><h2>🕘 ประวัติคะแนน</h2></div>
 <div id="score-history-review"></div>
 <section class="card vej133-card">${h.length?h.map(x=>`<div class="vej133-history"><span><strong>${x.score}/10</strong><small>${esc(new Date(x.finishedAt).toLocaleString('th-TH'))}</small></span><button class="btn white small" data-learning="review" data-id="${esc(x.id)}">ทบทวนข้อผิด</button></div>`).join(''):'<p class="subtle">ยังไม่มีคะแนนสะสม</p>'}</section>`;
}

function renderReview(picked){
 return `<section class="card vej133-card" id="vej133-review" tabindex="-1"><div class="heading"><h3>📚 ทบทวนรอบที่เลือก · ${picked.score}/10</h3><button class="btn white small" data-learning="close">ปิด</button></div>${picked.answers.filter(x=>!x.correct).length?picked.answers.map((a,i)=>!a.correct?`<div class="vej133-review"><strong>ข้อ ${i+1}. ${esc(a.prompt)}</strong><p>${esc(a.question)}</p><small>ตอบ: ${esc(a.choice)}</small><small>เฉลย: ${esc(a.answer)}</small>${a.toolId?`<button class="btn white small" data-learning="tool" data-id="${esc(a.toolId)}">เปิดอ่านหัวข้อที่เกี่ยวข้อง</button>`:''}</div>`:'').join(''):'<div class="info">🎉 รอบนี้ตอบถูกทุกข้อ</div>'}</section>`;
}

let reviewButton=null;
document.addEventListener('click',e=>{const b=e.target.closest('[data-learning]');if(!b)return;const act=b.dataset.learning;
 if(act==='clear'){if(!confirm('ล้างประวัติคะแนนทั้งหมดในเบราว์เซอร์นี้? ข้อมูลที่ลบแล้วจะไม่สามารถเรียกคืนได้หากไม่มีไฟล์สำรอง'))return;try{save({schema:1,history:[]});document.querySelector('[data-act="go"][data-id="learning"]')?.click()}catch(err){alert('ล้างประวัติไม่สำเร็จ: '+err.message)}}
 if(act==='review'){
  const picked=load().history.find(x=>x.id===b.dataset.id);
  const panel=document.getElementById('score-history-review');
  if(!picked||!panel)return;
  reviewButton=b;
  panel.innerHTML=renderReview(picked);
  document.getElementById('vej133-review').focus();
 }
 if(act==='close'){
  document.getElementById('score-history-review')?.replaceChildren();
  reviewButton?.focus();
  reviewButton=null;
 }
 if(act==='tool'){const temp=document.createElement("button");temp.dataset.act="detail";temp.dataset.id=b.dataset.id;temp.style.display="none";document.body.appendChild(temp);temp.click();temp.remove();}
});
window.VEJDANTA_LEARNING={key:KEY,validate,record,renderPage,renderHistory,load};
})();