(()=>{'use strict';
const api=window.VEJDANTA_LOCAL;const main=document.getElementById('main');
const node=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
const fmt=n=>n>=1048576?(n/1048576).toFixed(2)+' MiB':(n/1024).toFixed(1)+' KiB';
const banner=node('div',undefined,'card');banner.id='v161-write-warning';banner.setAttribute('role','alert');banner.hidden=true;banner.style.cssText='margin:8px 14px;padding:12px;background:#fff2e9;border:1px solid #e2a16d;color:#813711;font-weight:700';document.querySelector('.shell').insertBefore(banner,main);
let queued=false,lastSlot=null;
function refresh(){queued=false;const errors=api.failures();banner.hidden=!errors.length;banner.style.display=errors.length?'block':'none';banner.textContent=errors.length?'⚠️ '+[...new Set(errors)].join(' · ')+' — ข้อมูลที่เพิ่งแก้อาจยังไม่ถูกบันทึก กรุณาตรวจสอบก่อนรีเฟรชหรือสลับโปรไฟล์':'';
 const slot=document.getElementById('v161-health-slot');if(!slot)return;lastSlot=slot;const card=node('section',undefined,'card');card.style.cssText='border:1px solid #a8ccea;background:#f4faff;margin:12px 0';card.append(node('div','🛡️ สุขภาพพื้นที่จัดเก็บ','sectiontitle'));
 try{const m=api.measure();const rows=window.VEJDANTA_CHECK_STORAGE();const bad=rows.filter(x=>x.status==='error'),good=rows.filter(x=>x.status==='ok').length,empty=rows.filter(x=>x.status==='empty').length;const info=node('div',undefined,'info'+(m.warning||bad.length||errors.length?' warn':''));info.append(node('strong',bad.length?'พบข้อมูลที่ต้องตรวจสอบ '+bad.length+' ส่วน':errors.length?'พบการบันทึกไม่สำเร็จ':m.warning?'ควรสำรองข้อมูล · ขนาดเริ่มสูง':'ไม่พบรูปแบบข้อมูลผิดปกติ'));info.append(node('p',`ผ่านตัวตรวจ ${good} · ยังไม่มีข้อมูล ${empty} · ผิดรูปแบบ ${bad.length} / 17 ส่วน`,'subtle'));card.append(info);
 const grid=node('div',undefined,'datagrid');for(const [a,b] of [['ข้อมูลโปรไฟล์นี้ (ประมาณ)',fmt(m.personal)],['LocalStorage ทั้งเว็บไซต์ (ประมาณ)',fmt(m.total)],['เกณฑ์เตือนเพื่อสำรอง','3 MiB (ไม่ใช่โควตาจริง)']])grid.append(node('div',a),node('div',b));card.append(grid);
 if(bad.length){card.append(node('p','อย่าล้างข้อมูลหรือแก้ส่วนที่ผิดปกติ ระบบไม่ซ่อมอัตโนมัติ และไฟล์สำรองรวมอาจสร้างไม่ได้','subtle'));for(const r of bad)card.append(node('p','⚠️ '+r.label,'subtle'));}
 const details=node('details');details.append(node('summary','ดูผลตรวจทั้ง 17 ส่วน'));for(const r of rows)details.append(node('p',({ok:'✓ ผ่าน',empty:'○ ยังไม่มีข้อมูล',error:'⚠ ตรวจไม่ผ่าน'})[r.status]+' · '+r.label,'subtle'));card.append(details);
 }catch(e){card.append(node('p','ตรวจพื้นที่จัดเก็บไม่ได้ กรุณาอย่าล้างข้อมูล','info warn'));}
 const btn=node('button','ตรวจสอบอีกครั้ง','btn white');btn.type='button';btn.onclick=refresh;card.append(btn,node('p','ตัวเลขคำนวณจากขนาดข้อความและคีย์ UTF-16 โดยประมาณ ไม่ใช่พื้นที่ว่างจริงของเครื่องหรือขนาดโควตาเบราว์เซอร์ · สำรอง JSON ทีละโปรไฟล์จากเมนูด้านล่าง','subtle'));slot.replaceChildren(card);
}
function schedule(){if(!queued){queued=true;setTimeout(refresh,0);}}
window.addEventListener('vejdanta-storage-change',schedule);window.addEventListener('storage',schedule);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});new MutationObserver(()=>{if(document.getElementById('v161-health-slot')!==lastSlot){lastSlot=document.getElementById('v161-health-slot');if(lastSlot)schedule();}}).observe(main,{childList:true});refresh();
})();
