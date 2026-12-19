/* Presentation-only adapter for legacy stock cards. No storage or business logic. */
(()=>{'use strict';
const root=document.getElementById('main');if(!root)return;
const STOCK=/^(?:[📦📋📊🧾🗃️\s]*)(?:ระบบ\s*)?(?:สต[๊็]อก|stock\b|คลัง(?:วัสดุ|เครื่องมือ|สินค้า)|ประวัติ(?:การ)?(?:รับเข้า|เบิกออก)|รับเข้า\s*[·/–-]\s*เบิกออก|รายการรับเข้า|รายการเบิกออก)/iu;
const clean=s=>(s||'').trim().replace(/\s+/g,' ');
function classify(el){const heading=el.querySelector('h1,h2,h3,h4,.sectiontitle,.section-title');const t=clean(heading?.textContent);return STOCK.test(t)?t:'';}
function wrap(el,title){if(!el.isConnected||el.closest('.vej-compact-stock')||el.closest('details')||el.closest('form')||!el.parentElement)return;const box=document.createElement('details');box.className='vej-compact vej-compact-stock';const sum=document.createElement('summary');const label=document.createElement('span');label.className='vej-compact-title';label.textContent=title;const hint=document.createElement('small');hint.textContent='แตะเพื่อดูรายละเอียดและจัดการสต็อก';sum.append(label,hint);box.append(sum);el.before(box);box.append(el);if(el.contains(document.activeElement))box.open=true;}
function decorate(){for(const box of root.querySelectorAll('.vej-compact-stock'))if(box.children.length===1)box.remove();const candidates=[];for(const el of root.querySelectorAll('section,article,.card,[id*="stock" i]')){if(el.closest('.vej-compact')||el.matches('input,button,select,textarea,table,tbody,tr,td,form')||el.querySelector('.vej-compact-stock'))continue;const title=classify(el);if(title&&el.querySelector('button,input,select,table,.datagrid'))candidates.push([el,title]);}for(const [el,title] of candidates){if(candidates.some(([other])=>other!==el&&other.contains(el)))continue;wrap(el,title);}}
let queued=false;function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;decorate();});}new MutationObserver(schedule).observe(root,{childList:true,subtree:true});schedule();
function reveal(el){for(let p=el?.parentElement;p;p=p.parentElement)if(p.matches('details.vej-compact'))p.open=true;}
root.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a){const id=a.getAttribute('href').slice(1);if(id)reveal(document.getElementById(id));}},true);
root.addEventListener('focusin',e=>reveal(e.target));
})();
