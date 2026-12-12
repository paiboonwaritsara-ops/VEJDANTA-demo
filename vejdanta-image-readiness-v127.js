/* VEJDANTA v1.2.7: read-only local image readiness; no clinical certification. */
(()=>{'use strict';
const db=window.VEJDANTA_DB,api=window.VEJDANTA_IMAGES;
if(!db||!api)return;
const data=db.DATA||[];
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cats=[['rotary','เครื่องมือหมุน'],['examination','ตรวจวินิจฉัย'],['restorative','บูรณะฟัน'],['extraction','ถอนฟัน'],['surgery','ศัลยกรรม'],['endo','รักษารากฟัน'],['perio','ปริทันต์'],['prostho','ทันตกรรมประดิษฐ์'],['ortho','จัดฟัน'],['material','วัสดุ'],['equipment','อุปกรณ์'],['infection','ควบคุมการติดเชื้อ']];
let category='all',filter='all',page=0;const perPage=8;
function primary(d){return (Array.isArray(d.cats)?d.cats:[]).find(c=>cats.some(x=>x[0]===c))||'other';}
function report(){let imgdb;try{imgdb=api.read();}catch(e){return {error:e.message};}
 const rows=data.map(d=>{const a=imgdb.items[d.id]||[],real=a.filter(x=>x.kind==='real').length,demo=a.filter(x=>x.kind==='demo').length;
 const captionMissing=a.filter(x=>!x.caption.trim()).length;return {d,real,demo,all:a.length,captionMissing};});
 return {rows,toolReal:rows.filter(r=>r.real>0).length,toolDemo:rows.filter(r=>r.demo>0&&r.real===0).length,toolNone:rows.filter(r=>!r.all).length,photos:rows.reduce((n,r)=>n+r.all,0)};
}
function draw(){const mount=document.getElementById('v127-readiness');if(!mount)return;const x=report();
 if(x.error){mount.innerHTML='<section class="v127-box"><h3>🖼️ ตรวจความพร้อมภาพประกอบ</h3><p role="alert">อ่านทะเบียนภาพไม่ได้: '+safe(x.error)+'</p><p>โปรดสำรองข้อมูลก่อนแก้ไข ห้ามล้างข้อมูลเว็บไซต์โดยยังไม่มีสำรอง</p></section>';return;}
 const visible=x.rows.filter(r=>(category==='all'||primary(r.d)===category)&&(filter==='all'||filter==='none'&&!r.all||filter==='demo'&&r.demo>0&&!r.real||filter==='real'&&r.real>0||filter==='missing-caption'&&r.captionMissing>0));
 const totalPages=Math.max(1,Math.ceil(visible.length/perPage));page=Math.max(0,Math.min(totalPages-1,page));
 const chosen=visible.slice(page*perPage,(page+1)*perPage);
 mount.innerHTML=`<section class="v127-box"><h3>🖼️ ความพร้อมภาพประกอบสารานุกรม · v1.2.7</h3><p class="v127-muted">นับเฉพาะภาพที่ลงทะเบียนในเบราว์เซอร์นี้ ไม่รวมภาพต้นฉบับในฐานสารานุกรม ภาพจริงยังไม่ถือว่าตรวจสอบชนิดหรือสิทธิ์ใช้งานแล้ว</p>
 <div class="v127-stats"><div><strong>${x.toolReal}</strong><small>มีภาพจริงที่ลงทะเบียน</small></div><div><strong>${x.toolDemo}</strong><small>มีแต่ภาพ DEMO</small></div><div><strong>${x.toolNone}</strong><small>ยังไม่ลงทะเบียนภาพ</small></div><div><strong>${x.photos}</strong><small>ภาพทั้งหมดในเครื่อง</small></div></div>
 <div class="v127-controls"><label>หมวดเครื่องมือ<select id="v127-category"><option value="all" ${category==='all'?'selected':''}>ทุกหมวด (${data.length})</option>${[...new Set(data.map(primary))].map(c=>`<option value="${safe(c)}" ${category===c?'selected':''}>${safe(cats.find(x=>x[0]===c)?.[1]||'อื่น ๆ')}</option>`).join('')}</select></label><label>สถานะภาพ<select id="v127-filter">${[['all','ทั้งหมด'],['none','ยังไม่มีภาพ'],['demo','มีแต่ภาพ DEMO'],['real','มีภาพจริง (ยังไม่รับรอง)'],['missing-caption','ภาพไม่มีคำบรรยาย']].map(([k,v])=>`<option value="${k}" ${filter===k?'selected':''}>${v}</option>`).join('')}</select></label></div>
 <p class="v127-muted">พบ ${visible.length} จาก ${data.length} เครื่องมือ · หน้า ${page+1}/${totalPages}</p>
 <div class="v127-list">${chosen.map(r=>`<article class="v127-row"><div><strong>${safe(r.d.en)}</strong><small>${safe(r.d.th)} · ภาพจริง ${r.real} · DEMO ${r.demo}${r.captionMissing?' · ขาดคำบรรยาย '+r.captionMissing:''}</small></div><button type="button" class="btn white small" data-act="detail" data-id="${safe(r.d.id)}">เปิดเครื่องมือ →</button></article>`).join('')||'<p class="v127-muted">ไม่พบรายการตามตัวกรอง</p>'}</div>
 <nav class="v127-pager" aria-label="หน้าแผงภาพประกอบ"><button type="button" data-v127-page="-1" ${page===0?'disabled':''}>← ก่อนหน้า</button><span>${page+1} / ${totalPages}</span><button type="button" data-v127-page="1" ${page>=totalPages-1?'disabled':''}>ถัดไป →</button></nav>
 <p class="v127-muted">ระบบรายงานนี้อ่านข้อมูลเท่านั้น ไม่เปลี่ยนภาพหรือประวัติเดิม และไม่เป็นการยืนยันความถูกต้องทางคลินิก</p></section>`;
}
function mount(){const host=document.getElementById('main');if(!host||!host.querySelector('#v125-review-center')||document.getElementById('v127-readiness'))return;
 const el=document.createElement('div');el.id='v127-readiness';host.querySelector('#v125-review-center').before(el);draw();}
const main=document.getElementById('main');if(main){new MutationObserver(mount).observe(main,{childList:true,subtree:false});mount();}
document.addEventListener('change',e=>{if(e.target?.id==='v127-category'){category=e.target.value;page=0;draw();}else if(e.target?.id==='v127-filter'){filter=e.target.value;page=0;draw();}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-v127-page]');if(!b)return;page+=Number(b.dataset.v127Page)||0;draw();});
const style=document.createElement('style');style.textContent=`.v127-box{border:1px solid #bfddf4;background:#f5faff;border-radius:18px;padding:17px;margin:16px 0;color:#183f65}.v127-box h3{margin:0 0 9px;font-size:17px}.v127-muted{font-size:12px;line-height:1.65;color:#55768e}.v127-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0}.v127-stats>div{background:#fff;border:1px solid #d2e5f3;border-radius:12px;padding:12px}.v127-stats strong{display:block;font-size:21px;color:#0b5e9b}.v127-stats small{display:block;font-size:11px;color:#526f87}.v127-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:9px;margin:13px 0}.v127-controls label{font-size:12px;font-weight:600}.v127-controls select{display:block;width:100%;box-sizing:border-box;margin-top:4px;border-radius:9px;border:1px solid #abcbe4;background:white;padding:10px;color:#17476e}.v127-list{display:grid;gap:7px}.v127-row{display:flex;gap:12px;justify-content:space-between;align-items:center;background:white;border:1px solid #d6e8f6;border-radius:10px;padding:12px;flex-wrap:wrap}.v127-row strong,.v127-row small{display:block}.v127-row small{font-size:11px;color:#51718c;margin-top:5px}.v127-pager{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:12px}.v127-pager button{background:#fff;border:1px solid #bfd7ed;color:#185b93;border-radius:10px;padding:9px}.v127-pager button:disabled{opacity:.4}`;document.head.appendChild(style);
})();