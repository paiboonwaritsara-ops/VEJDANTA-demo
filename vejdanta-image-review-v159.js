/* VEJDANTA v1.2.8: local-only image metadata review, not professional/clinical certification. */
(()=>{'use strict';
const KEY='vejdanta-image-review-v128', imageAPI=window.VEJDANTA_IMAGES, catalog=window.VEJDANTA_DB?.DATA||[];
if(!imageAPI||!catalog.length)return;
const ids=new Set(catalog.map(x=>x.id));
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const states={pending:'รอตรวจทาน',changes:'ต้องแก้ไข',checked:'ตรวจข้อมูลภาพแล้ว (ภายในระบบ)'};
const blank=()=>({schema:1,items:{},history:[]});
function fingerprint(im){ // Source-dependent checksum. Never considered cryptographic evidence.
 const text=[im.kind,im.caption,im.source,im.width,im.height,im.data].join('|');
 let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16);
}
function validate(db){
 if(!obj(db)||db.schema!==1||!obj(db.items)||!Array.isArray(db.history)||db.history.length>1200||Object.keys(db.items).length>300)throw Error('ทะเบียนตรวจทานภาพไม่ถูกต้อง');
 let count=0;
 const recordValid=(r)=>obj(r)&&['pending','changes','checked'].includes(r.status)&&typeof r.reviewer==='string'&&r.reviewer.length<=80&&typeof r.note==='string'&&r.note.length<=1000&&typeof r.at==='string'&&r.at.length<=50&&typeof r.fingerprint==='string'&&/^[a-f0-9]{1,8}$/i.test(r.fingerprint);
 for(const [toolId, entries] of Object.entries(db.items)){
  if(!ids.has(toolId)||!obj(entries)||Object.keys(entries).length>15)throw Error('รหัสเครื่องมือหรือภาพไม่ถูกต้อง');
  for(const [imageId,r] of Object.entries(entries)){
   if(!/^img-[a-z0-9-]{8,80}$/i.test(imageId)||!recordValid(r))throw Error('รายการตรวจทานภาพไม่ถูกต้อง');count++;
  }
 }
 for(const h of db.history){if(!obj(h)||!ids.has(h.toolId)||!/^img-[a-z0-9-]{8,80}$/i.test(h.imageId)||!recordValid(h.record))throw Error('ประวัติการตรวจทานภาพไม่ถูกต้อง');}
 if(JSON.stringify(db).length>550000)throw Error('ทะเบียนตรวจทานภาพใหญ่เกินกำหนด');
 return [count,db.history.length];
}
function read(){let raw=window.VEJDANTA_LOCAL.storage.getItem(KEY),data=raw?JSON.parse(raw):blank();validate(data);return data;}
function write(db){validate(db);window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(db));}
function getImages(){return imageAPI.read().items;}
function currentState(image,record){if(!record||record.fingerprint!==fingerprint(image))return 'pending';return record.status;}
function renderTool(id){const host=document.getElementById('v128-image-review-tool');if(!host||!ids.has(id))return;
 let db,images;try{db=read();images=getImages()[id]||[];}catch(e){host.innerHTML='<p class="v128-error">อ่านข้อมูลตรวจทานภาพไม่ได้: '+safe(e.message)+'</p>';return;}
 host.innerHTML=`<section class="v128-tool"><h3>🛡️ ตรวจทานข้อมูลภาพ · v1.2.8</h3><p class="v128-muted">การตรวจทานนี้เป็นเพียงบันทึกภายในแอป ไม่ใช่การรับรองภาพหรือเครื่องมือทางคลินิก</p>${images.map(image=>{const r=db.items[id]?.[image.id],state=currentState(image,r),changed=!!r&&r.fingerprint!==fingerprint(image);return `<div class="v128-image-row"><div><strong>${safe(image.caption||'ภาพไม่มีคำบรรยาย')}</strong><small>${image.kind==='demo'?'DEMO':'ภาพจริง (ยังไม่รับรอง)'} · ${states[state]}${changed?' · เนื้อหาภาพเปลี่ยน ต้องตรวจใหม่':''}</small></div><button class="btn white small" data-v128-review="${safe(image.id)}" data-v128-tool="${safe(id)}">ตรวจทานภาพ</button></div>`;}).join('')||'<p class="v128-muted">ยังไม่มีภาพให้ตรวจทาน</p>'}<div id="v128-form-space"></div><details class="v128-hist"><summary>ประวัติตรวจทานภาพ (${db.history.filter(h=>h.toolId===id).length})</summary>${db.history.filter(h=>h.toolId===id).slice(-25).reverse().map(h=>`<div><small>${safe(h.record.at)} · ${safe(h.imageId)} · ${safe(states[h.record.status])} · ${safe(h.record.reviewer)} · ${safe(h.record.note)}</small></div>`).join('')||'<p class="v128-muted">ยังไม่มีประวัติ</p>'}</details></section>`;
}
function showForm(toolId,imageId){const spot=document.getElementById('v128-form-space');if(!spot)return;let images,db;try{images=getImages()[toolId]||[];db=read();}catch(e){alert(e.message);return;}
 const img=images.find(x=>x.id===imageId);if(!img)return;const prev=db.items[toolId]?.[imageId],valid=prev&&prev.fingerprint===fingerprint(img);const status=valid?prev.status:'pending';
 spot.innerHTML=`<form id="v128-form" data-tool="${safe(toolId)}" data-image="${safe(imageId)}"><h4>📝 ตรวจทานภาพ: ${safe(img.caption||'ไม่มีคำบรรยาย')}</h4><label>สถานะการตรวจทาน<select id="v128-status">${Object.entries(states).map(([v,label])=>`<option value="${v}" ${v===status?'selected':''}>${label}</option>`).join('')}</select></label><label>ชื่อผู้บันทึกผล (ไม่ใช่การยืนยันตัวตน)</label><input id="v128-reviewer" maxlength="80" required value="${safe(valid?prev.reviewer:'')}"><label>ข้อเสนอแนะ / รายการที่ตรวจสอบ</label><textarea id="v128-note" maxlength="1000" rows="3" placeholder="เช่น ตรวจคำบรรยายและแหล่งที่มาแล้ว">${safe(valid?prev.note:'')}</textarea><p class="v128-muted">สถานะ “ตรวจข้อมูลภาพแล้ว” เป็นการบันทึกตรวจทานภายในเท่านั้น ห้ามใช้เป็นหลักฐานความถูกต้องทางคลินิก</p><div class="actions"><button class="btn" type="submit">💾 บันทึกผลตรวจทาน</button><button type="button" id="v128-cancel" class="btn white">ยกเลิก</button></div><p class="v128-error" id="v128-error" role="alert"></p></form>`;
 spot.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function summary(){let images,db;try{images=getImages();db=read();}catch(e){return {error:e.message};}
 const rows=catalog.map(tool=>{const arr=images[tool.id]||[];const count={pending:0,changes:0,checked:0};arr.forEach(im=>count[currentState(im,db.items[tool.id]?.[im.id])]++);return {tool,arr,count};});
 return {rows,active:rows.reduce((a,r)=>a+r.arr.length,0),waiting:rows.reduce((a,r)=>a+r.count.pending,0),changes:rows.reduce((a,r)=>a+r.count.changes,0),checked:rows.reduce((a,r)=>a+r.count.checked,0)};
}
let cat='all',filter='all',page=0;const PER=8;
function drawCenter(){const el=document.getElementById('v128-review-center');if(!el)return;const x=summary();if(x.error){el.innerHTML='<div class="v128-tool v128-error">อ่านทะเบียนภาพไม่สำเร็จ: '+safe(x.error)+'</div>';return;}
 const primary=d=>(Array.isArray(d.cats)?d.cats:[])[0]||'other';
 const cats=[...new Set(catalog.map(primary))];
 const visible=x.rows.filter(r=>r.arr.length&&(cat==='all'||r.tool.cats?.includes(cat))&&(filter==='all'||r.count[filter]>0));
 const pages=Math.max(1,Math.ceil(visible.length/PER));page=Math.max(0,Math.min(page,pages-1));
 el.innerHTML=`<section class="v128-tool"><h3>🛡️ คิวตรวจทานข้อมูลภาพ · v1.2.8</h3><p class="v128-muted">ตรวจเฉพาะภาพที่เพิ่มไว้ในเบราว์เซอร์นี้ ไม่ใช่การรับรองทางคลินิก</p><div class="v128-stats"><span>ทั้งหมด <strong>${x.active}</strong></span><span>รอตรวจ <strong>${x.waiting}</strong></span><span>ต้องแก้ไข <strong>${x.changes}</strong></span><span>ตรวจข้อมูลแล้ว <strong>${x.checked}</strong></span></div><div class="v128-controls"><label>หมวด<select id="v128-cat"><option value="all">ทุกหมวด</option>${cats.map(c=>`<option value="${safe(c)}" ${cat===c?'selected':''}>${safe(c)}</option>`).join('')}</select></label><label>สถานะ<select id="v128-filter">${[['all','ทุกสถานะ'],['pending','รอตรวจทาน'],['changes','ต้องแก้ไข'],['checked','ตรวจข้อมูลภาพแล้ว']].map(([v,t])=>`<option value="${v}" ${v===filter?'selected':''}>${t}</option>`).join('')}</select></label></div><p class="v128-muted">พบ ${visible.length} เครื่องมือที่มีภาพ · หน้า ${page+1}/${pages} · แสดงสูงสุด 8 รายการ</p>${visible.slice(page*PER,(page+1)*PER).map(r=>`<div class="v128-image-row"><div><strong>${safe(r.tool.en)}</strong><small>${safe(r.tool.th)} · รอตรวจ ${r.count.pending} · ต้องแก้ไข ${r.count.changes} · ตรวจแล้ว ${r.count.checked}</small></div><button type="button" class="btn white small" data-act="detail" data-id="${safe(r.tool.id)}">เปิดเครื่องมือ →</button></div>`).join('')||'<p class="v128-muted">ไม่พบเครื่องมือที่มีภาพตามเงื่อนไข</p>'}<nav class="v128-pager"><button type="button" data-v128-page="-1" ${!page?'disabled':''}>← ก่อนหน้า</button><span>${page+1}/${pages}</span><button type="button" data-v128-page="1" ${page>=pages-1?'disabled':''}>ถัดไป →</button></nav></section>`;
}
function mount(){const main=document.getElementById('main'),anchor=main?.querySelector('#v127-readiness');if(anchor&&!document.getElementById('v128-review-center')){let el=document.createElement('div');el.id='v128-review-center';anchor.after(el);drawCenter();}}
const main=document.getElementById('main');if(main){new MutationObserver(mount).observe(main,{childList:true,subtree:false});mount();}
document.addEventListener('click',e=>{const button=e.target.closest('button');if(!button)return;
 if(button.dataset.v128Review)showForm(button.dataset.v128Tool,button.dataset.v128Review);
 if(button.id==='v128-cancel')document.getElementById('v128-form-space')?.replaceChildren();
 if(button.dataset.v128Page){page+=Number(button.dataset.v128Page);drawCenter();}
});
document.addEventListener('change',e=>{if(e.target.id==='v128-cat'){cat=e.target.value;page=0;drawCenter();}if(e.target.id==='v128-filter'){filter=e.target.value;page=0;drawCenter();}});
document.addEventListener('submit',e=>{if(e.target.id!=='v128-form')return;e.preventDefault();const form=e.target,toolId=form.dataset.tool,imageId=form.dataset.image,err=document.getElementById('v128-error');
 const status=document.getElementById('v128-status').value,reviewer=document.getElementById('v128-reviewer').value.trim(),note=document.getElementById('v128-note').value.trim();
 if(!states[status]||!reviewer||reviewer.length>80||note.length>1000){err.textContent='โปรดระบุชื่อผู้บันทึก และตรวจความยาวข้อความ';return;}
 try{const im=(getImages()[toolId]||[]).find(x=>x.id===imageId);if(!im)throw Error('ไม่พบภาพนี้ในทะเบียน');let db=read();db.items[toolId]??={};let record={status,reviewer,note,at:new Date().toISOString(),fingerprint:fingerprint(im)};db.items[toolId][imageId]=record;db.history.push({toolId,imageId,record:{...record}});write(db);renderTool(toolId);}catch(ex){err.textContent='บันทึกไม่สำเร็จ: '+ex.message;}
});
const css=document.createElement('style');css.textContent=`.v128-tool{background:#f6fbff;border:1px solid #bcdcf5;border-radius:17px;padding:15px;margin:14px 0;color:#17446d}.v128-tool h3{font-size:17px;margin:0 0 7px}.v128-muted{font-size:12px;line-height:1.7;color:#55758d}.v128-image-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px;border:1px solid #d4e5f5;background:white;border-radius:10px;margin:8px 0}.v128-image-row strong,.v128-image-row small{display:block}.v128-image-row small{color:#5b7289;margin-top:4px}.v128-tool form{background:white;padding:14px;border:1px solid #d3e5f3;border-radius:12px;margin-top:12px}.v128-tool form label{display:block;font-weight:600;font-size:13px;margin:12px 0}.v128-tool input,.v128-tool textarea,.v128-tool select{display:block;box-sizing:border-box;width:100%;margin-top:6px;border:1px solid #b5d4ea;border-radius:9px;padding:10px;background:#fff;color:#17446d}.v128-hist{margin-top:12px}.v128-hist div{padding:9px;border-bottom:1px solid #dce9f5;overflow-wrap:anywhere}.v128-error{color:#ad2340}.v128-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:12px 0}.v128-stats span{background:white;border:1px solid #d4e5f5;padding:11px;border-radius:9px;font-size:12px}.v128-stats strong{font-size:20px;color:#0864a2}.v128-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}.v128-controls label{font-size:12px;font-weight:600}.v128-controls select{margin-top:5px}.v128-pager{display:flex;gap:12px;justify-content:center;align-items:center;margin-top:12px}.v128-pager button{border-radius:9px;border:1px solid #b5d5ed;background:white;color:#185a92;padding:9px}.v128-pager button:disabled{opacity:.4}`;document.head.appendChild(css);
window.VEJDANTA_IMAGE_REVIEW={key:KEY,read,validate,renderTool,fingerprint,summary};
})();
