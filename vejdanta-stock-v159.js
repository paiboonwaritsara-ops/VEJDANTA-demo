/* VEJDANTA v0.8.6: expanded inventory module. Local-only demo, not a clinical supply-management system. */
(()=>{'use strict';
const KEY='vejdanta-stock-v081';
const DATA=window.VEJDANTA_DB?.DATA||[];
const toolIds=new Set(DATA.map(x=>x.id));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const digits=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000;
const isNumText=x=>/^\d+$/.test(String(x));
const units=['ชิ้น','ด้าม','กล่อง','แพ็ก','ชุด','หลอด','ซอง','ขวด','ตลับ','ม้วน','คู่','ชิ้น/ซอง'];
const requiredStar='<span aria-hidden="true" style="color:#cf2337;font-weight:900;margin-left:4px">*</span>';
const FILE_SIZES=['08','10','15','20','25','30','35','40','45','50','55','60','70','80'];
let data={variants:[],events:[]};
try{const s=JSON.parse(window.VEJDANTA_LOCAL.storage.getItem(KEY)||'null');if(s&&Array.isArray(s.variants)&&Array.isArray(s.events))data=s}catch(e){console.warn('VEJDANTA stock read failed',e)}
function persist(next){try{window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(next));data=next;return true}catch(e){alert('ไม่สามารถบันทึกสต๊อกได้ กรุณาตรวจพื้นที่เก็บข้อมูลเบราว์เซอร์');return false}}
function localDownload(obj,name){const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function toolNow(){const name=document.querySelector('#main .detailtitle')?.textContent?.trim();return DATA.find(d=>d.en===name)||null}
function validLength(s){return s===''||(/^\d+(?:\.\d{1,2})?$/.test(s)&&Number(s)>0&&Number(s)<=1000)}
function keyOf(v){return [v.toolId,v.iso.toLowerCase(),v.length,v.unit,v.location.toLowerCase(),v.lot.toLowerCase()].join('|')}
function validate(obj){
 if(!obj||obj.format!=='VEJDANTA_STOCK_BACKUP'||obj.schemaVersion!==1||!Array.isArray(obj.variants)||!Array.isArray(obj.events))throw Error('ไม่ใช่ไฟล์สต๊อก VEJDANTA ที่รองรับ');
 if(obj.variants.length>3000||obj.events.length>20000)throw Error('ไฟล์มีข้อมูลมากเกินขอบเขตเดโม');
 const seen=new Set(),ids=new Set();
 const variants=obj.variants.map(v=>{
 if(!v||typeof v!=='object'||typeof v.id!=='string'||!/^stk-[a-z0-9-]{8,80}$/i.test(v.id)||ids.has(v.id)||!toolIds.has(v.toolId)||typeof v.iso!=='string'||v.iso.length>30||typeof v.length!=='string'||!validLength(v.length)||!units.includes(v.unit)||typeof v.location!=='string'||v.location.length>80||typeof v.lot!=='string'||v.lot.length>80||!digits(v.qty)||!digits(v.minimum)||typeof v.updatedAt!=='string'||v.updatedAt.length>50)throw Error('พบรายการสต๊อกผิดรูปแบบ');
 ids.add(v.id);const k=keyOf(v);if(seen.has(k))throw Error('มีรายการชนิดและขนาดซ้ำกัน');seen.add(k);
 return {id:v.id,toolId:v.toolId,iso:v.iso,length:v.length,unit:v.unit,location:v.location,lot:v.lot,qty:v.qty,minimum:v.minimum,updatedAt:v.updatedAt};
 });
 const events=obj.events.map(e=>{if(!e||!ids.has(e.variantId)||!['count','in','out'].includes(e.action)||!Number.isSafeInteger(e.change)||Math.abs(e.change)>1000000||!digits(e.before)||!digits(e.after)||e.after-e.before!==e.change||typeof e.when!=='string'||e.when.length>50||typeof e.note!=='string'||e.note.length>200)throw Error('ประวัติปรับยอดไม่ถูกต้อง');return {variantId:e.variantId,action:e.action,change:e.change,before:e.before,after:e.after,when:e.when,note:e.note}});
 return {variants,events};
}
function inventoryFor(id){return data.variants.filter(v=>v.toolId===id).sort((a,b)=>a.iso.localeCompare(b.iso,undefined,{numeric:true})||a.length.localeCompare(b.length,undefined,{numeric:true}))}
function fileTool(id){return /^(kfile|hfile)$/i.test(id)}
function formHtml(tool){
 const file=fileTool(tool.id);
 return `<section class="guide" id="v81-stock" style="background:#f3faff;border:1px solid #cce6fa;border-radius:17px;padding:16px;margin:15px 0">
 <h3>📦 สต๊อกเครื่องมือในคลินิก · v0.8.6</h3>
 <p class="subtle">${esc(tool.en)} · บันทึกแยกตามเบอร์ ความยาว หน่วย และจุดเก็บ · เฉพาะเบราว์เซอร์นี้</p>
 <p class="subtle">⚠️ จำนวนเป็นข้อมูลที่ผู้ใช้กรอกเอง ยังไม่เชื่อมสต๊อกจริงหรือระบบตรวจสอบวันหมดอายุ ห้ามใส่ข้อมูลผู้ป่วย</p>
 <div id="v81-rows"></div><hr class="thin"><h4>📝 บันทึกจำนวนที่ตรวจนับ</h4>
 <p style="font-size:12px;color:#a42a38">${requiredStar} ช่องที่ต้องกรอกก่อนบันทึก</p>
 <form id="v81-form" autocomplete="off">
 ${file?`<label class="fieldlabel" for="v82-file-preset">เลือกเบอร์ไฟล์ ISO (ตัวช่วยเลือก ไม่บังคับ)</label><select class="field" id="v82-file-preset"><option value="">เลือกเบอร์ หรือพิมพ์เองด้านล่าง</option>${FILE_SIZES.map(s=>`<option value="ISO ${s}">ISO ${s}</option>`).join('')}</select>`:''}
 <label class="fieldlabel" for="v81-iso">${file?'เบอร์ไฟล์ ISO':'เบอร์ / รุ่น / ขนาด (ถ้ามี)'} ${file?requiredStar:''}</label>
 <input id="v81-iso" class="field" name="iso" maxlength="30" ${file?'required':''} placeholder="${file?'เช่น ISO 15':'ระบุเบอร์ / ขนาด (ถ้ามี)'}">
 <label class="fieldlabel" for="v81-length">ความยาว (มม.) ${file?requiredStar:''}</label>
 <input id="v81-length" class="field" name="length" inputmode="decimal" maxlength="8" ${file?'required':''} placeholder="${file?'เช่น 21, 25 หรือ 31':'เว้นว่างได้ถ้าไม่มีความยาว'}">
 <label class="fieldlabel" for="v81-unit">หน่วยนับ ${requiredStar}</label><select id="v81-unit" class="field" name="unit" required>${units.map(u=>`<option value="${u}">${u}</option>`).join('')}</select>
 <label class="fieldlabel">จุดจัดเก็บ (ไม่บังคับ)</label><input class="field" name="location" maxlength="80" placeholder="เช่น ตู้ Endo ช่อง A">
 <label class="fieldlabel">LOT / รุ่น (ไม่บังคับ)</label><input class="field" name="lot" maxlength="80" placeholder="เพื่อแยกล็อต ไม่ใช่ข้อมูลผู้ป่วย">
 <label class="fieldlabel" for="v81-qty">จำนวนที่นับได้ ${requiredStar}</label><input id="v81-qty" class="field" type="number" name="qty" min="0" max="1000000" step="1" required placeholder="เช่น 12">
 <label class="fieldlabel">แจ้งเตือนเมื่อเหลือไม่เกิน (ไม่บังคับ)</label><input class="field" type="number" name="minimum" min="0" max="1000000" step="1" value="0">
 <div class="actions" style="margin-top:12px"><button class="btn" type="submit">💾 บันทึกยอดตรวจนับ</button></div></form>
 <p class="subtle">ต้องมีเบอร์ ISO และความยาวครบสำหรับ K-File/H-File ก่อนบันทึก · ข้อมูลเก่าที่ไม่ครบยังคงอยู่และต้องตรวจแก้ต่างหาก</p></section>`;
}
function markInvalid(field,message){
 if(!field)return false;
 field.setCustomValidity(message);field.setAttribute('aria-invalid','true');field.style.borderColor='#d32d44';
 field.reportValidity();field.focus();return false;
}
function clearInvalid(form){form.querySelectorAll('input,select').forEach(el=>{el.setCustomValidity('');el.removeAttribute('aria-invalid');el.style.borderColor=''})}
function validateStockForm(form,id){
 clearInvalid(form);
 const iso=form.elements.iso, length=form.elements.namedItem('length'),qty=form.elements.qty;
 if(fileTool(id)){
  if(!iso.value.trim())return markInvalid(iso,'กรุณาระบุเบอร์ ISO ของ K-File/H-File');
  if(!/^ISO\s*(?:0?[8-9]|[1-7]\d|80)$/i.test(iso.value.trim()))return markInvalid(iso,'กรุณาใส่เบอร์ ISO 08–80 เช่น ISO 15');
  if(!length.value.trim())return markInvalid(length,'กรุณาระบุความยาว (มม.)');
 }
 if(!validLength(length.value.trim()))return markInvalid(length,'ระบุความยาวเป็นตัวเลขมากกว่า 0');
 if(!isNumText(qty.value)||!digits(Number(qty.value)))return markInvalid(qty,'ระบุจำนวนเต็มตั้งแต่ 0 ถึง 1,000,000');
 return true;
}

function renderRows(box,id){const container=box.querySelector('#v81-rows');if(!container)return;const rows=inventoryFor(id);const total=rows.reduce((s,v)=>s+v.qty,0);container.innerHTML=`<h4>📋 รายการที่มีอยู่ ${rows.length} แบบ · รวม ${total} หน่วยตามแต่ละรายการ</h4><p class="subtle">ยอดรวมใช้เพื่อดูภาพรวมเท่านั้น ไม่ควรรวมชิ้นกับกล่องเพื่อสั่งซื้อ</p>${rows.length?rows.map(v=>{const low=v.minimum>0&&v.qty<=v.minimum;const needsReview=fileTool(v.toolId)&&(!v.iso||v.iso==='มาตรฐาน'||!v.length);const idx=data.events.filter(e=>e.variantId===v.id).slice(-3).reverse();return `<div style="background:#fff;border:1px solid #d4e9fa;border-radius:13px;padding:12px;margin:9px 0"><strong>${esc(v.iso||'ไม่ระบุเบอร์')} ${v.length?'· '+esc(v.length)+' มม.':''}</strong>${needsReview?'<div style="color:#ae3441;font-size:12px;font-weight:700">⚠️ ข้อมูลรายการเก่าไม่ครบ กรุณาตรวจสอบเบอร์และความยาวก่อนใช้อ้างอิง</div>':''}<div class="subtle">${esc(v.location||'ไม่ระบุจุดเก็บ')} ${v.lot?'· LOT '+esc(v.lot):''}</div><div style="font-size:17px;font-weight:800;margin:5px 0">${v.qty.toLocaleString('th-TH')} ${esc(v.unit)} <button type="button" data-stock-act="delete" data-stock-id="${esc(v.id)}" aria-label="ลบรายการสต๊อกนี้" title="ลบรายการสต๊อก" style="margin-left:8px;border:1px solid #f3b7c0;color:#a3243a;background:#fff4f5;border-radius:9px;padding:5px 9px;cursor:pointer;font-size:16px;vertical-align:middle">🗑️</button> ${low?'<span style="color:#a15c00;font-size:12px">⚠️ ถึงจุดสั่งเพิ่ม</span>':''}</div><div class="actions"><button class="btn white small" data-stock-act="in" data-stock-id="${esc(v.id)}">＋ รับเข้า</button><button class="btn white small" data-stock-act="out" data-stock-id="${esc(v.id)}">− เบิกออก</button><button class="btn white small" data-stock-act="count" data-stock-id="${esc(v.id)}">🔢 ตรวจนับใหม่</button></div><details style="margin-top:8px"><summary style="color:#176ebf;font-size:12px;cursor:pointer">ประวัติล่าสุด ${idx.length} รายการ</summary>${idx.map(e=>`<div style="font-size:12px;padding:5px 0;border-bottom:1px solid #eef4fa">${esc(e.when.slice(0,16).replace('T',' '))} · ${esc(e.action==='count'?'ตรวจนับ':e.action==='in'?'รับเข้า':'เบิกออก')} ${e.change>=0?'+':''}${e.change}: ${e.before} → ${e.after}${e.note?' · '+esc(e.note):''}</div>`).join('')}</details></div>`}).join(''):'<p class="subtle">ยังไม่มีรายการสต๊อกของเครื่องมือนี้</p>'}`}
function storeCount(id,iso,length,unit,location,lot,qty,minimum){const base={toolId:id,iso,length,unit,location,lot};const old=data.variants.find(v=>keyOf(v)===keyOf(base));const now=new Date().toISOString();if(old){const updated={...old,qty,minimum,updatedAt:now};return persist({variants:data.variants.map(v=>v.id===old.id?updated:v),events:[...data.events,{variantId:old.id,action:'count',change:qty-old.qty,before:old.qty,after:qty,when:now,note:'ตรวจนับยอดใหม่'}]})}const row={...base,id:'stk-'+crypto.randomUUID(),qty,minimum,updatedAt:now};return persist({variants:[...data.variants,row],events:[...data.events,{variantId:row.id,action:'count',change:qty,before:0,after:qty,when:now,note:'เพิ่มรายการตรวจนับ'}]})}
// Single quantity field, with a live before/after preview. Existing v081 storage and backup format remain unchanged.
function ensureAdjustDialog(){
 let d=document.getElementById('v83-adjust-dialog');if(d)return d;
 d=document.createElement('dialog');d.id='v83-adjust-dialog';
 d.style.cssText='border:1px solid #bdddf8;border-radius:20px;padding:0;max-width:min(440px,calc(100vw - 28px));width:100%;box-shadow:0 16px 60px #123b6655;color:#10375d';
 d.innerHTML=`<form id="v83-adjust-form" style="padding:20px" autocomplete="off"><h3 id="v83-adjust-title" style="margin:0 0 7px">ปรับยอดสต๊อก</h3><p id="v83-adjust-item" style="font-size:13px;color:#527b9a;margin:0 0 12px"></p><label for="v83-adjust-qty" class="fieldlabel">จำนวน (กรอกเพียงครั้งเดียว)</label><input id="v83-adjust-qty" class="field" type="number" min="0" max="1000000" step="1" required inputmode="numeric"><div id="v83-adjust-preview" aria-live="polite" style="background:#ecf7ff;padding:12px;border-radius:12px;margin:12px 0;line-height:1.8;font-weight:750"></div><label for="v83-adjust-note" class="fieldlabel">หมายเหตุ (เว้นว่างได้)</label><input id="v83-adjust-note" class="field" maxlength="200" placeholder="เช่น ใช้กับงานประจำวัน ไม่ระบุผู้ป่วย"><div class="actions" style="display:flex;justify-content:flex-end;gap:9px;margin-top:16px"><button type="button" class="btn white" id="v83-adjust-cancel">ยกเลิก</button><button type="submit" class="btn" id="v83-adjust-save">ยืนยันปรับยอด</button></div></form>`;
 document.body.append(d);
 d.querySelector('#v83-adjust-cancel').addEventListener('click',()=>d.close());
 d.addEventListener('click',e=>{if(e.target===d)d.close()});
 return d;
}
function openAdjustDialog(v,action,refresh){
 const dialog=ensureAdjustDialog(),form=dialog.querySelector('form'),q=dialog.querySelector('#v83-adjust-qty'),note=dialog.querySelector('#v83-adjust-note'),preview=dialog.querySelector('#v83-adjust-preview');
 const labels={in:'รับเข้า',out:'เบิกออก',count:'ตรวจนับใหม่'};
 dialog.querySelector('#v83-adjust-title').textContent=labels[action]+' · '+v.unit;
 dialog.querySelector('#v83-adjust-item').textContent=(DATA.find(t=>t.id===v.toolId)?.th||v.toolId)+' · '+(v.iso||'ไม่ระบุเบอร์')+(v.length?' · '+v.length+' มม.':'');
 q.value=action==='count'?String(v.qty):'';note.value='';
 const calculate=()=>{const raw=q.value.trim(),n=Number(raw),valid=isNumText(raw)&&digits(n),after=valid?(action==='count'?n:action==='in'?v.qty+n:v.qty-n):null,ok=valid&&digits(after);preview.textContent=ok?`ก่อน ${v.qty} ${v.unit} → หลัง ${after} ${v.unit}`:valid&&after<0?`สต๊อกไม่เพียงพอ: มี ${v.qty} ${v.unit}`:`ยอดก่อนปรับ ${v.qty} ${v.unit} · กรอกจำนวนเพื่อคำนวณยอดหลังปรับ`;dialog.querySelector('#v83-adjust-save').disabled=!ok;return ok?after:null};
 q.oninput=calculate;calculate();
 form.onsubmit=e=>{e.preventDefault();const after=calculate();if(after===null)return;const current=data.variants.find(x=>x.id===v.id);if(!current){alert('ไม่พบรายการสต๊อก กรุณาเปิดใหม่');dialog.close();return} // Avoid saving against a stale quantity.
 if(current.qty!==v.qty){alert('ยอดสต๊อกเปลี่ยนแปลงแล้ว กรุณาเปิดรายการใหม่');dialog.close();refresh();return}
 const now=new Date().toISOString(),next={variants:data.variants.map(x=>x.id===v.id?{...x,qty:after,updatedAt:now}:x),events:[...data.events,{variantId:v.id,action,change:after-v.qty,before:v.qty,after,when:now,note:note.value.trim().slice(0,200)}]};
 if(persist(next)){dialog.close();refresh();}
 };
 if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.setAttribute('open','');dialog.scrollIntoView()}
 q.focus();
}

function removeVariant(v,refresh){
 const current=data.variants.find(x=>x.id===v.id);
 if(!current){alert('ไม่พบรายการนี้แล้ว กรุณาเปิดหน้าใหม่');refresh();return}
 const name=DATA.find(t=>t.id===current.toolId)?.th||current.toolId;
 const description=[name,current.iso||'ไม่ระบุเบอร์',current.length?current.length+' มม.':'',current.qty+' '+current.unit,current.location||''].filter(Boolean).join(' · ');
 if(!confirm('🗑️ ยืนยันลบรายการสต๊อกนี้?\n\n'+description+'\n\nการลบจะนำรายการนี้และประวัติการปรับยอดของรายการนี้ออกจากเบราว์เซอร์ ไม่กระทบรายการอื่น\nหากต้องการเก็บประวัติ กรุณาสำรอง JSON ก่อนลบ'))return;
 const latest=data.variants.find(x=>x.id===v.id);
 if(!latest||latest.qty!==current.qty){alert('ข้อมูลเปลี่ยนแปลง กรุณาตรวจสอบใหม่');refresh();return}
 const next={variants:data.variants.filter(x=>x.id!==v.id),events:data.events.filter(e=>e.variantId!==v.id)};
 if(persist(next)){refresh();alert('ลบรายการสต๊อกเรียบร้อยแล้ว')}
}
function attachTool(){const main=document.getElementById('main'),tool=toolNow();if(!main||!tool||main.querySelector('#v81-stock'))return;const section=document.createElement('div');section.innerHTML=formHtml(tool);const box=section.firstElementChild;const review=main.querySelector('#v80-review');if(review)review.after(box);else {const foot=main.querySelector('.footer');if(foot)foot.before(box);else main.append(box)}renderRows(box,tool.id);
box.querySelector('#v81-form').addEventListener('input',e=>{if(e.target.matches('input,select')){e.target.setCustomValidity('');e.target.removeAttribute('aria-invalid');e.target.style.borderColor=''}});
if(box.querySelector('#v82-file-preset'))box.querySelector('#v82-file-preset').addEventListener('change',e=>{if(e.target.value)box.querySelector('[name=iso]').value=e.target.value});
box.querySelector('#v81-form').addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget,iso=f.elements.iso.value.trim(),length=f.querySelector('[name="length"]').value.trim(),unit=f.elements.unit.value,location=f.elements.location.value.trim(),lot=f.elements.lot.value.trim(),q=f.elements.qty.value,m=f.elements.minimum.value||'0';if(!validateStockForm(f,tool.id))return;if(!isNumText(m)||!digits(Number(m)))return alert('ยอดแจ้งเตือนต้องเป็นจำนวนเต็มที่ไม่ติดลบ');if(!confirm(`บันทึกสต๊อก ${tool.en} (${iso||'ไม่ระบุเบอร์'} ${length?length+' มม.':''}) จำนวน ${q} ${unit}?`))return;if(storeCount(tool.id,iso||(!length?'มาตรฐาน':''),length,unit,location,lot,Number(q),Number(m))){renderRows(box,tool.id);f.reset();alert('บันทึกสต๊อกเรียบร้อย')}});
box.addEventListener('click',e=>{const b=e.target.closest('[data-stock-act]');if(!b)return;const v=data.variants.find(x=>x.id===b.dataset.stockId);if(!v)return;const action=b.dataset.stockAct;if(action==='delete'){removeVariant(v,()=>renderRows(box,tool.id));return}openAdjustDialog(v,action,()=>renderRows(box,tool.id))});
}
function profileHtml(){const counts=data.variants.length,low=data.variants.filter(v=>v.minimum>0&&v.qty<=v.minimum).length;const entries=new Set(data.variants.map(v=>v.toolId)).size;return `<section id="v81-stock-overview" class="card" style="margin-top:15px"><div class="sectiontitle">📦 คลังสต๊อกเครื่องมือ (v0.8.6)</div><p>เครื่องมือและวัสดุที่มีบันทึก ${entries} ชนิด จากสารานุกรม ${DATA.length} ชนิด · รายการแยกขนาด ${counts} แบบ · ถึงจุดสั่งเพิ่ม ${low} แบบ</p><p class="subtle">เลือกรายการด้านล่างเพื่อนับสต๊อกได้เลย ทั้งเครื่องมือใช้ซ้ำและวัสดุสิ้นเปลือง · เก็บข้อมูลเฉพาะเบราว์เซอร์นี้</p>
<form id="v82-quick-form" autocomplete="off" style="border:1px solid #cde7fb;border-radius:14px;padding:13px;background:#f6fbff"><h4>➕ เพิ่ม/ปรับยอดสต๊อกจากคลังกลาง</h4><p style="font-size:12px;color:#a42a38">${requiredStar} ช่องบังคับกรอก (สำหรับ K-File/H-File ต้องระบุทั้งเบอร์ ISO และความยาว)</p><label class="fieldlabel">เลือกเครื่องมือหรือวัสดุ ${requiredStar}</label><select name="toolId" class="field" required>${DATA.slice().sort((a,b)=>a.en.localeCompare(b.en)).map(t=>`<option value="${esc(t.id)}">${esc(t.th)} (${esc(t.en)})</option>`).join('')}</select><label class="fieldlabel" id="v84-profile-iso-label">เบอร์ / รุ่น / ขนาด (ถ้ามี)</label><input name="iso" class="field" maxlength="30" placeholder="เช่น ISO 15 / No. 2 / สี A2"><label class="fieldlabel" id="v84-profile-length-label">ความยาว (มม. หากมี)</label><input name="length" class="field" maxlength="8" inputmode="decimal" placeholder="เช่น 21 หรือ 25"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label class="fieldlabel">หน่วยนับ ${requiredStar}</label><select name="unit" class="field">${units.map(u=>`<option>${u}</option>`).join('')}</select></div><div><label class="fieldlabel">จำนวนที่นับได้ ${requiredStar}</label><input name="qty" class="field" type="number" min="0" max="1000000" step="1" required placeholder="0"></div></div><label class="fieldlabel">จุดจัดเก็บ (ถ้ามี)</label><input name="location" class="field" maxlength="80" placeholder="เช่น ตู้เครื่องมือ ชั้น 2"><label class="fieldlabel">LOT / รุ่นผู้ผลิต (ถ้ามี)</label><input name="lot" class="field" maxlength="80" placeholder="แยกล็อต / ไม่ใส่ข้อมูลผู้ป่วย"><label class="fieldlabel">แจ้งเตือนเมื่อเหลือไม่เกิน</label><input name="minimum" class="field" type="number" min="0" max="1000000" step="1" value="0"><button class="btn" type="submit" style="margin-top:12px">💾 บันทึกยอดตรวจนับ</button></form>
<div id="v82-summary" style="margin-top:14px"></div><div class="actions"><button type="button" class="btn white" id="v81-export">⬇ สำรองสต๊อก JSON</button><button type="button" class="btn white" id="v81-import-button">⬆ นำเข้าสต๊อก JSON</button><input type="file" accept=".json,application/json" id="v81-import" hidden></div><p class="subtle">⚠️ กล่อง/แพ็ก/ชุด/ชิ้นเป็นคนละหน่วย ห้ามบวกเป็นจำนวนชิ้นโดยไม่ตรวจปริมาณต่อบรรจุภัณฑ์ · ไม่ใช้แทนคลังจริง · สำรองแยกจาก JSON โปรไฟล์</p></section>`}
function fillSummary(box){const t=box.querySelector('#v82-summary');if(!t)return;const rows=data.variants.slice().sort((a,b)=>a.toolId.localeCompare(b.toolId)||a.iso.localeCompare(b.iso,undefined,{numeric:true}));t.innerHTML=`<h4>รายการสต๊อกที่บันทึกแล้ว ${rows.length} แบบ</h4>`+(rows.length?rows.map(v=>{const tool=DATA.find(x=>x.id===v.toolId);return `<div style="border-bottom:1px solid #dceaf5;padding:8px 2px;font-size:13px"><strong>${esc(tool?.th||v.toolId)}</strong> ${esc(v.iso)} ${v.length?esc(v.length)+' มม.':''}<div>${v.qty.toLocaleString('th-TH')} ${esc(v.unit)} <button type="button" data-stock-act="delete" data-stock-id="${esc(v.id)}" aria-label="ลบรายการสต๊อกนี้" title="ลบรายการสต๊อก" style="margin:0 7px;border:1px solid #f3b7c0;color:#a3243a;background:#fff4f5;border-radius:9px;padding:5px 9px;cursor:pointer;font-size:16px">🗑️</button> · ${esc(v.location||'ไม่ระบุจุดเก็บ')} ${v.minimum>0&&v.qty<=v.minimum?'<span style="color:#a15c00">⚠️ ถึงจุดสั่งเพิ่ม</span>':''}</div></div>`}).join(''):'<p class="subtle">ยังไม่มีสต๊อกที่บันทึก</p>')}
function attachProfile(){const main=document.getElementById('main');if(!main||main.querySelector('#v81-stock-overview')||!main.querySelector('#nameForm'))return;const wrap=document.createElement('div');wrap.innerHTML=profileHtml();const box=wrap.firstElementChild;main.append(box);fillSummary(box);
 box.querySelector('#v82-summary').addEventListener('click',e=>{const b=e.target.closest('[data-stock-act="delete"]');if(!b)return;const v=data.variants.find(x=>x.id===b.dataset.stockId);if(!v)return;removeVariant(v,()=>fillSummary(box))});
 const quick=box.querySelector('#v82-quick-form');
 const updateRequired=()=>{const f=quick, isFile=fileTool(f.elements.toolId.value);
  f.elements.iso.required=isFile;f.elements.namedItem('length').required=isFile;
  box.querySelector('#v84-profile-iso-label').innerHTML=isFile?'เบอร์ไฟล์ ISO '+requiredStar:'เบอร์ / รุ่น / ขนาด (ถ้ามี)';
  box.querySelector('#v84-profile-length-label').innerHTML='ความยาว (มม.) '+(isFile?requiredStar:'(ถ้ามี)');
  clearInvalid(f);
 };
 quick.elements.toolId.addEventListener('change',updateRequired);quick.addEventListener('input',e=>{if(e.target.matches('input,select')){e.target.setCustomValidity('');e.target.removeAttribute('aria-invalid');e.target.style.borderColor=''}});updateRequired();
 quick.addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget;const id=f.elements.toolId.value,iso=f.elements.iso.value.trim(),length=f.elements.namedItem('length').value.trim(),unit=f.elements.unit.value,location=f.elements.location.value.trim(),lot=f.elements.lot.value.trim(),q=f.elements.qty.value,m=f.elements.minimum.value||'0';if(!toolIds.has(id)||!validateStockForm(f,id))return;if(!isNumText(m)||!digits(Number(m)))return alert('ยอดแจ้งเตือนต้องเป็นจำนวนเต็มที่ไม่ติดลบ');const t=DATA.find(x=>x.id===id);if(!confirm(`บันทึกสต๊อก ${t?.th||id} ${iso} ${length} จำนวน ${q} ${unit}?`))return;if(storeCount(id,iso||(!length?'มาตรฐาน':''),length,unit,location,lot,Number(q),Number(m))){fillSummary(box);f.elements.qty.value='';alert('บันทึกสต๊อกเรียบร้อย')}});box.querySelector('#v81-export').onclick=()=>localDownload({format:'VEJDANTA_STOCK_BACKUP',schemaVersion:1,exportedAt:new Date().toISOString(),variants:data.variants,events:data.events},'vejdanta-stock-backup.json');box.querySelector('#v81-import-button').onclick=()=>box.querySelector('#v81-import').click();box.querySelector('#v81-import').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>4*1024*1024){alert('ไฟล์เกิน 4 MB');return}try{const obj=validate(JSON.parse(await f.text()));if(!confirm(`นำเข้าสต๊อก ${obj.variants.length} รายการ และประวัติ ${obj.events.length} บันทึก? ข้อมูลสต๊อกเดิมจะถูกแทนที่ แต่รายการโปรดและประวัติผู้ตรวจยังคงอยู่`))return;if(persist(obj)){box.remove();attachProfile();alert('นำเข้าสต๊อกเรียบร้อย')}}catch(err){alert('นำเข้าไม่ได้: '+err.message)}finally{e.target.value=''}}}
function paint(){attachTool();attachProfile()}
const main=document.getElementById('main');if(main){let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;try{paint()}finally{busy=false}}).observe(main,{childList:true,subtree:false});paint()}
})();
