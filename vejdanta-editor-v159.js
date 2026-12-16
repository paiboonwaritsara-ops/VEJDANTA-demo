/* VEJDANTA v1.2.4: editorial drafts stored locally, separate from source catalog.
   Drafts / editorial status do NOT indicate clinical verification. */
(()=>{'use strict';
const KEY='vejdanta-editor-v124',MAX_HISTORY=3000;
const catalog=new Set((window.VEJDANTA_DB?.DATA||[]).map(x=>x.id));
const fields=['overview','appearance','usage','care','cautions','sources','editorNote'];
const labels={overview:'คำอธิบายประกอบ',appearance:'ลักษณะ / ส่วนประกอบ',usage:'การใช้งานทั่วไป',care:'การดูแลรักษา (ไม่ใช่คำสั่งฆ่าเชื้อเฉพาะรุ่น)',cautions:'ข้อควรระวัง',sources:'บันทึกแหล่งที่มาเพื่อค้นต่อ',editorNote:'หมายเหตุบรรณาธิการ'};
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const clean=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const empty=()=>({schema:1,items:{},history:[]});
const statuses=['draft','pending-review'];
const statusName=x=>x==='pending-review'?'รอตรวจทาน':'ฉบับร่าง';
function validate(db){
 if(!isObj(db)||db.schema!==1||!isObj(db.items)||!Array.isArray(db.history)||db.history.length>MAX_HISTORY||Object.keys(db.items).length>300)throw Error('รูปแบบข้อมูลบรรณาธิการผิด');
 let count=0;
 for(const [id,x] of Object.entries(db.items)){
  if(!catalog.has(id)||!isObj(x)||!statuses.includes(x.status)||typeof x.updatedAt!=='string'||x.updatedAt.length>60||typeof x.revision!=='number'||!Number.isSafeInteger(x.revision)||x.revision<1||x.revision>1000000)throw Error('รายการฉบับร่างไม่ถูกต้อง');
  for(const k of fields)if(typeof x[k]!=='string'||x[k].length>3000)throw Error('ช่องเนื้อหาไม่ถูกต้อง: '+k);
  count++;
 }
 for(const h of db.history){
  if(!isObj(h)||!catalog.has(h.toolId)||typeof h.at!=='string'||h.at.length>60||!statuses.includes(h.status)||!Number.isSafeInteger(h.revision)||h.revision<1||h.revision>1000000||!isObj(h.snapshot))throw Error('ประวัติบรรณาธิการไม่ถูกต้อง');
  for(const k of fields)if(typeof h.snapshot[k]!=='string'||h.snapshot[k].length>3000)throw Error('ประวัติบรรณาธิการมีข้อความผิด');
 }
 return count;
}
function read(){const raw=window.VEJDANTA_LOCAL.storage.getItem(KEY);const db=raw?JSON.parse(raw):empty();validate(db);return db;}
function write(db){validate(db);window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(db));}
let edit=false;
function panel(){const slot=document.getElementById('v124-editor-slot');if(!slot)return;const id=slot.dataset.toolId;if(!catalog.has(id))return;
 let db;try{db=read()}catch(e){slot.innerHTML='<section class="v124-card v124-err">เปิดฉบับร่างไม่ได้: '+clean(e.message)+' กรุณาสำรองข้อมูลและตรวจไฟล์ก่อน</section>';return;}
 const x=db.items[id];const history=db.history.filter(h=>h.toolId===id).slice(-20).reverse();
 const content=x?fields.filter(k=>x[k]).map(k=>`<div class="v124-field-display"><h4>${clean(labels[k])}</h4><p>${clean(x[k]).replace(/\n/g,'<br>')}</p></div>`).join(''):'<p class="subtle">ยังไม่มีฉบับร่างสำหรับเครื่องมือนี้</p>';
 slot.innerHTML=`<section class="v124-card"><div class="v124-head"><div><h3>✍️ บรรณาธิการเนื้อหาสารานุกรม</h3><p class="subtle">ข้อมูลเสริมที่บันทึกในเบราว์เซอร์นี้ · แยกจากต้นฉบับที่มากับแอป</p></div><span class="v124-chip">${x?statusName(x.status):'ยังไม่มีฉบับร่าง'}</span></div><div class="v124-notice">⚠️ ทุกข้อความเป็นฉบับร่างเพื่อการศึกษา ยังไม่ผ่านการรับรองทางคลินิก ห้ามใส่ข้อมูลผู้ป่วย และให้ตรวจสอบเอกสารต้นฉบับ/IFU ก่อนนำไปใช้จริง</div><div id="v124-content">${content}</div><div class="v124-meta">${x?'แก้ไขล่าสุด: '+clean(new Date(x.updatedAt).toLocaleString('th-TH'))+' · ฉบับ '+x.revision:''}</div><div class="actions"><button type="button" class="btn white small" id="v124-edit">${x?'✎ แก้ไขฉบับร่าง':'＋ เขียนฉบับร่าง'}</button></div><div id="v124-form-slot"></div><details class="v124-history"><summary>🕘 ประวัติบรรณาธิการ (${history.length}${db.history.filter(h=>h.toolId===id).length>20?'+':''})</summary>${history.length?`<ol>${history.map(h=>`<li><strong>ฉบับ ${h.revision}</strong> · ${clean(statusName(h.status))} · ${clean(new Date(h.at).toLocaleString('th-TH'))}<details><summary>ดูข้อความฉบับนี้</summary>${fields.filter(k=>h.snapshot[k]).map(k=>`<div><b>${clean(labels[k])}</b><p>${clean(h.snapshot[k]).replace(/\n/g,'<br>')}</p></div>`).join('')||'<p>ไม่มีเนื้อหา</p>'}</details></li>`).join('')}</ol>`:'<p class="subtle">ยังไม่มีประวัติ</p>'}</details></section>`;
 if(edit)form();
}
function form(){const slot=document.getElementById('v124-form-slot');if(!slot)return;const tool=document.getElementById('v124-editor-slot').dataset.toolId;let x;try{x=read().items[tool]}catch(e){alert(e.message);return;}
 slot.innerHTML=`<form id="v124-form"><h4>📝 แก้ไขข้อความประกอบ (ฉบับร่าง)</h4><label for="v124-status">สถานะงานบรรณาธิการ</label><select id="v124-status" name="status" class="field"><option value="draft" ${!x||x.status==='draft'?'selected':''}>ฉบับร่าง</option><option value="pending-review" ${x?.status==='pending-review'?'selected':''}>รอตรวจทาน</option></select>${fields.map(k=>`<label for="v124-${k}">${clean(labels[k])}</label><textarea class="field" id="v124-${k}" name="${k}" maxlength="3000" rows="3" placeholder="ข้อมูลเพื่อการศึกษา รอตรวจสอบกับแหล่งที่มา">${clean(x?.[k]||'')}</textarea>`).join('')}<div class="actions"><button class="btn" type="submit">💾 บันทึกฉบับร่าง</button><button class="btn white" type="button" id="v124-cancel">ยกเลิก</button></div><p class="v124-error" id="v124-error" role="alert"></p></form>`;
}
function save(formEl){const holder=document.getElementById('v124-editor-slot');if(!holder)return;const id=holder.dataset.toolId;const fd=new FormData(formEl);const x=Object.fromEntries(fields.map(k=>[k,String(fd.get(k)||'').trim()]));const status=String(fd.get('status')||'');const err=document.getElementById('v124-error');
 if(!statuses.includes(status)){err.textContent='สถานะไม่ถูกต้อง';return;}
 if(fields.some(k=>x[k].length>3000)){err.textContent='ข้อความยาวเกินกำหนด';return;}
 if(!fields.some(k=>x[k])){err.textContent='กรุณากรอกเนื้อหาอย่างน้อยหนึ่งช่อง';return;}
 try{const db=read(),revision=(db.items[id]?.revision||0)+1;const obj={...x,status,revision,updatedAt:new Date().toISOString()};db.items[id]=obj;db.history.push({toolId:id,revision,at:obj.updatedAt,status,snapshot:{...x}});if(db.history.length>MAX_HISTORY)db.history=db.history.slice(-MAX_HISTORY);write(db);edit=false;panel();}catch(e){err.textContent='บันทึกไม่สำเร็จ: '+e.message;}
}
const css=document.createElement('style');css.textContent=`.v124-card{margin:18px 0;padding:18px;border:1px solid #b7d9f6;border-radius:18px;background:#f8fcff;color:#123f69}.v124-head{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.v124-head h3{margin:0 0 6px}.v124-chip{background:#e4f1ff;border-radius:50px;padding:7px 12px;font-size:12px;color:#2168a0;height:max-content}.v124-notice{background:#fff7e8;border-radius:10px;padding:12px;line-height:1.7;margin:12px 0;font-size:13px}.v124-field-display{background:#fff;border:1px solid #e2eef8;padding:12px;border-radius:12px;margin:8px 0;overflow-wrap:anywhere}.v124-field-display h4{margin:0 0 6px}.v124-field-display p{white-space:normal;line-height:1.75;margin:0}.v124-meta{font-size:12px;color:#567a99;margin:10px 0}.v124-card label{display:block;font-weight:600;font-size:13px;margin:12px 0 5px}.v124-card textarea{display:block;width:100%;min-height:75px;resize:vertical;box-sizing:border-box;padding:10px;line-height:1.6}.v124-card select{width:100%;padding:10px}.v124-history{border-top:1px solid #d9ebfa;margin-top:17px;padding-top:10px;font-size:13px}.v124-history summary{cursor:pointer}.v124-history li{margin:10px 0}.v124-history p{white-space:pre-wrap;overflow-wrap:anywhere}.v124-error,.v124-err{color:#ad2435}`;document.head.appendChild(css);
const main=document.getElementById('main');if(main){new MutationObserver(()=>{if(document.getElementById('v124-editor-slot')){edit=false;panel();}}).observe(main,{childList:true,subtree:false});panel();}
document.addEventListener('click',e=>{const id=e.target.closest('button')?.id;if(id==='v124-edit'){edit=true;form();document.getElementById('v124-form')?.scrollIntoView({block:'nearest',behavior:'smooth'});}else if(id==='v124-cancel'){edit=false;document.getElementById('v124-form-slot')?.replaceChildren();}});
document.addEventListener('submit',e=>{if(e.target.id==='v124-form'){e.preventDefault();save(e.target);}});
window.VEJDANTA_EDITOR={key:KEY,read,validate};
})();
