/* VEJDANTA v0.8.0: locally stored review LOG, optional add-on for preview071.html.
   Educational prototype only. No identity verification, no clinical approval. */
(()=>{'use strict';
const KEY='vejdanta-reviews-v080';
const statuses={pending:'รอตรวจทาน',progress:'กำลังตรวจทาน',revision:'ต้องแก้ไข',reviewed:'ผู้ใช้ระบุว่าตรวจทานแล้ว (ยังไม่ยืนยันตัวตน)'};
const ids=new Set((window.VEJDANTA_DB?.DATA||[]).map(d=>d.id));
let records={};
try{const obj=JSON.parse(window.VEJDANTA_LOCAL.storage.getItem(KEY)||'{}');if(obj&&typeof obj==='object'&&!Array.isArray(obj))records=obj;}catch(e){console.warn('VEJDANTA review store unavailable',e)}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const logs=id=>Array.isArray(records[id])?records[id]:[];
const save=()=>{try{window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(records));return true}catch(e){alert('ไม่สามารถบันทึกได้: พื้นที่จัดเก็บอาจเต็มหรือถูกปิด');return false}};
function dl(obj,name){const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function getTool(){const title=document.querySelector('#main .detailtitle')?.textContent?.trim();if(!title)return null;return (window.VEJDANTA_DB?.DATA||[]).find(d=>d.en===title)||null}
function paint(){
 const main=document.getElementById('main'),tool=getTool();if(!main||!tool||main.querySelector('#v80-review'))return;
 const anchor=[...main.querySelectorAll('section.guide')].find(el=>el.querySelector('h3')?.textContent.includes('สถานะเอกสารและการตรวจทาน'));
 if(!anchor)return;
 const id=tool.id, history=logs(id), latest=history.at(-1);
 const box=document.createElement('section');box.className='guide';box.id='v80-review';
 box.style.cssText='border:1px solid #cce6fc;border-radius:16px;background:#f4fbff;padding:16px;margin:15px 0';
 box.innerHTML=`<h3>🩺 บันทึกผู้ตรวจทาน · v0.8</h3><p class="subtle">${esc(tool.en)} · ประวัติ ${history.length} รายการ · ${esc(latest?statuses[latest.status]||statuses.pending:statuses.pending)}</p>
 <p class="subtle">ต้นแบบเฉพาะเครื่องนี้ ข้อมูลเก็บในเบราว์เซอร์ ไม่ใช่การรับรองโดยคลินิกหรือยืนยันตัวตนผู้ตรวจ</p>
 <form id="v80-form" autocomplete="off">
 <label class="fieldlabel" for="v80-name">ชื่อผู้ตรวจทาน</label><input class="field" id="v80-name" maxlength="100" required placeholder="ชื่อ-นามสกุล (เฉพาะผู้ยินยอม)">
 <label class="fieldlabel" for="v80-role">บทบาท</label><select class="field" id="v80-role" required><option value="ทันตแพทย์">ทันตแพทย์</option><option value="ผู้ช่วยทันตแพทย์">ผู้ช่วยทันตแพทย์</option><option value="ผู้เชี่ยวชาญเฉพาะทาง">ผู้เชี่ยวชาญเฉพาะทาง</option><option value="อื่น ๆ">อื่น ๆ</option></select>
 <label class="fieldlabel" for="v80-date">วันที่ตรวจทาน</label><input class="field" id="v80-date" type="date" required>
 <label class="fieldlabel" for="v80-status">สถานะ</label><select class="field" id="v80-status">${Object.entries(statuses).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
 <label class="fieldlabel" for="v80-note">หมายเหตุ</label><textarea class="field" id="v80-note" maxlength="1000" rows="3" placeholder="ผลตรวจ ความคลาดเคลื่อน หรือแหล่งอ้างอิงที่ต้องเพิ่มเติม"></textarea>
 <div class="actions" style="margin-top:12px"><button type="submit" class="btn">💾 บันทึกประวัติ</button><button type="button" class="btn white" id="v80-export">⬇ สำรองประวัติ JSON</button><button type="button" class="btn white" id="v80-import-button">⬆ นำเข้า JSON</button></div><input type="file" accept=".json,application/json" id="v80-import" hidden>
 </form><div class="subtle" style="margin-top:12px">บันทึกย้อนหลัง (ใหม่สุดก่อน)</div><div id="v80-log">${history.length?history.slice().reverse().slice(0,10).map(r=>`<div style="border-top:1px solid #d3e9fb;padding:9px 0;font-size:12px"><strong>${esc(statuses[r.status]||'ไม่ทราบสถานะ')}</strong> · ${esc(r.reviewDate)}<div>${esc(r.reviewer)} (${esc(r.role)})</div>${r.note?`<div>${esc(r.note)}</div>`:''}<div class="subtle">บันทึก: ${esc(r.recordedAt)}</div></div>`).join(''):'<p class="subtle">ยังไม่มีประวัติ</p>'}</div>`;
 anchor.before(box);
 const form=box.querySelector('#v80-form');form.querySelector('#v80-date').value=new Date().toLocaleDateString('en-CA');
 form.addEventListener('submit',e=>{e.preventDefault();const name=form.querySelector('#v80-name').value.trim(),role=form.querySelector('#v80-role').value,reviewDate=form.querySelector('#v80-date').value,status=form.querySelector('#v80-status').value,note=form.querySelector('#v80-note').value.trim();if(!name||!/^\d{4}-\d{2}-\d{2}$/.test(reviewDate)||!statuses[status])return alert('กรอกข้อมูลให้ครบ');if(!confirm('บันทึกประวัติลงในเบราว์เซอร์นี้? ข้อมูลนี้ไม่ใช่การรับรองทางคลินิก'))return;const next={...records,[id]:[...logs(id),{reviewer:name.slice(0,100),role,reviewDate,status,note:note.slice(0,1000),recordedAt:new Date().toISOString()}]};records=next;if(save()){box.remove();paint()}});
 box.querySelector('#v80-export').addEventListener('click',()=>dl({format:'VEJDANTA_REVIEW_BACKUP',schemaVersion:1,exportedAt:new Date().toISOString(),records},'vejdanta-review-backup.json'));
 box.querySelector('#v80-import-button').addEventListener('click',()=>box.querySelector('#v80-import').click());
 box.querySelector('#v80-import').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>1024*1024)return alert('ไฟล์ใหญ่เกิน 1 MB');try{const obj=JSON.parse(await file.text());if(obj.format!=='VEJDANTA_REVIEW_BACKUP'||obj.schemaVersion!==1||!obj.records||typeof obj.records!=='object'||Array.isArray(obj.records))throw Error('ชนิดไฟล์ไม่ถูกต้อง');const clean={};for(const [k,v] of Object.entries(obj.records)){if(!ids.has(k)||!Array.isArray(v)||v.length>500)throw Error('พบข้อมูลเครื่องมือหรือประวัติที่ไม่ถูกต้อง');clean[k]=v.map(r=>{if(!r||typeof r!=='object'||typeof r.reviewer!=='string'||r.reviewer.length>100||typeof r.role!=='string'||r.role.length>100||!/^\d{4}-\d{2}-\d{2}$/.test(r.reviewDate)||!statuses[r.status]||typeof r.note!=='string'||r.note.length>1000||typeof r.recordedAt!=='string')throw Error('รูปแบบประวัติไม่ถูกต้อง');return {reviewer:r.reviewer,role:r.role,reviewDate:r.reviewDate,status:r.status,note:r.note,recordedAt:r.recordedAt}})}if(!confirm('นำเข้าประวัติผู้ตรวจทานและแทนที่ข้อมูลการตรวจทานเดิมทั้งหมด? รายการโปรดจะไม่เปลี่ยน'))return;records=clean;if(save()){box.remove();paint()}}catch(err){alert('นำเข้าไม่สำเร็จ: '+err.message)}finally{e.target.value=''}});
}
// Existing app re-renders #main on navigation; observer adds one form without changing application logic.
let active=false;const main=document.getElementById('main');if(main){new MutationObserver(()=>{if(active)return;active=true;try{paint()}finally{active=false}}).observe(main,{childList:true,subtree:false});paint()}
})();
