/* VEJDANTA v1.3.9: opt-in Achievement Hall (local only). No mandatory daily tasks. */
(()=>{'use strict';
const KEY='vejdanta-achievements-v139';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const defaults=()=>({schema:1,resetAt:''});
function validate(d){if(!d||typeof d!=='object'||Array.isArray(d)||d.schema!==1||typeof d.resetAt!=='string'||d.resetAt.length>50||(d.resetAt!==''&&!Number.isFinite(Date.parse(d.resetAt))))throw Error('ข้อมูล Achievement ไม่ถูกต้อง');return [d.resetAt?1:0]}
function load(){try{const d=JSON.parse(window.VEJDANTA_LOCAL.storage.getItem(KEY)||JSON.stringify(defaults()));validate(d);return d}catch(e){return defaults()}}
function save(d){validate(d);window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(d))}
const allHistory=()=>window.VEJDANTA_LEARNING?.load()?.history||[];
const allAttempts=()=>{try{return JSON.parse(window.VEJDANTA_LOCAL.storage.getItem('vejdanta-smart-review-v136')||'{}').attempts||[]}catch(e){return []}};
function counts(){
 const d=load(),full=allHistory(),cutoff=d.resetAt?Date.parse(d.resetAt):0;
 const h=full.filter(x=>!cutoff||Date.parse(x.finishedAt)>cutoff);
 const attempts=allAttempts().filter(x=>!cutoff||Date.parse(x.at)>cutoff);
 const totalPerfect=full.filter(x=>x.total===10&&x.score===10).length;
 const hardPerfect=full.filter(x=>x.total===10&&x.score===10&&x.difficulty==='advanced').length;
 const perfect=h.filter(x=>x.total===10&&x.score===10).length;
 const hard=h.filter(x=>x.difficulty==='advanced');
 const cats=new Set(h.map(x=>x.category).filter(x=>x&&x!=='all'));
 const imageCorrect=h.reduce((n,x)=>n+(x.answers||[]).filter(a=>a.kind==='image'&&a.correct).length,0);
 const goal=window.VEJDANTA_GOALS?.load()?.target??9;
 const reached=h.filter(x=>x.score>=goal).length;
 return {full,h,attempts,totalPerfect,hardPerfect,perfect,hard,cats,imageCorrect,goal,reached,resetAt:d.resetAt};
}
function list(s){const records=[
 ['first','🌱','เริ่มต้น','ก้าวแรกแห่งเวชทันตะ','ทำข้อสอบครบ 10 ข้อครั้งแรก',s.h.length,1],
 ['five','📘','เริ่มต้น','นักเรียนรู้','ทำข้อสอบครบ 5 รอบ',s.h.length,5],
 ['ten','📚','ความสม่ำเสมอ','ฝึกไม่หยุด','ทำข้อสอบครบ 10 รอบ',s.h.length,10],
 ['twentyfive','🎓','ความสม่ำเสมอ','นักฝึกประจำ','ทำข้อสอบครบ 25 รอบ',s.h.length,25],
 ['eight','🎯','คะแนน','แม่นยำดี','ได้ 8/10 ขึ้นไป 1 รอบ',s.h.filter(x=>x.score>=8).length,1],
 ['nine','🌟','คะแนน','แม่นยำมาก','ได้ 9/10 ขึ้นไป 3 รอบ',s.h.filter(x=>x.score>=9).length,3],
 ['perfect1','⭐','คะแนนเต็ม','สมบูรณ์แบบครั้งแรก','ได้ 10/10 จำนวน 1 รอบ',s.perfect,1],
 ['perfect5','✨','คะแนนเต็ม','สะสมความสมบูรณ์แบบ','ได้ 10/10 จำนวน 5 รอบ',s.perfect,5],
 ['perfect10','🏆','คะแนนเต็ม','นักสะสมคะแนนเต็ม','ได้ 10/10 จำนวน 10 รอบ',s.perfect,10],
 ['perfect25','💎','คะแนนเต็ม','ตำนานคะแนนเต็ม','ได้ 10/10 จำนวน 25 รอบ',s.perfect,25],
 ['goal5','🎯','เป้าหมาย','ผู้พิชิตเป้าหมาย','ทำคะแนนถึงเป้าปัจจุบัน 5 รอบ',s.reached,5],
 ['cat5','🦷','หมวดงาน','นักสำรวจหมวดงาน','ทำข้อสอบครบ 10 ข้อใน 5 หมวด',s.cats.size,5],
 ['cat10','🗂️','หมวดงาน','รู้รอบคลินิก','ทำข้อสอบครบ 10 ข้อใน 10 หมวด',s.cats.size,10],
 ['cat16','🏛️','หมวดงาน','ผู้สำรวจครบ 16 หมวด','ทำข้อสอบครบ 10 ข้อในทั้ง 16 หมวด',s.cats.size,16],
 ['hard1','🧠','ระดับยาก','กล้าท้าทายขั้นสูง','ทำข้อสอบระดับขั้นสูงครบ 10 ข้อ 1 รอบ',s.hard.length,1],
 ['hard5','⚔️','ระดับยาก','นักสู้ขั้นสูง','ทำข้อสอบระดับขั้นสูงครบ 10 ข้อ 5 รอบ',s.hard.length,5],
 ['chair','🥇','เหรียญเกียรติยศ','เหรียญเกียรติยศเก้าอี้ทำฟัน','ได้ 10/10 ระดับขั้นสูง ครบ 10 ข้อ',s.hard.filter(x=>x.score===10).length,1],
 ['image5','🖼️','คำถามภาพ','นักสังเกตภาพ','ตอบคำถามภาพถูกสะสม 5 ข้อ',s.imageCorrect,5],
 ['image10','🔍','คำถามภาพ','จ้าวแห่งภาพจำ','ตอบคำถามภาพถูกสะสม 10 ข้อ',s.imageCorrect,10],
 ['smart3','🔁','ทบทวน','ผู้กลับมาแก้ตัว','บันทึกคำตอบใน Smart Review 3 ข้อ',s.attempts.length,3],
 ['smart10','📖','ทบทวน','ไม่ยอมแพ้','บันทึกคำตอบใน Smart Review 10 ข้อ',s.attempts.length,10]
 ];return records.map(([id,icon,cat,title,desc,value,target])=>({id,icon,cat,title,desc,value,target,progress:Math.min(value,target),status:value>=target?'earned':value>0?'active':'locked'}))}
let filter='all',group='all';
function render(){const s=counts(),items=list(s),got=items.filter(x=>x.status==='earned').length;const groups=[...new Set(items.map(x=>x.cat))];const matches=items.filter(x=>(filter==='all'||x.status===filter)&&(group==='all'||x.cat===group));
return `<section class="card vej139-hall" id="vej139-hall"><div class="vej139-title"><h3>🏅 หอเกียรติยศการเรียนรู้</h3><p class="subtle">ความสำเร็จสมัครใจ ไม่กำหนดเวลา ไม่ต้องทำทุกวัน · เพื่อกำลังใจในการเรียน ไม่ใช่การรับรองความสามารถทางคลินิก</p></div>
<div class="vej139-kpis"><div><small>Achievement ปลดล็อก</small><strong>${got}/${items.length}</strong></div><div><small>สมบูรณ์แบบ 10/10 ทั้งหมด</small><strong>${s.totalPerfect} <small>ครั้ง</small></strong></div><div><small>10/10 ระดับขั้นสูง</small><strong>${s.hardPerfect} <small>ครั้ง</small></strong></div><div><small>ความคืบหน้ารางวัล</small><strong>${Math.round(got/items.length*100)}%</strong></div></div>
<p class="subtle">ยอดคะแนนเต็มทั้งหมดนับจากประวัติที่ยังเก็บอยู่ในเครื่อง (สูงสุด 200 รอบ) และไม่นับ Smart Review หรือข้อสอบที่มีไม่ครบ 10 ข้อ · ข้อมูลรุ่นเก่าที่ไม่ระบุระดับไม่นับเป็นระดับขั้นสูง</p>
<div class="vej139-progress"><div style="width:${got/items.length*100}%"></div></div>
<div class="vej139-controls"><label>สถานะ<select id="vej139-filter" class="field"><option value="all" ${filter==='all'?'selected':''}>ทั้งหมด</option><option value="earned" ${filter==='earned'?'selected':''}>ปลดล็อกแล้ว</option><option value="active" ${filter==='active'?'selected':''}>กำลังสะสม</option><option value="locked" ${filter==='locked'?'selected':''}>ยังไม่เริ่ม</option></select></label><label>หมวด Achievement<select id="vej139-group" class="field"><option value="all">ทุกหมวด</option>${groups.map(x=>`<option value="${esc(x)}" ${group===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label></div>
<div class="vej139-table-wrap"><table class="vej139-table"><thead><tr><th>รางวัล / หมวด</th><th>ความคืบหน้า</th><th>สถานะ</th></tr></thead><tbody>${matches.map(x=>`<tr><td><div class="vej139-name"><span aria-hidden="true">${x.icon}</span><div><strong>${esc(x.title)}</strong><small>${esc(x.cat)} · ${esc(x.desc)}</small></div></div></td><td><b>${x.value}/${x.target}</b><div class="vej139-mini"><div style="width:${x.progress/x.target*100}%"></div></div></td><td><span class="vej139-status ${x.status}">${x.status==='earned'?'✓ ปลดล็อก':x.status==='active'?'◔ กำลังสะสม':'🔒 รอปลดล็อก'}</span></td></tr>`).join('')||'<tr><td colspan="3">ยังไม่มีรายการตรงกับตัวกรอง</td></tr>'}</tbody></table></div>
<div class="vej139-bottom"><p class="subtle">${s.resetAt?'เริ่มสะสม Achievement รอบใหม่เมื่อ '+esc(new Date(s.resetAt).toLocaleString('th-TH')):'Achievement คำนวณจากประวัติที่มีในเครื่องโดยอัตโนมัติ'} · เป้าคะแนนสำหรับ Achievement ปัจจุบันคือ ${s.goal}/10</p><button type="button" class="btn white" data-vej139="reset">↻ เริ่มสะสม Achievement ใหม่ (ไม่ลบคะแนน)</button></div></section>`;
}
function update(){const e=document.getElementById('vej139-slot');if(e)e.innerHTML=render()}
function attach(){const root=document.getElementById('main');if(!root||root.dataset.vej139Observer)return;root.dataset.vej139Observer='1';new MutationObserver(()=>{const parent=root.querySelector('#vej138-panel');if(!parent||root.querySelector('#vej139-slot'))return;const slot=document.createElement('div');slot.id='vej139-slot';parent.insertAdjacentElement('afterend',slot);update()}).observe(root,{childList:true});const p=root.querySelector('#vej138-panel');if(p&&!root.querySelector('#vej139-slot')){const e=document.createElement('div');e.id='vej139-slot';p.insertAdjacentElement('afterend',e);update()}}
document.addEventListener('change',e=>{if(e.target.id==='vej139-filter'){filter=e.target.value;update()}if(e.target.id==='vej139-group'){group=e.target.value;update()}if(e.target.id==='vej138-target-select'){queueMicrotask(update)}});
document.addEventListener('click',e=>{if(e.target.closest('[data-vej139]')?.dataset.vej139!=='reset')return;if(!confirm('เริ่มสะสม Achievement ใหม่? คะแนนสอบ กราฟ Smart Review และยอด 10/10 ทั้งหมดจะไม่ถูกลบ แต่ความคืบหน้า Achievement จะเริ่มนับเฉพาะรอบใหม่'))return;if(!confirm('ยืนยันอีกครั้ง: รีเซ็ตเฉพาะความคืบหน้า Achievement โดยคงคะแนนสอบเดิมทั้งหมด?'))return;try{save({schema:1,resetAt:new Date().toISOString()});update()}catch(err){alert('เริ่มสะสมใหม่ไม่สำเร็จ: '+err.message)}});
window.VEJDANTA_ACHIEVEMENTS={key:KEY,validate,load,counts,list,render};attach();
})();