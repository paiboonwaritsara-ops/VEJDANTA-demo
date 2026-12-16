/* VEJDANTA v1.3.8 Learning Goals & Achievements. Local-only educational motivation. */
(()=>{'use strict';
const KEY='vejdanta-goals-v138';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LEVELS={all:'สุ่มทุกระดับ',basic:'พื้นฐาน',intermediate:'ปานกลาง',advanced:'ขั้นสูง'};
function validate(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||v.schema!==1||!Number.isInteger(v.target)||v.target<6||v.target>10||typeof v.setAt!=='string'||v.setAt.length>50)throw Error('ข้อมูลเป้าหมายการเรียนรู้ไม่ถูกต้อง');
 return [1];
}
function load(){try{const raw=window.VEJDANTA_LOCAL.storage.getItem(KEY);if(!raw)return {schema:1,target:9,setAt:''};const d=JSON.parse(raw);validate(d);return d}catch(e){return {schema:1,target:9,setAt:''}}}
function save(v){validate(v);window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(v));}
function records(){return window.VEJDANTA_LEARNING?.load()?.history||[]}
function summary(){
 const v=load(),h=records();
 const reached=h.filter(x=>x.score>=v.target).length;
 const hardWins=h.filter(x=>x.total===10&&x.score===10&&x.difficulty==='advanced');
 const classified=h.filter(x=>typeof x.category==='string'&&x.category&&x.category!=='all');
 const grouped=new Map();
 classified.forEach(x=>{const key=x.category,a=grouped.get(key)||{category:key,count:0,top:0,total:0};a.count++;a.total+=x.score;a.top=Math.max(a.top,x.score);grouped.set(key,a)});
 return {target:v.target,total:h.length,reached,hardWins,hasFirst:h.length>0,hasTarget:reached>0,categories:[...grouped.values()].sort((a,b)=>b.count-a.count)};
}
function renderPanel(){const s=summary();const latest=s.total?records()[0]:null;
 const honors=[
 {title:'เหรียญนักเรียนรู้',icon:'📘',obtained:s.hasFirst,note:'ทำข้อสอบครบ 10 ข้ออย่างน้อย 1 รอบ'},
 {title:'เหรียญผู้พิชิตเป้าหมาย',icon:'🎯',obtained:s.hasTarget,note:`ได้คะแนนตั้งแต่ ${s.target}/10 ขึ้นไปในรอบที่บันทึก`},
 {title:'เหรียญเกียรติยศเก้าอี้ทำฟัน',icon:'🦷',obtained:s.hardWins.length>0,note:'ระดับขั้นสูงเท่านั้น · ข้อสอบครบ 10 ข้อ · ถูก 10/10'}
 ];
 return `<section class="card vej138-goals" id="vej138-goals"><div class="vej138-head"><h3>🏆 เป้าหมายการเรียนรู้และเหรียญเกียรติยศ</h3><small>รางวัลเพื่อกำลังใจ ไม่ใช่ใบรับรองความสามารถทางคลินิก</small></div><div class="vej138-target"><label for="vej138-target-select">เป้าคะแนนส่วนตัว</label><div class="vej138-target-line"><select id="vej138-target-select" class="field">${[6,7,8,9,10].map(x=>`<option value="${x}" ${x===s.target?'selected':''}>${x}/10 คะแนน</option>`).join('')}</select><span>ทำถึงเป้า <strong>${s.reached}</strong> จาก <strong>${s.total}</strong> รอบ</span></div>${latest?`<p class="subtle">คะแนนล่าสุด ${latest.score}/10 · ${latest.score>=s.target?'ถึงเป้าหมายแล้ว ✅':'ฝึกต่ออีกนิด 📚'}</p>`:'<p class="subtle">ยังไม่มีประวัติคะแนน ทำแบบทบทวนให้ครบ 10 ข้อเพื่อเริ่มสะสมเหรียญค่ะ</p>'}<p class="subtle">เมื่อเปลี่ยนเป้าหมาย ระบบจะนับรอบที่ผ่านมาใหม่ตามเป้าหมายปัจจุบัน โดยไม่แก้คะแนนเดิม</p></div><div class="vej138-medals">${honors.map((m,i)=>`<div class="vej138-medal ${m.obtained?'earned':'locked'}"><span class="vej138-emblem" aria-hidden="true">${i===2?'🏅':m.icon}</span><div><strong>${esc(m.title)}</strong><small>${esc(m.note)}</small><b>${m.obtained?'✅ ได้รับแล้ว':'🔒 ยังไม่ปลดล็อก'}</b></div></div>`).join('')}</div>${s.hardWins.length?`<p class="vej138-hardwin">🎖️ ปลดล็อกเหรียญเก้าอี้ทำฟันจากข้อสอบขั้นสูงเต็ม 10/10 แล้ว ${s.hardWins.length} รอบ</p>`:'<p class="subtle">เหรียญเก้าอี้ทำฟันต้องได้ 10/10 ในโหมด “ขั้นสูง” ที่บันทึกระดับไว้เท่านั้น คะแนนเก่าที่ไม่บันทึกระดับจะไม่ถูกนับเป็นขั้นสูง</p>'}</section><section class="card vej138-category"><h3>🦷 ความก้าวหน้ารายหมวดงานทันตกรรม</h3>${s.categories.length?s.categories.map(x=>`<div class="vej138-row"><strong>${esc(x.category)}</strong><span>ฝึก ${x.count} รอบ · เฉลี่ย ${(x.total/x.count).toFixed(1)}/10 · สูงสุด ${x.top}/10</span></div>`).join(''):'<p class="subtle">ยังไม่มีประวัติการทำข้อสอบที่ระบุหมวดเฉพาะ เริ่มทำแบบทบทวนแบบเลือกหมวดเพื่อดูสถิติค่ะ</p>'}<p class="subtle">แสดงเฉพาะรอบ 10 ข้อที่บันทึกชื่อหมวดไว้ตั้งแต่รุ่น v1.3.8 เป็นต้นไป</p></section>`;
}
function attach(){const m=document.getElementById('main');if(!m||m.dataset.vej138Observer)return;m.dataset.vej138Observer='1';let working=false;const inject=()=>{if(working)return;const section=m.querySelector('.vej133-stats');if(!section||m.querySelector('#vej138-goals'))return;working=true;const slot=document.createElement('div');slot.id='vej138-panel';slot.innerHTML=renderPanel();section.insertAdjacentElement('afterend',slot);working=false;};new MutationObserver(inject).observe(m,{childList:true});inject();}
document.addEventListener('change',e=>{if(e.target.id!=='vej138-target-select')return;const target=Number(e.target.value);if(!Number.isInteger(target)||target<6||target>10)return;try{save({schema:1,target,setAt:new Date().toISOString()});const current=document.getElementById('vej138-panel');if(current)current.innerHTML=renderPanel(); }catch(err){alert('บันทึกเป้าหมายไม่สำเร็จ: '+err.message)}});
window.VEJDANTA_GOALS={key:KEY,validate,load,summary,renderPanel};attach();
})();
