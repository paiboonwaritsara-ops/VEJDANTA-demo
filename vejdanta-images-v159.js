/* VEJDANTA v1.2.6: local image gallery. Photos do not certify equipment or clinical information. */
(()=>{'use strict';
const KEY='vejdanta-images-v126', MAX_TOTAL=3_800_000, MAX_SINGLE=270_000, MAX_SOURCE=12*1024*1024, MAX_PER_TOOL=3;
const catalog=new Set((window.VEJDANTA_DB?.DATA||[]).map(x=>x.id));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const blank=()=>({schema:1,items:{}});
const pattern=/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+={0,2}$/;
function validate(db){
 if(!isObj(db)||db.schema!==1||!isObj(db.items)||Object.keys(db.items).length>300)throw Error('รูปแบบทะเบียนภาพไม่ถูกต้อง');
 let size=0,count=0;
 for(const [id,arr] of Object.entries(db.items)){
  if(!catalog.has(id)||!Array.isArray(arr)||arr.length>MAX_PER_TOOL)throw Error('รายการรูปภาพไม่ถูกต้อง');
  for(const item of arr){
   if(!isObj(item)||typeof item.id!=='string'||!/^img-[a-z0-9-]{8,80}$/i.test(item.id)||!['demo','real'].includes(item.kind)||typeof item.caption!=='string'||item.caption.length>240||typeof item.source!=='string'||item.source.length>500||typeof item.createdAt!=='string'||item.createdAt.length>60||!Number.isSafeInteger(item.width)||item.width<1||item.width>1600||!Number.isSafeInteger(item.height)||item.height<1||item.height>1600||typeof item.data!=='string'||item.data.length>MAX_SINGLE||!pattern.test(item.data)||item.kind==='real'&&!item.source.trim())throw Error('ข้อมูลรูปภาพไม่ผ่านการตรวจ');
   size+=item.data.length;count++;
  }
 }
 if(size>MAX_TOTAL)throw Error('พื้นที่ภาพรวมเกินกำหนด');
 return [count,size];
}
function read(){const raw=window.VEJDANTA_LOCAL.storage.getItem(KEY),db=raw?JSON.parse(raw):blank();validate(db);return db;}
function write(db){validate(db);window.VEJDANTA_LOCAL.storage.setItem(KEY,JSON.stringify(db));}
let formOpen=false, selectedData=null, selectedWidth=0, selectedHeight=0;
function panel(){const el=document.getElementById('v126-gallery');if(!el)return;const id=el.dataset.toolId;if(!catalog.has(id))return;
 let db;try{db=read()}catch(e){el.innerHTML='<section class="v126-panel v126-error">อ่านทะเบียนภาพไม่ได้: '+esc(e.message)+'</section>';return;}
 const arr=db.items[id]||[],stats=validate(db),room=Math.max(0,Math.round((MAX_TOTAL-stats[1])/1024));
 el.innerHTML=`<section class="v126-panel"><div class="v126-top"><div><h3>🖼️ ภาพประกอบเครื่องมือ · v1.2.6</h3><p class="v126-hint">ภาพที่เพิ่มในเบราว์เซอร์นี้ ไม่แก้ภาพต้นฉบับของสารานุกรม</p></div><span class="v126-chip">${arr.length}/${MAX_PER_TOOL} ภาพ</span></div><p class="v126-warning">⚠️ ภาพ DEMO ใช้ทดสอบเท่านั้น ภาพจริงก็ยังต้องตรวจชนิด รุ่น แหล่งที่มา และสิทธิ์ใช้งาน ไม่ถือว่าผ่านการรับรองทางคลินิก</p><div class="v126-grid">${arr.map(x=>`<figure class="v126-item"><img src="${x.data}" alt="${esc(x.caption||'ภาพประกอบเครื่องมือ')}" loading="lazy"><figcaption><span class="v126-tag ${x.kind==='demo'?'v126-demo':''}">${x.kind==='demo'?'DEMO · ทดลอง':'ภาพจริง · ยังไม่รับรอง'}</span><p>${esc(x.caption||'ไม่มีคำบรรยาย')}</p><small>ที่มา: ${esc(x.source||'ไม่ระบุ (DEMO)')}</small><div><button type="button" class="btn white small" data-v126-remove="${esc(x.id)}">ลบภาพนี้</button></div></figcaption></figure>`).join('')}</div>${!arr.length?'<p class="v126-hint">ยังไม่มีภาพประกอบที่ลงทะเบียนสำหรับเครื่องมือนี้</p>':''}<div class="actions"><button type="button" id="v126-add" class="btn white small" ${arr.length>=MAX_PER_TOOL?'disabled':''}>＋ เพิ่มภาพประกอบ</button></div><p class="v126-hint">เหลือพื้นที่ภาพที่ตั้งไว้ประมาณ ${room.toLocaleString('th-TH')} KB · รวมสูงสุด 3.8 MB สำหรับทุกเครื่องมือ · ไม่ส่งภาพขึ้นเซิร์ฟเวอร์</p><div id="v126-form-slot"></div><div id="v128-image-review-tool"></div></section>`;
 window.VEJDANTA_IMAGE_REVIEW?.renderTool?.(id);
 if(formOpen)form();
}
function form(){const slot=document.getElementById('v126-form-slot');if(!slot)return;
 slot.innerHTML=`<form id="v126-form"><h4>📝 ลงทะเบียนภาพใหม่</h4><label for="v126-file">เลือกภาพ JPEG / PNG / WebP (ต้นฉบับไม่เกิน 12 MB)</label><input id="v126-file" type="file" accept="image/jpeg,image/png,image/webp" required><p id="v126-file-note" class="v126-hint">ระบบจะย่อภาพอัตโนมัติ ไม่เกิน 960 พิกเซลด้านยาว</p><label for="v126-kind">ประเภทภาพ</label><select id="v126-kind"><option value="demo">DEMO · ภาพทดลอง</option><option value="real">ภาพจริง · ยังไม่รับรอง</option></select><label for="v126-caption">คำบรรยายภาพ (ไม่เกิน 240 ตัวอักษร)</label><input id="v126-caption" maxlength="240" placeholder="เช่น ภาพตัวอย่างเพื่อทดสอบทะเบียน"><label for="v126-source">แหล่งที่มา / เจ้าของภาพ (ภาพจริงต้องกรอก)</label><input id="v126-source" maxlength="500" placeholder="เช่น ถ่ายเอง / เว็บไซต์ผู้ผลิตพร้อม URL"><p class="v126-hint">กรุณาอย่าอัปโหลดภาพผู้ป่วยหรือข้อมูลส่วนบุคคล และตรวจสิทธิ์ใช้งานภาพก่อนบันทึก</p><div class="actions"><button class="btn" id="v126-save" type="submit">💾 บันทึกภาพ</button><button type="button" class="btn white" id="v126-cancel">ยกเลิก</button></div><p class="v126-error" id="v126-error" role="alert"></p></form>`;
}
async function shrink(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>MAX_SOURCE||!file.size)throw Error('โปรดเลือกภาพ JPEG, PNG หรือ WebP ไม่เกิน 12 MB');
 const url=URL.createObjectURL(file);let image;
 try{image=new Image();image.decoding='async';image.src=url;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('เปิดภาพไม่ได้'));});
  const ratio=Math.min(1,960/Math.max(image.naturalWidth,image.naturalHeight));const w=Math.max(1,Math.round(image.naturalWidth*ratio)),h=Math.max(1,Math.round(image.naturalHeight*ratio));
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');if(!ctx)throw Error('เบราว์เซอร์ไม่รองรับการย่อภาพ');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);
  let data='';for(const quality of [.78,.65,.48,.32]){data=canvas.toDataURL('image/jpeg',quality);if(data.length<=MAX_SINGLE)break;}
  if(data.length>MAX_SINGLE)throw Error('ภาพนี้ยังใหญ่เกินไปหลังย่อ โปรดเลือกภาพรายละเอียดน้อยลง');
  return {data,width:w,height:h};
 }finally{URL.revokeObjectURL(url);}
}
const main=document.getElementById('main');if(main){new MutationObserver(()=>{if(document.getElementById('v126-gallery')){formOpen=false;selectedData=null;panel();}}).observe(main,{childList:true,subtree:false});panel();}
document.addEventListener('click',e=>{const target=e.target.closest('button');if(!target)return;
 if(target.id==='v126-add'){formOpen=true;selectedData=null;form();document.getElementById('v126-form')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
 if(target.id==='v126-cancel'){formOpen=false;selectedData=null;document.getElementById('v126-form-slot')?.replaceChildren();}
 if(target.dataset.v126Remove){const holder=document.getElementById('v126-gallery');if(!holder||!confirm('ลบภาพนี้ออกจากทะเบียนภาพในอุปกรณ์? การลบไม่สามารถย้อนกลับได้หากยังไม่สำรอง JSON'))return;
 try{const db=read(),id=holder.dataset.toolId;db.items[id]=(db.items[id]||[]).filter(x=>x.id!==target.dataset.v126Remove);if(!db.items[id].length)delete db.items[id];write(db);formOpen=false;selectedData=null;panel();}catch(error){alert('ลบไม่สำเร็จ: '+error.message);}}
});
document.addEventListener('change',async e=>{if(e.target.id!=='v126-file')return;const notice=document.getElementById('v126-file-note'),error=document.getElementById('v126-error');selectedData=null;
 const file=e.target.files?.[0];if(!file)return;notice.textContent='กำลังเตรียมภาพ...';try{const img=await shrink(file);selectedData=img.data;selectedWidth=img.width;selectedHeight=img.height;notice.textContent=`เตรียมภาพแล้ว ${img.width} × ${img.height} พิกเซล · ประมาณ ${Math.round(img.data.length/1024)} KB`;}catch(ex){if(error)error.textContent=ex.message;notice.textContent='เตรียมภาพไม่สำเร็จ';e.target.value='';}
});
document.addEventListener('submit',e=>{if(e.target.id!=='v126-form')return;e.preventDefault();const error=document.getElementById('v126-error'),holder=document.getElementById('v126-gallery');if(!holder)return;
 const kind=document.getElementById('v126-kind')?.value,caption=document.getElementById('v126-caption')?.value.trim()||'',source=document.getElementById('v126-source')?.value.trim()||'';
 if(!selectedData){error.textContent='โปรดเลือกไฟล์ภาพและรอจนเตรียมภาพสำเร็จ';return;}
 if(!['demo','real'].includes(kind)||caption.length>240||source.length>500||(kind==='real'&&!source)){error.textContent='ภาพจริงต้องระบุแหล่งที่มา และข้อความต้องไม่เกินกำหนด';return;}
 try{const db=read(),id=holder.dataset.toolId,list=db.items[id]||[];if(list.length>=MAX_PER_TOOL)throw Error('เครื่องมือนี้มีภาพครบ 3 ภาพแล้ว');
 list.push({id:'img-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),kind,caption,source,createdAt:new Date().toISOString(),width:selectedWidth,height:selectedHeight,data:selectedData});db.items[id]=list;write(db);formOpen=false;selectedData=null;panel();}
 catch(ex){error.textContent='บันทึกไม่สำเร็จ: '+(ex.name==='QuotaExceededError'?'พื้นที่เบราว์เซอร์เต็ม กรุณาสำรอง JSON แล้วลบภาพบางส่วน':ex.message);}
});
const style=document.createElement('style');style.textContent=`.v126-panel{border:1px solid #bcdcf5;background:#f7fbff;padding:17px;border-radius:18px;margin:18px 0;color:#143f6b}.v126-panel h3{margin:0 0 6px}.v126-top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.v126-chip,.v126-tag{background:#e6f1ff;color:#165d9a;border-radius:25px;padding:6px 11px;font-size:12px}.v126-demo{background:#fff2d8;color:#845000}.v126-warning{background:#fff7e8;padding:11px;border-radius:10px;font-size:12px;line-height:1.7}.v126-hint{font-size:12px;color:#557a99;line-height:1.7}.v126-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px;margin:13px 0}.v126-item{background:white;border:1px solid #c7e2fa;border-radius:13px;overflow:hidden;margin:0}.v126-item img{display:block;width:100%;height:170px;object-fit:contain;background:#edf6ff}.v126-item figcaption{padding:12px;font-size:13px;overflow-wrap:anywhere}.v126-item p{margin:9px 0}.v126-item small{color:#526f88;white-space:pre-wrap}.v126-item button{margin-top:10px}.v126-panel form{margin-top:15px;background:white;border:1px solid #d2e6f7;border-radius:12px;padding:14px}.v126-panel form label{display:block;margin:11px 0 5px;font-size:13px;font-weight:600}.v126-panel input,.v126-panel select{box-sizing:border-box;width:100%;padding:10px;border:1px solid #c4dcef;border-radius:10px;background:white;color:#174670}.v126-error{color:#a11e34}`;document.head.appendChild(style);
window.VEJDANTA_IMAGES={key:KEY,read,validate};
})();