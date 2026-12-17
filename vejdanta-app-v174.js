'use strict';
const {DATA,CHECKLISTS,GUIDES,DEEP_NOTES,ITEMS,RELATIONS,DATA_VERSION,DATA_ISSUES,REFERENCE_LIBRARY,CONTENT_METADATA,QUALITY_REPORT}=window.VEJDANTA_DB || {DATA:[],CHECKLISTS:[],GUIDES:{},DEEP_NOTES:{},ITEMS:[],RELATIONS:{},REFERENCE_LIBRARY:{},CONTENT_METADATA:{},QUALITY_REPORT:{total:0,pending:0,withBackgroundSources:0,withManufacturerIfu:0,withDeepNotes:0,withGuides:0,warnings:['ไม่พบข้อมูลหลัก']},DATA_VERSION:'missing',DATA_ISSUES:['ไม่พบข้อมูลหลัก']};
// v1.1: non-mutating catalog index and pagination; preserve stable IDs in original DATA.
const CATALOG_PAGE_SIZE=12;
let catalogPage=0;
let libraryCategory='all';
let librarySort='original';
let libraryFavoritesOnly=false;
let catalogWarnings=[];
const catalogIds=new Set();
for (const entry of DATA){
 if(!entry||typeof entry.id!=='string'||!entry.id.trim()){catalogWarnings.push('พบรายการไม่มีรหัสเครื่องมือ');continue;}
 if(catalogIds.has(entry.id))catalogWarnings.push('รหัสเครื่องมือซ้ำ: '+entry.id);
 catalogIds.add(entry.id);
 if(!entry.en||!entry.th||!Array.isArray(entry.cats))catalogWarnings.push('ข้อมูลพื้นฐานไม่ครบ: '+entry.id);
}
function catalogSlice(rows){const pages=Math.max(1,Math.ceil(rows.length/CATALOG_PAGE_SIZE));catalogPage=Math.max(0,Math.min(pages-1,catalogPage));return rows.slice(catalogPage*CATALOG_PAGE_SIZE,(catalogPage+1)*CATALOG_PAGE_SIZE)}
function catalogPager(count){const pages=Math.ceil(count/CATALOG_PAGE_SIZE);if(pages<=1)return '';return `<div class="catalog-pager" role="navigation" aria-label="เปลี่ยนหน้าสารานุกรม"><button class="btn white small" data-act="catalog-page" data-step="-1" ${catalogPage===0?'disabled':''}>← ก่อนหน้า</button><span class="catalog-page-count">หน้า ${catalogPage+1} / ${pages}</span><button class="btn white small" data-act="catalog-page" data-step="1" ${catalogPage===pages-1?'disabled':''}>ถัดไป →</button></div>`}
// Keep viewport position when paging the catalog, without changing other navigation behavior.
function turnCatalogPage(step){
 const previousScrollY=window.scrollY||document.documentElement.scrollTop||0;
 catalogPage+=step;
 render();
 requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:previousScrollY,behavior:'instant'})));
}

// v1.1.9 educational catalog quality dashboard: computed observations, NOT clinical certification.
let qualityReturn=null; // remembered only when quality center is opened from a tool detail
let qualityFilter='all';
let priorityFilter='all';
let priorityOrder='priority';
// v1.1.9: local registry is supplementary EVIDENCE METADATA, never an expert endorsement.
function localRegistrySnapshot(){
 const api=window.VEJDANTA_REFERENCE_REGISTRY;
 if(!api)return {items:{},error:'โมดูลทะเบียนเอกสารยังไม่พร้อม'};
 try{const db=api.read();return {items:db.items||{},error:''};}
 catch(e){return {items:{},error:'อ่านทะเบียนเอกสารไม่ได้: '+String(e.message||e)}}
}
function localRegistryStats(toolId,db){
 const items=Array.isArray(db.items[toolId])?db.items[toolId]:[];
 const active=items.filter(x=>!x.archived);
 const demo=active.filter(x=>x.kind==='demo');
 const real=active.filter(x=>x.kind==='real');
 const unclassified=active.filter(x=>!['demo','real'].includes(x.kind));
 return {total:active.length,demo:demo.length,real:real.length,unclassified:unclassified.length,
  pending:real.filter(x=>x.status==='pending').length,needsCheck:real.filter(x=>x.status==='needs-check').length,
  metadataChecked:real.filter(x=>x.status==='metadata-checked').length,
  ifuRegistered:real.filter(x=>x.type==='manufacturer-ifu').length,archived:items.length-active.length};
}
function evidenceLabel(q){return `<span class="q-note">📑 ใช้งาน ${q.local.total} รายการ</span><span class="q-note">🧪 DEMO ${q.local.demo}</span><span class="q-note">📄 เอกสารจริง ${q.local.real} (ยังไม่รับรอง)</span><span class="q-missing">? ยังไม่จัดประเภท ${q.local.unclassified}</span><span class="${q.local.pending+q.local.needsCheck?'q-missing':'q-note'}">${q.local.pending+q.local.needsCheck} เอกสารจริงรอตรวจ</span><span class="q-note">${q.local.ifuRegistered} IFU จริงที่บันทึก (ยังไม่รับรอง)</span>`}
function qualityFlags(d){
 const meta=CONTENT_METADATA[d.id]||{};
 const basic=Boolean(d.id&&d.en&&d.th&&Array.isArray(d.cats)&&d.cats.length&&d.desc&&d.check&&d.safety);
 const examplePhoto=Boolean(PHOTOS[d.id]); // Known example reference only; loading and correct type are NOT verified.
 const refs=Array.isArray(meta.referenceIds)?meta.referenceIds.filter(id=>Boolean(REFERENCE_LIBRARY[id])):[];
 const ifu=meta.manufacturerIfuVerified===true;
 // A self-entered review-log does not certify content. The catalog is explicitly pending expert verification.
 const reviewed=meta.reviewStatus==='expert_verified'&&Boolean(meta.reviewedBy&&meta.reviewedAt);
 const local=localRegistryStats(d.id,localRegistrySnapshot());
 return {basic,examplePhoto,refs,ifu,reviewed,local};
}
// v1.1.9 - editorial work queue. Heuristic for what to REVIEW, never medical risk / approval.
function qualityWork(d){
 const q=qualityFlags(d), missing=[];
 if(!q.basic)missing.push('เติมข้อมูลพื้นฐานและตรวจสอบความหมาย');
 if(!q.refs.length)missing.push(q.local.real?'ตรวจความน่าเชื่อถือของเอกสารจริงที่ลงทะเบียนไว้ ('+q.local.real+' รายการ)':'หาแหล่งอ้างอิงที่ตรวจสอบได้');
 if(!q.examplePhoto)missing.push('จัดหาภาพตัวอย่างและยืนยันว่าเป็นชนิดที่ถูกต้อง');
 if(!q.ifu)missing.push('ตรวจว่ามีคู่มือผู้ผลิตเฉพาะผลิตภัณฑ์หรือไม่ (หากเกี่ยวข้อง)');
 if(!q.reviewed)missing.push('ส่งให้ผู้เชี่ยวชาญตรวจทานตามกระบวนการจริง');
 // A missing generic reference or essential field blocks editorial readiness.
 const level=(!q.basic||!q.refs.length)?'high':(!q.examplePhoto||!q.reviewed)?'medium':'low';
 return {level,missing,rank:{high:0,medium:1,low:2}[level]};
}
function workBadge(level){
 return `<span class="work-badge work-${level}">${level==='high'?'ควรเริ่มก่อน':level==='medium'?'ติดตามต่อ':'ตรวจความครบถ้วน'}</span>`;
}
function qualityWorkSummary(){
 const all=DATA.map(qualityWork);
 return {high:all.filter(x=>x.level==='high').length,medium:all.filter(x=>x.level==='medium').length,low:all.filter(x=>x.level==='low').length};
}
function qualityCounts(){const rows=DATA.map(qualityFlags);return {total:DATA.length,basic:rows.filter(x=>x.basic).length,photo:rows.filter(x=>x.examplePhoto).length,refs:rows.filter(x=>x.refs.length).length,ifu:rows.filter(x=>x.ifu).length,reviewed:rows.filter(x=>x.reviewed).length,registered:rows.reduce((n,x)=>n+x.local.total,0),demo:rows.reduce((n,x)=>n+x.local.demo,0),real:rows.reduce((n,x)=>n+x.local.real,0),unclassified:rows.reduce((n,x)=>n+x.local.unclassified,0),toolsWithRegistered:rows.filter(x=>x.local.total>0).length}}
// v1.1.9: document preparation is a metadata checklist, never scientific or clinical verification.
// v1.2.3: shared category navigation and independently paginated quality panels.
// The category is the FIRST matching primary catalogue group, to count each tool once.
const QUALITY_PAGE_SIZE=8;
let qualityCategory='all';
const qualityPages={readiness:0,coverage:0,queue:0};
function qualityPrimaryCategory(d){
 const cats=Array.isArray(d.cats)?d.cats:[];
 return (typeof CATS!=='undefined'?CATS:[]).find(c=>cats.includes(c[0]))?.[0]||'other';
}
function inQualityCategory(d){return qualityCategory==='all'||qualityPrimaryCategory(d)===qualityCategory;}
function qualityPageView(rows,area){
 const max=Math.max(1,Math.ceil(rows.length/QUALITY_PAGE_SIZE));
 qualityPages[area]=Math.max(0,Math.min(max-1,qualityPages[area]||0));
 return rows.slice(qualityPages[area]*QUALITY_PAGE_SIZE,(qualityPages[area]+1)*QUALITY_PAGE_SIZE);
}
function qualityPager(rows,area){
 const pages=Math.ceil(rows.length/QUALITY_PAGE_SIZE);
 if(pages<=1)return '';
 return `<nav class="v122-pager" aria-label="เปลี่ยนหน้ารายการ${area}"><button type="button" class="btn white small" data-act="v122-page" data-area="${area}" data-step="-1" ${qualityPages[area]===0?'disabled':''}>← ก่อนหน้า</button><span>หน้า ${qualityPages[area]+1} / ${pages}</span><button type="button" class="btn white small" data-act="v122-page" data-area="${area}" data-step="1" ${qualityPages[area]===pages-1?'disabled':''}>ถัดไป →</button></nav>`;
}
function qualityCategoryPicker(){
 const categories=(typeof CATS!=='undefined'?CATS:[]);
 const counts=new Map(categories.map(c=>[c[0],0]));
 for(const d of DATA)counts.set(qualityPrimaryCategory(d),(counts.get(qualityPrimaryCategory(d))||0)+1);
 return `<section id="v122-category" class="v122-category"><div class="v122-category-head"><div><h3>🗂️ แบ่งหมวดงานตรวจคุณภาพ</h3><p class="subtle">เลือกหมวดเพื่อดูเฉพาะรายการที่เกี่ยวข้อง · แต่ละแผงแสดงครั้งละ 8 รายการ</p></div><span class="v122-category-count">${DATA.length} เครื่องมือ</span></div><label for="v122-category-select">หมวดงานทันตกรรม</label><select id="v122-category-select" class="field"><option value="all" ${qualityCategory==='all'?'selected':''}>📚 ทุกหมวด (${DATA.length})</option>${categories.filter(c=>counts.get(c[0])).map(c=>`<option value="${c[0]}" ${qualityCategory===c[0]?'selected':''}>${c[1]} ${esc(c[2])} (${counts.get(c[0])})</option>`).join('')}${counts.get('other')?`<option value="other" ${qualityCategory==='other'?'selected':''}>อื่น ๆ (${counts.get('other')})</option>`:''}</select><div class="v122-category-chips">${categories.filter(c=>counts.get(c[0])).map(c=>`<button type="button" class="v122-category-chip ${qualityCategory===c[0]?'active':''}" data-act="v122-category" data-id="${c[0]}" aria-pressed="${qualityCategory===c[0]}">${c[1]} ${esc(c[2])} <small>${counts.get(c[0])}</small></button>`).join('')}</div></section>`;
}
// v1.2.3: keep the panel's actual viewport offset across DOM replacements.
// Do not use scrollIntoView after filters: it unexpectedly jumps on iPad Chrome.
function keepQualityViewport(anchorId,update){
 const old=window.scrollY||document.documentElement.scrollTop||0;
 const anchor=document.getElementById(anchorId);
 const top=anchor?anchor.getBoundingClientRect().top:null;
 update();
 const restore=()=>{
  const next=anchorId&&document.getElementById(anchorId);
  const desired=(top!==null&&next)?(window.scrollY||document.documentElement.scrollTop||0)+next.getBoundingClientRect().top-top:old;
  window.scrollTo({top:Math.max(0,desired),behavior:'instant'});
 };
 restore();
 requestAnimationFrame(()=>requestAnimationFrame(restore));
}

let readinessFilter='all';
function referenceReadiness(d, snapshot){
 const entries=(snapshot.items[d.id]||[]).filter(e=>!e.archived);
 const real=entries.filter(e=>e.kind==='real');
 const demo=entries.filter(e=>e.kind==='demo').length;
 const unknown=entries.filter(e=>e.kind!=='demo'&&e.kind!=='real').length;
 const tasks=[];
 if(!real.length)tasks.push('ยังไม่มีเอกสารจริงที่ใช้งานอยู่');
 for(const ref of real){
  const missing=[];
  if(!ref.publisher?.trim())missing.push('ผู้เผยแพร่/ผู้ผลิต');
  if(!ref.url?.startsWith('https://'))missing.push('ลิงก์ HTTPS');
  if(!ref.checkedAt)missing.push('วันที่ตรวจข้อมูล');
  if(ref.type==='manufacturer-ifu'&&!ref.model?.trim())missing.push('รุ่นที่ตรงกับ IFU');
  if(ref.status==='pending')missing.push('สถานะรอตรวจสอบ');
  if(ref.status==='needs-check')missing.push('สถานะต้องตรวจทานเพิ่ม');
  if(missing.length)tasks.push((ref.title||'เอกสารไม่ระบุชื่อ')+': '+missing.join(', '));
 }
 const completeMetadata=real.some(ref=>Boolean(ref.publisher?.trim()&&ref.url?.startsWith('https://')&&ref.checkedAt&&ref.status==='metadata-checked'&&(ref.type!=='manufacturer-ifu'||ref.model?.trim())));
 return {d,real:real.length,demo,unknown,tasks,completeMetadata,needsAction:tasks.length>0};
}
function readinessOverview(){
 const snapshot=localRegistrySnapshot();
 const rows=DATA.map(d=>referenceReadiness(d,snapshot));
 return {rows,error:snapshot.error,withReal:rows.filter(r=>r.real>0).length,withMetadata:rows.filter(r=>r.completeMetadata).length,missingReal:rows.filter(r=>!r.real).length,needsAction:rows.filter(r=>r.needsAction).length,waiting:rows.filter(r=>r.real>0&&r.tasks.some(t=>t.includes('รอตรวจสอบ')||t.includes('ตรวจทานเพิ่ม'))).length};
}
function readinessSection(){
 const o=readinessOverview();
 const shown=o.rows.filter(r=>inQualityCategory(r.d)).filter(r=>readinessFilter==='all'||readinessFilter==='missing-real'&&!r.real||readinessFilter==='needs-action'&&r.needsAction||readinessFilter==='waiting'&&r.real>0&&r.tasks.some(t=>t.includes('รอตรวจสอบ')||t.includes('ตรวจทานเพิ่ม'))||readinessFilter==='metadata'&&r.completeMetadata);
 const filters=[['all','ทั้งหมด'],['missing-real','ยังไม่มีเอกสารจริง'],['needs-action','ต้องเติม/ตรวจข้อมูล'],['waiting','รอตรวจสถานะ'],['metadata','ข้อมูลทะเบียนครบอย่างน้อย 1 ฉบับ']];
 return `<section class="v119-panel" id="v119-readiness"><h3>📑 ติดตามความพร้อมทะเบียนอ้างอิง · ${DATA.length} รายการ</h3><p class="subtle">สรุปเฉพาะเอกสารจริงที่ยังใช้งานในเบราว์เซอร์นี้ ไม่รวม DEMO เอกสารเก่าที่ยังไม่จัดประเภท และรายการในคลัง การครบช่องทะเบียน ≠ การยืนยันแหล่งข้อมูลหรือการอนุมัติทางคลินิก</p>
 <div class="v119-progress"><div class="v119-meter" role="progressbar" aria-label="สัดส่วนเครื่องมือที่มีทะเบียนเอกสารจริง" aria-valuemin="0" aria-valuemax="${DATA.length}" aria-valuenow="${o.withReal}"><span style="width:${DATA.length?Math.round(100*o.withReal/DATA.length):0}%"></span></div><strong>${o.withReal} / ${DATA.length}</strong> <small>เครื่องมือที่มีเอกสารจริงอย่างน้อยหนึ่งฉบับ (ยังไม่รับรอง)</small></div>
 <div class="v119-cards"><div><strong>${o.missingReal}</strong><small>ยังไม่มีเอกสารจริง</small></div><div><strong>${o.needsAction}</strong><small>ต้องเติม/ตรวจข้อมูล</small></div><div><strong>${o.waiting}</strong><small>มีสถานะรอตรวจ</small></div><div><strong>${o.withMetadata}</strong><small>ข้อมูลทะเบียนครบ ≥1 ฉบับ</small></div></div>
 ${o.error?`<p class="v115-err">${esc(o.error)}</p>`:''}
 <div class="v119-filters" role="group" aria-label="กรองความพร้อมเอกสาร">${filters.map(([v,label])=>`<button class="btn white small ${readinessFilter===v?'v119-selected':''}" type="button" data-act="readiness-filter" data-id="${v}" aria-pressed="${readinessFilter===v}">${label}</button>`).join('')}</div>
 <p class="subtle">พบ ${shown.length} เครื่องมือในหมวดที่เลือก · กดเปิดเพื่อแก้ไขทะเบียน</p>
 <div class="v119-list">${qualityPageView(shown,'readiness').map(r=>`<article class="v119-item"><div><strong>${esc(r.d.en)}</strong> <span class="subtle">${esc(r.d.th)}</span><p class="subtle">เอกสารจริง ${r.real} · DEMO ${r.demo} · ไม่จัดประเภท ${r.unknown}</p>${r.tasks.length?`<ul>${r.tasks.slice(0,3).map(t=>`<li>${esc(t)}</li>`).join('')}${r.tasks.length>3?`<li>และอีก ${r.tasks.length-3} ประเด็น</li>`:''}</ul>`:'<p class="subtle">ช่องทะเบียนครบตามเกณฑ์ติดตามเบื้องต้น (ยังไม่ตรวจรับรองเนื้อหา)</p>'}</div><button class="btn white small" data-act="readiness-open" data-id="${esc(r.d.id)}">เปิดทะเบียน →</button></article>`).join('')||'<div class="empty">ไม่พบเครื่องมือที่ตรงตัวกรอง</div>'}</div>${qualityPager(shown,'readiness')}</section>`;
}
function qualityMatches(d){const q=qualityFlags(d);return qualityFilter==='all'||qualityFilter==='no-photo'&&!q.examplePhoto||qualityFilter==='no-refs'&&!q.refs.length&&q.local.real===0||qualityFilter==='with-local'&&q.local.total>0||qualityFilter==='pending-local'&&(q.local.pending+q.local.needsCheck)>0||qualityFilter==='demo-local'&&q.local.demo>0||qualityFilter==='unclassified-local'&&q.local.unclassified>0||qualityFilter==='no-ifu'&&!q.ifu||qualityFilter==='pending'&&!q.reviewed||qualityFilter==='basic-incomplete'&&!q.basic;}
function qualityItem(d){const q=qualityFlags(d),w=qualityWork(d);return `<div class="quality-item"><div class="quality-item-head"><strong>${esc(d.en)}</strong><span>${esc(d.th)}</span>${workBadge(w.level)}</div><div class="quality-flags"><span class="${q.basic?'q-ok':'q-missing'}">${q.basic?'✓':'!'} ข้อมูลพื้นฐาน</span><span class="${q.examplePhoto?'q-note':'q-missing'}">${q.examplePhoto?'◐ ภาพตัวอย่าง':'! ยังไม่มีภาพตัวอย่าง'}</span><span class="${q.refs.length?'q-note':'q-missing'}">${q.refs.length?'◐ อ้างอิงทั่วไป':'! ยังไม่มีอ้างอิง'}</span><span class="${q.ifu?'q-ok':'q-missing'}">${q.ifu?'✓ มี IFU ยืนยัน':'! ยังไม่มี IFU ยืนยัน'}</span><span class="${q.reviewed?'q-ok':'q-missing'}">${q.reviewed?'✓ ตรวจสอบโดยผู้เชี่ยวชาญ':'! รอตรวจทาน'}</span>${evidenceLabel(q)}</div><div class="work-actions"><strong>งานที่ควรตรวจต่อ</strong><ul>${w.missing.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>ตรวจสอบการอัปเดตเอกสารล่าสุด</li>'}</ul></div><button class="btn white small" data-act="detail" data-id="${esc(d.id)}">เปิดรายละเอียด →</button></div>`}
function qualityPanel(d){const q=qualityFlags(d);return `<section class="card quality-detail"><div class="sectiontitle">🛡️ รายงานความครบถ้วนของรายการ</div><p class="subtle">สถานะเป็นการตรวจช่องข้อมูลในเดโมเท่านั้น ไม่ใช่การรับรองความถูกต้องทางคลินิก</p><div class="quality-flags"><span class="${q.basic?'q-ok':'q-missing'}">${q.basic?'✓ ข้อมูลพื้นฐานมีครบ':'! ข้อมูลพื้นฐานยังไม่ครบ'}</span><span class="${q.examplePhoto?'q-note':'q-missing'}">${q.examplePhoto?'◐ ลงทะเบียนภาพตัวอย่าง (ยังไม่ยืนยันภาพที่โหลด)':'! ยังไม่มีภาพตัวอย่าง'}</span><span class="${q.refs.length?'q-note':'q-missing'}">${q.refs.length?'◐ มีอ้างอิงทั่วไป '+q.refs.length+' แห่ง':'! ยังไม่มีอ้างอิง'}</span><span class="${q.ifu?'q-ok':'q-missing'}">${q.ifu?'✓ IFU ได้รับการยืนยัน':'! ไม่มี IFU เฉพาะรุ่นที่ยืนยันแล้ว'}</span><span class="${q.reviewed?'q-ok':'q-missing'}">${q.reviewed?'✓ สถานะผู้เชี่ยวชาญยืนยัน':'! รอผู้เชี่ยวชาญตรวจทาน'}</span></div><div class="quality-local-card"><strong>📑 เอกสารที่ลงทะเบียนในเครื่อง</strong><div class="quality-flags">${evidenceLabel(q)}</div><p class="subtle">การตรวจ “ข้อมูลทะเบียน” เป็นการตรวจชื่อ/ผู้เผยแพร่/รุ่น/ลิงก์ ไม่ใช่การตรวจเนื้อหา IFU หรือรับรองโดยผู้เชี่ยวชาญ</p></div><div class="actions"><button class="btn white small" data-act="reference-jump">＋ เพิ่มเอกสารให้เครื่องมือนี้</button><button class="btn white small" data-act="go" data-id="quality">📋 เปิดศูนย์ตรวจคุณภาพ</button></div></section><section id="v115-reference-slot" data-tool-id="${esc(d.id)}"></section>`}
// v1.2.3: Read-only content coverage based solely on already-authored catalog data.
// Field completeness is NOT a clinical review, and registry metadata isn't a certified citation.
let articleCoverageFilter='all';
function articleCoverage(d){
 const m=CONTENT_METADATA[d.id]||{};
 const refs=(Array.isArray(m.referenceIds)?m.referenceIds:[]).filter(id=>Boolean(REFERENCE_LIBRARY[id]));
 const intro=Boolean(d.desc?.trim()&&d.form?.trim()&&d.compat?.trim());
 const precautions=Boolean(d.check?.trim()&&d.safety?.trim());
 const guide=Boolean(GUIDES[d.id]?.how&&GUIDES[d.id]?.prep&&GUIDES[d.id]?.check);
 const deep=Boolean(DEEP_NOTES[d.id]?.identify&&DEEP_NOTES[d.id]?.assist&&DEEP_NOTES[d.id]?.pitfall);
 return {intro,precautions,guide,deep,refs:refs.length,covered:[intro,precautions,guide,deep,refs.length>0].filter(Boolean).length};
}
function articleCoveragePanel(){
 const records=DATA.map(d=>({d,c:articleCoverage(d)}));
 const counts={guide:records.filter(x=>x.c.guide).length,deep:records.filter(x=>x.c.deep).length,refs:records.filter(x=>x.c.refs>0).length,precautions:records.filter(x=>x.c.precautions).length};
 const options=[['all','ทั้งหมด'],['no-guide','ยังไม่มีคู่มือเรียนรู้'],['no-deep','ยังไม่มีบันทึกเชิงลึก'],['no-ref','ยังไม่มีอ้างอิงในฐาน'],['with-guide','มีคู่มือเรียนรู้']];
 const matching=records.filter(({d})=>inQualityCategory(d)).filter(({c})=>articleCoverageFilter==='all'||articleCoverageFilter==='no-guide'&&!c.guide||articleCoverageFilter==='no-deep'&&!c.deep||articleCoverageFilter==='no-ref'&&!c.refs||articleCoverageFilter==='with-guide'&&c.guide);
 const rows=matching.sort((a,b)=>a.c.covered-b.c.covered||a.d.en.localeCompare(b.d.en,'en'));
 return `<section class="v121-panel" id="v121-editorial"><h3>📖 ความครบถ้วนเนื้อหาสารานุกรม · ${DATA.length} รายการ</h3>
 <p class="subtle">ประเมินจากการมีช่องข้อมูลในฐานที่เขียนไว้แล้ว ไม่ได้ประเมินความถูกต้องทางวิชาการ เอกสาร DEMO ไม่ถูกนับเป็นแหล่งอ้างอิง และไม่มีการรับรองผู้เชี่ยวชาญโดยอัตโนมัติ</p>
 <div class="v121-stats"><div><strong>${DATA.length}</strong><small>บทความทั้งหมด</small></div><div><strong>${counts.precautions}</strong><small>มีหัวข้อตรวจสอบและข้อควรระวัง</small></div><div><strong>${counts.guide}</strong><small>มีคู่มือเรียนรู้</small></div><div><strong>${counts.deep}</strong><small>มีเนื้อหาเชิงลึก</small></div><div><strong>${counts.refs}</strong><small>มีอ้างอิงประกอบในฐาน</small></div></div>
 <div class="v121-filters" role="group" aria-label="กรองความครบถ้วนบทความ">${options.map(([id,label])=>`<button class="btn ${articleCoverageFilter===id?'':'white'} small" data-act="v121-filter" data-id="${id}" aria-pressed="${articleCoverageFilter===id}">${label}</button>`).join('')}</div>
 <p class="subtle">พบ ${rows.length} รายการ · เรียงจากบทความที่มีช่องเนื้อหาน้อยก่อน</p>
 <div class="v121-worklist">${qualityPageView(rows,'coverage').map(({d,c})=>`<div class="v121-work"><div><strong>${esc(d.en)}</strong><small>${esc(d.th)} · ${c.covered}/5 หัวข้อมีข้อมูล</small><div class="v121-chips"><span class="${c.guide?'ready':'missing'}">${c.guide?'✓':'!'} คู่มือ</span><span class="${c.deep?'ready':'missing'}">${c.deep?'✓':'!'} เชิงลึก</span><span class="${c.refs?'ready':'missing'}">${c.refs?'✓':'!'} อ้างอิงในฐาน</span></div></div><button class="btn white small" data-act="v121-open" data-id="${esc(d.id)}">อ่านบทความ →</button></div>`).join('')||'<p class="subtle">ไม่มีรายการตามเงื่อนไข</p>'}</div>${qualityPager(rows,'coverage')}
 <p class="subtle">การเติมเนื้อหาครั้งถัดไปควรอ้างจากเอกสารผู้ผลิตหรือแหล่งที่ตรวจสอบได้ ก่อนส่งให้ผู้เชี่ยวชาญทบทวน</p></section>`;
}
function articleReadingCard(d){
 const c=articleCoverage(d),m=CONTENT_METADATA[d.id]||{};
 const refs=(Array.isArray(m.referenceIds)?m.referenceIds:[]).map(id=>REFERENCE_LIBRARY[id]).filter(Boolean);
 const goLink=(id,label)=>`<a class="v121-jump" href="#${id}">${label}</a>`;
 return `<section class="v121-reading" id="v121-reading"><div class="v121-reading-head"><div><h3>📘 แผ่นสรุปบทความ</h3><p class="subtle">เรียบเรียงจากข้อมูลที่มีอยู่ในสารานุกรม ไม่เพิ่มข้อบ่งใช้หรือวิธีปฏิบัติทางคลินิกใหม่</p></div><span class="v121-count">${c.covered}/5 หัวข้อ</span></div>
 <div class="v121-quicklinks">${goLink('v121-facts','ลักษณะและระบบ')} ${goLink('v121-check','ตรวจสอบและระวัง')} ${goLink('v121-evidence','แหล่งอ้างอิง')}</div>
 <div class="v121-reading-grid"><div id="v121-facts"><h4>🦷 ลักษณะและส่วนประกอบ</h4><p>${esc(d.form||'ยังไม่มีข้อมูลในฐาน')}</p><h4>🔧 ระบบหรือความเข้ากันได้</h4><p>${esc(d.compat||'ยังไม่มีข้อมูลในฐาน')}</p></div>
 <div id="v121-check"><h4>🔎 สิ่งที่ต้องตรวจสอบ</h4><p>${esc(d.check||'ยังไม่มีข้อมูลในฐาน')}</p><h4>⚠️ ข้อควรระวังที่บันทึกไว้</h4><p>${esc(d.safety||'ยังไม่มีข้อมูลในฐาน')}</p></div></div>
 <div class="v121-evidence" id="v121-evidence"><strong>📚 สถานะหลักฐานประกอบบทความ</strong><p class="subtle">แหล่งอ้างอิงทั่วไปในฐาน ${refs.length} รายการ · ${c.guide?'มี':'ยังไม่มี'}คู่มือเรียนรู้ · ${c.deep?'มี':'ยังไม่มี'}บันทึกเชิงลึก</p><p class="subtle">ทะเบียนเอกสารที่ผู้ใช้เพิ่มเองอยู่ด้านล่างของหน้า และต้องตรวจที่มา/รุ่น/เนื้อหาแยกต่างหาก เอกสาร DEMO ไม่ใช่หลักฐานวิชาการ</p></div>
 <span class="review-chip">เนื้อหาทั้งหมดยังรอผู้เชี่ยวชาญตรวจทาน · ใช้เพื่อการศึกษา</span></section>`;
}
function qualityPage(){
 const counts=qualityCounts(),work=qualityWorkSummary();
 const filters=[['all','ทั้งหมด'],['no-photo','ขาดภาพตัวอย่าง'],['no-refs','ยังไม่มีอ้างอิงหรือทะเบียน'] ,['with-local','มีทะเบียนในเครื่อง'],['pending-local','ทะเบียนรอตรวจ'],['demo-local','มีเอกสาร DEMO'],['unclassified-local','เอกสารยังไม่จัดประเภท'],['no-ifu','ขาด IFU'],['pending','รอตรวจทาน'],['basic-incomplete','ข้อมูลพื้นฐานไม่ครบ']];
 const levels=[['all','ทุกลำดับ'],['high','ควรเริ่มก่อน'],['medium','ติดตามต่อ'],['low','ตรวจความครบถ้วน']];
 const rows=DATA.filter(d=>inQualityCategory(d)&&qualityMatches(d)&&(priorityFilter==='all'||qualityWork(d).level===priorityFilter))
  .sort((a,b)=>priorityOrder==='name'?a.en.localeCompare(b.en,'en'):(qualityWork(a).rank-qualityWork(b).rank)||a.en.localeCompare(b.en,'en'));
 return `<div class="topline"><button class="back" data-act="${qualityReturn?'quality-return':'go'}" ${qualityReturn?'':'data-id="profile"'}>${qualityReturn?'← กลับไป '+esc(DATA.find(x=>x.id===qualityReturn.toolId)?.en||'เครื่องมือเดิม'):'← โปรไฟล์'}</button></div>${heading('🛡️ ศูนย์ตรวจคุณภาพสารานุกรม')}
 <p class="subtle">แสดงข้อมูลจากฐานสารานุกรมปัจจุบัน ${DATA.length} รายการ ไม่มีการเปลี่ยนสถานะรับรองหรือส่งข้อมูลออกจากเครื่อง</p>
 <div class="quality-summary"><div><strong>${counts.total}</strong><small>ทั้งหมด</small></div><div><strong>${counts.basic}</strong><small>ข้อมูลพื้นฐานครบ</small></div><div><strong>${counts.photo}</strong><small>มีภาพตัวอย่างลงทะเบียน</small></div><div><strong>${counts.refs}</strong><small>มีอ้างอิงทั่วไป</small></div><div><strong>${counts.ifu}</strong><small>IFU ยืนยันแล้ว</small></div><div><strong>${counts.reviewed}</strong><small>ตรวจทานยืนยันแล้ว</small></div></div>
 <div class="quality-local-card"><strong>📑 ทะเบียนเอกสารในเครื่อง</strong><p>มี ${counts.registered} เอกสารที่ยังใช้งานอยู่: DEMO ${counts.demo} · เอกสารจริงที่ยังไม่รับรอง ${counts.real} · ยังไม่จัดประเภท ${counts.unclassified} ใน ${counts.toolsWithRegistered} เครื่องมือ (นับจากข้อมูลในเบราว์เซอร์นี้เท่านั้น)</p><p class="subtle">DEMO และรายการยังไม่จัดประเภทจะไม่ถูกนับเป็นเอกสารจริงในการจัดคิวตรวจ แต่ตัวเลขเอกสารจริงก็ยังไม่ใช่เอกสารที่รับรองแล้ว ข้อมูลที่ลงทะเบียนยังไม่เท่ากับแหล่งอ้างอิงที่ตรวจสอบแล้ว และ IFU ที่ลงทะเบียนยังไม่เท่ากับ IFU ที่ยืนยันความตรงรุ่นแล้ว</p>${localRegistrySnapshot().error?`<p class="v115-err">${esc(localRegistrySnapshot().error)}</p>`:''}</div>
 ${qualityCategoryPicker()}
 <div id="v125-review-center"></div>
 ${readinessSection()}
 ${articleCoveragePanel()}
 <div class="work-queue-heading" id="v122-queue"><h3>📋 ลำดับงานปรับปรุงข้อมูล</h3><p class="subtle">เป็นลำดับเพื่อจัดงานบรรณาธิการ ไม่ใช่คะแนนความปลอดภัย การจัดระดับความเสี่ยงทางคลินิก หรือการรับรองผู้เชี่ยวชาญ</p></div>
 <div class="work-summary"><div class="work-high"><strong>${work.high}</strong><small>ควรเริ่มก่อน</small></div><div class="work-medium"><strong>${work.medium}</strong><small>ติดตามต่อ</small></div><div class="work-low"><strong>${work.low}</strong><small>ตรวจความครบถ้วน</small></div></div>
 <div class="info warn">⚠️ ภาพตัวอย่างอาจยังโหลดไม่ได้หรือไม่ตรงรุ่น; แหล่งอ้างอิงทั่วไปไม่ใช่ IFU; ไม่มีการยืนยันตัวตนผู้เชี่ยวชาญจากชื่อที่ผู้ใช้กรอก และ IFU เฉพาะรุ่นต้องพิจารณาว่าเกี่ยวข้องกับเครื่องมือรายการนั้นหรือไม่</div>
 <label class="fieldlabel" for="work-priority-filter">เลือกลำดับงาน</label><div class="work-filter"><select id="work-priority-filter" class="field" aria-label="เลือกลำดับงาน">${levels.map(([v,label])=>`<option value="${v}" ${priorityFilter===v?'selected':''}>${label}</option>`).join('')}</select><select id="work-sort" class="field" aria-label="เรียงลำดับรายการ"><option value="priority" ${priorityOrder==='priority'?'selected':''}>เรียงตามความสำคัญ</option><option value="name" ${priorityOrder==='name'?'selected':''}>เรียงตามชื่อ A–Z</option></select></div>
 <div class="quality-filter" role="group" aria-label="กรองรายการตามสถานะ">${filters.map(([v,label])=>`<button type="button" class="btn ${qualityFilter===v?'':'white'} small" data-act="quality-filter" data-id="${v}" aria-pressed="${qualityFilter===v}">${label}</button>`).join('')}</div>
 <p class="subtle" id="quality-count">พบ ${rows.length} จาก ${counts.total} รายการ</p><div class="quality-list">${qualityPageView(rows,'queue').map(qualityItem).join('')||'<div class="empty">ไม่พบรายการที่เข้าเงื่อนไขนี้</div>'}</div>${qualityPager(rows,'queue')}
 <p class="subtle">ข้อมูลที่ขาดควรอ้างอิงเอกสารผลิตภัณฑ์จริง และตรวจทานโดยบุคลากรที่มีคุณสมบัติเหมาะสมก่อนใช้งาน</p>`;
}

const CATS=[
['examination','🪞','ตรวจวินิจฉัย','Examination'],['restorative','🦷','อุดฟัน','Restorative'],['extraction','🗜️','ถอนฟัน','Extraction'],['surgery','⚕️','ผ่าฟันคุดและศัลยกรรม','Oral Surgery'],['endo','🔬','รักษารากฟัน','Endodontics'],['perio','🪥','ปริทันต์และขูดหินปูน','Periodontics'],['ortho','😁','จัดฟัน','Orthodontics'],['pros','👑','ฟันปลอมและครอบฟัน','Prosthodontics'],['implant','🔩','รากฟันเทียม','Implantology'],['pediatric','🧸','ทันตกรรมเด็ก','Pediatric Dentistry'],['esthetic','✨','ทันตกรรมเพื่อความงาม','Esthetic Dentistry'],['imaging','🩻','เอกซเรย์และสแกน','Dental Imaging'],['rotary','⚙️','Handpiece และ Bur','Rotary Instruments'],['materials','🧪','วัสดุทันตกรรม','Dental Materials'],['infection','🛡️','ควบคุมการติดเชื้อ','Infection Control'],['equipment','🪑','อุปกรณ์ประจำยูนิต','Dental Equipment']];
// ข้อมูลเพื่อการเรียนรู้เบื้องต้น ไม่ใช่คู่มือหัตถการหรือฐานข้อมูลรุ่นผู้ผลิตที่ผ่านการรับรอง
// DATA maintained in the separate vejdanta-data-v05.js file.

// v0.5: educational example preparation lists, NOT verified clinic protocols.
// Local checklist state intentionally not persisted: no patient-specific workflow should be stored.
const SOURCES=[
{label:'CDC · Standard Precautions',url:'https://www.cdc.gov/dental-infection-control/hcp/summary/standard-precautions.html'},
{label:'CDC · Sterilization and Disinfection',url:'https://www.cdc.gov/dental-infection-control/hcp/summary/sterilization-disinfection.html'},
{label:'AAE · Dental Dams (via AAE guidelines index)',url:'https://www.aae.org/specialty/clinical-resources/guidelines-position-statements/'}
];
// CHECKLISTS maintained in the separate vejdanta-data-v05.js file.
let selectedChecklist='exam';let checklistMarks={};
function checklistPage(){const chosen=CHECKLISTS.find(x=>x.id===selectedChecklist)||CHECKLISTS[0];const done=checklistMarks[chosen.id]||[];return `<div class="topline"><button class="back" data-act="go" data-id="home">‹ กลับหน้าแรก</button></div>${heading('🧰 เช็กลิสต์เตรียมเครื่องมือ')}<p class="subtle">เลือกงานที่ต้องการทบทวน (ตัวอย่างเพื่อการเรียนรู้ ไม่ใช่คำสั่งปฏิบัติทางคลินิก)</p><div class="check-grid">${CHECKLISTS.map(c=>`<button class="check-option ${c.id===chosen.id?'selected':''}" data-act="checkpick" data-id="${c.id}"><strong>${c.icon} ${esc(c.name)}</strong><br><span class="subtle">${esc(c.desc)}</span></button>`).join('')}</div><div class="card"><div class="sectiontitle">${chosen.icon} ${esc(chosen.name)}</div><span class="review-chip">รอคลินิกตรวจทาน · ตัวอย่างเพื่อการศึกษา</span><p class="subtle">ทำเครื่องหมายในหน้านี้เพื่อฝึกทบทวนเท่านั้น ไม่ใช่บันทึกผู้ป่วยหรือหลักฐานความพร้อมทางคลินิก</p><div class="subtle" id="progressText">ทำเครื่องหมายแล้ว ${done.length} / ${chosen.tasks.length}</div>${chosen.tasks.map((t,i)=>`<label class="check-box"><input type="checkbox" data-check="${chosen.id}" data-step="${i}" ${done.includes(i)?'checked':''}><span>${esc(t)}</span></label>`).join('')}<div class="actions" style="margin-top:14px"><button class="btn white" data-act="clearcheck">ล้างเครื่องหมาย</button><button class="btn ghost" data-act="go" data-id="library">เปิดสารานุกรม</button></div><div class="info warn">⚠️ รายการนี้เป็นเพียงแม่แบบสำหรับฝึกทบทวน ต้องใช้คำสั่งทันตแพทย์ แนวทางสถานพยาบาล และ IFU ของรุ่นเครื่องมือจริงเป็นหลัก ไม่บันทึกข้อมูลผู้ป่วยหรือข้อมูลส่วนบุคคลในหน้านี้</div></div><div class="card"><div class="sectiontitle">📚 แหล่งอ้างอิงทั่วไป</div><ul class="reference-list">${SOURCES.map(r=>`<li><a href="${r.url}" target="_blank" rel="noopener noreferrer">${esc(r.label)} ↗</a></li>`).join('')}</ul><p class="subtle">อ้างอิงหลักการควบคุมการติดเชื้อและการแยกฟันเท่านั้น ส่วนรายการแต่ละงานยังรอผู้เชี่ยวชาญและคลินิกตรวจทาน</p></div>`}
// เก็บข้อมูลเดิมของ v0.1 ไว้เพื่อไม่ให้รายการโปรดหรือชื่อคลินิกหาย

// รายการเสริมและคำแนะนำจาก v0.2.8 รวมกับสารานุกรมหน้าเดิม
// ITEMS are in vejdanta-data-v071.js

// GUIDES maintained in the separate vejdanta-data-v05.js file.
const LOCAL_PHOTOS={round:"round-bur.jpg",kfile:"k-file.jpg",hfile:"h-file.jpg"};
const PHOTOS={
round:{file:'Round bur head bur.jpg',hash:'06213a46ae698f535eb7caa7ce09fc97',note:'หัวกรอทรงกลม',quality:'specific'},
fissure:{file:'Diamond burs.jpg',hash:'b96af70fb13b7fc9eb1982b9211de216',note:'ภาพกลุ่มหัวกรอเพชร ไม่ใช่ภาพ Fissure Bur ที่ยืนยันรุ่นแล้ว',quality:'group'},
flame:{file:'Diamond burs.jpg',hash:'b96af70fb13b7fc9eb1982b9211de216',note:'ภาพกลุ่มหัวกรอเพชร ไม่ใช่ภาพ Flame Diamond Bur ที่ยืนยันรุ่นแล้ว',quality:'group'},
kfile:{file:'K-files 001.jpg',hash:'f69943601c36506dc1bc68638573313c',note:'ภาพชุดตะไบ K-File อยู่ลำดับที่ 3 จากซ้าย',quality:'specific'},
hfile:{file:'Hedstrom 20-25-30.jpg',hash:'a1ac0525fd77777a698d10357d2654d8',note:'ตัวอย่างตะไบ H-File',quality:'specific'},
gutta:{file:'Stifte Guttapercha.jpg',hash:'4b9e69c4496757573fb87362ed1524f8',note:'ตัวอย่าง Gutta-Percha Point',quality:'specific'},
mirror:{file:'Dental Mirror 01.jpg',hash:'04a53c19eb4adf2d319a490cdc6a45b6',note:'ตัวอย่างกระจกส่องปาก',quality:'specific'},
explorer:{file:'Dental explorer 05-09-08.jpg',hash:'a78d3e4b5beb69973adc4c4c60056a39',note:'ตัวอย่าง Dental Explorer',quality:'specific'},
forceps:{file:'Dental extraction forceps.jpg',hash:'386ac01aabe5f03f7ed56f7501ef6de7',note:'ตัวอย่างคีมถอนฟัน',quality:'specific'},
elevator:{file:'Warwick james dental elevators.jpg',hash:'6a35afc7530f171517f8b1c8fe5c31c5',note:'ตัวอย่าง Warwick James dental elevators',quality:'specific'},
matrix:{file:'Shika-X 24- 3rd Dental Battalion Conducts Army Go-Pack Training (8769808).jpg',hash:'317d1a6f2e81c4286dc0ffa60673f6b1',note:'ภาพการใส่ Tofflemire matrix band ในตัวจับ ไม่ใช่ภาพแถบเดี่ยว',quality:'context'},
scaler:{file:'Scaler - top.jpg',hash:'4e28f79e32b0cffe392c59c066f4865c',note:'ภาพปลายเครื่องมือขูดหินปูน ไม่ยืนยันว่าเป็น sickle scaler รุ่นเฉพาะ',quality:'group'}
};
function illustration(kind){let h={ball:'<circle cx="110" cy="36" r="19"/>',cylinder:'<rect x="95" y="17" width="30" height="49" rx="4"/>',flame:'<path d="M110 9 Q133 36 113 65 Q90 48 110 9Z"/>',file:'<path d="M102 12 L118 12 L113 78 L107 78Z"/><path d="M103 25L117 33 M104 37L116 45 M105 49L115 57 M106 61L114 68" stroke="#fff" stroke-width="2"/>',cone:'<path d="M110 8L119 80H101Z"/>',mirror:'<circle cx="110" cy="31" r="25"/><circle cx="110" cy="31" r="19" fill="#e1f5ff"/>',hook:'<path d="M110 80 L110 24 Q110 9 129 13" fill="none" stroke-width="9" stroke-linecap="round"/>',forceps:'<path d="M104 85L95 27L90 14 M116 85L125 27L130 14" fill="none" stroke-width="8" stroke-linecap="round"/>',band:'<ellipse cx="110" cy="40" rx="30" ry="18" fill="none" stroke-width="9"/>'}[kind]||'';return '<svg viewBox="0 0 220 120" role="img" aria-label="ภาพวาดแสดงรูปร่างโดยสังเขป ไม่ใช่รูปผลิตภัณฑ์จริง"><g fill="#669cbf" stroke="#477b9e">'+h+'<path d="M106 78L106 111M114 78L114 111" stroke="#8aadc6" stroke-width="5" stroke-linecap="round"/></g><text x="110" y="119" text-anchor="middle" font-size="9" fill="#527f9c">ภาพสเก็ตช์ประกอบเท่านั้น</text></svg>'}
function photoUrlList(info){
  const local=Object.entries(PHOTOS).find(([k,v])=>v===info);
  const localUrl=local?LOCAL_PHOTOS[local[0]]:null;
  const name=info.file.replaceAll(' ','_');
  const hash=info.hash;
  const direct=hash?'https://upload.wikimedia.org/wikipedia/commons/'+hash.slice(0,1)+'/'+hash.slice(0,2)+'/'+encodeURIComponent(name):null;
  return [localUrl,direct,
   'https://commons.wikimedia.org/wiki/Special:Redirect/file/'+encodeURIComponent(info.file),
   'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(info.file)
  ].filter(Boolean);
}
function imageAttrs(info){
  const urls=photoUrlList(info);
  return `src="${esc(urls[0])}" data-sources="${esc(JSON.stringify(urls))}" data-source-index="0" onload="photoLoadSuccess(this)" onerror="photoLoadError(this)"`;
}
function photoLoadSuccess(img){
  const wrap=img.closest('.tool-pic,.photo-icon');
  if(wrap)wrap.classList.add('ready');
}
function photoLoadError(img){
  const wrap=img.closest('.tool-pic,.photo-icon');
  if(!wrap)return;
  let sources=[];
  try{sources=JSON.parse(img.dataset.sources||'[]')}catch(e){}
  const next=Number(img.dataset.sourceIndex||0)+1;
  if(next<sources.length){img.dataset.sourceIndex=String(next);img.src=sources[next];return;}
  wrap.classList.add('failed');
  wrap.classList.remove('ready');
  img.removeAttribute('src');
  const tag=wrap.querySelector('.photo-status-inline');
  if(tag)tag.textContent='ภาพจริงโหลดไม่ได้ · ใช้ภาพสเก็ตช์แทน (ไม่มีรูปเสีย)';
}
function photoSource(id){const p=PHOTOS[id];return p?photoUrlList(p)[0]:null;}
function photoUrlPage(p){return 'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(p.file).replace(/%20/g,'_')}
function toolPhoto(d){
 const p=PHOTOS[d.id];
 const entry=ITEMS.find(x=>x.id===(d.id==='sickle'?'scaler':d.id));
 if(!p)return `<div class="tool-pic"><div class="photo-fallback"><span style="font-size:70px">${esc(d.icon)}</span><span class="photo-status-inline">ยังไม่มีภาพถ่ายยืนยันประเภท</span></div></div>`;
 const label=p.quality==='specific'?'ภาพตัวอย่างตรงประเภทเครื่องมือ':p.quality==='context'?'ภาพตัวอย่างขณะใช้งาน (ไม่ใช่ภาพแยกชิ้น)':'ภาพในกลุ่มเครื่องมือเดียวกัน ยังไม่ยืนยันชนิดเฉพาะ';
 const drawing=entry?illustration(entry.kind):`<span style="font-size:75px">${esc(d.icon)}</span>`;
 return `<div class="tool-pic"><div class="photo-fallback">${drawing}<span class="photo-status-inline">ภาพสเก็ตช์สำรอง · กำลังตรวจการโหลดภาพจริง</span></div><img ${imageAttrs(p)} loading="eager" decoding="async" alt="${esc(p.note)}"></div><div class="image-status">${esc(label)} · ${esc(p.note)} · <a target="_blank" rel="noopener noreferrer" href="${esc(photoUrlPage(p))}">ดูภาพต้นฉบับและสิทธิ์การใช้ ↗</a></div>`;
}
function toolIcon(d){
 const p=PHOTOS[d.id];
 if(!p)return `<span class="emoji">${esc(d.icon)}</span>`;
 return `<span class="emoji photo-icon"><span class="icon-sketch">${esc(d.icon)}</span><img ${imageAttrs(p)} loading="lazy" decoding="async" alt=""></span>`;
}

// v1.3.3: mixed text/image quiz. A source photo is eligible only after its local
// image metadata was marked "checked", it remains unchanged, and it is not DEMO.
// That is NOT a clinical or professional certification of what the photo depicts.
const QUIZ_LENGTH=10;
let quizQuestions=[],quizIndex=0,quizChosen=null,quizConfirmed=false,quizFinished=false,quizAnswers=[];
let quizCategory='all';
let quizDifficulty='all'; // all | basic | intermediate | advanced; choose per exam only
function quizCategoryItems(){const ids=new Set(DATA.filter(d=>quizCategory==='all'||d.cats.includes(quizCategory)).map(d=>d.id));return ITEMS.filter(x=>x&&x.id&&x.th&&x.en&&ids.has(x.id));}
function quizCategoryUi(){
 const counts=CATS.map(c=>[c,DATA.filter(d=>d.cats.includes(c[0])).length]);
 return `<section class="vej134-category"><div><h3>🎯 เลือกหมวดงานทันตกรรม</h3><p class="subtle">เลือกฝึกเฉพาะหมวด หรือสุ่มทุกหมวด · เปลี่ยนหมวดจะเริ่มข้อสอบใหม่โดยไม่ลบประวัติคะแนน</p></div><label for="vej134-quiz-category">หมวดสำหรับรอบนี้</label><select id="vej134-quiz-category" class="field"><option value="all" ${quizCategory==='all'?'selected':''}>🌐 สุ่มทุกหมวด · 10 ข้อ</option>${counts.map(([c,n])=>`<option value="${esc(c[0])}" ${quizCategory===c[0]?'selected':''}>${c[1]} ${esc(c[2])} · ${n} เครื่องมือ</option>`).join('')}</select><label for="vej135-quiz-level">ระดับความยากสำหรับรอบนี้</label><select id="vej135-quiz-level" class="field"><option value="all" ${quizDifficulty==='all'?'selected':''}>🌐 สุ่มทุกระดับ (รูปแบบเดิม)</option><option value="basic" ${quizDifficulty==='basic'?'selected':''}>🌱 พื้นฐาน · ชื่อและภาพเครื่องมือ</option><option value="intermediate" ${quizDifficulty==='intermediate'?'selected':''}>📘 ปานกลาง · คลังคำถามที่ตรวจทาน</option><option value="advanced" ${quizDifficulty==='advanced'?'selected':''}>🧠 ขั้นสูง · คลังคำถามที่ตรวจทาน</option></select><p class="subtle">ปานกลางและขั้นสูงใช้เฉพาะคำถามในคลังที่ระบุระดับไว้และตรวจข้อมูลแล้ว · ไม่สร้างคำถามคลินิกอัตโนมัติ</p>${quizCategory==='all'?'<p class="subtle">โหมดรวมใช้ข้อสอบเดิม 10 ข้อ พร้อมคำถามภาพและคำถามจากคลัง</p>':`<p class="subtle">โหมดเฉพาะหมวด: ${quizCategoryItems().length} เครื่องมือ · ไม่ปนกับหมวดอื่น · จำนวนข้อขึ้นกับข้อมูลที่มี</p>`}</section>`;
}

function quizShuffle(items){const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function quizApprovedPhotos(){
 const images=window.VEJDANTA_IMAGES,review=window.VEJDANTA_IMAGE_REVIEW,evidence=window.VEJDANTA_IMAGE_EVIDENCE;
 if(!images||!review||!evidence||typeof review.fingerprint!=='function')return [];
 try{
  const imageDb=images.read(), reviewDb=review.read(), seen=new Set(), photos=[];
  for(const tool of ITEMS){
   const files=imageDb.items?.[tool.id]||[];
   const eligible=files.filter(im=>{
    const record=reviewDb.items?.[tool.id]?.[im.id];
    return im.kind==='real'&&!!String(im.source||'').trim()&&record?.status==='checked'&&record.fingerprint===review.fingerprint(im)
     &&evidence.isEligible(tool.id,im)
     &&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(im.data);
   });
   if(!eligible.length||seen.has(tool.id))continue;
   seen.add(tool.id);photos.push({tool,image:quizShuffle(eligible)[0]});
  }
  return photos;
 }catch(e){return [];}
}
function quizNew(){
 const pool=ITEMS.filter(x=>x&&x.id&&x.th&&x.en);
 const scoped=quizCategoryItems();
 const catMode=quizCategory!=='all';
 const bank=(window.VEJDANTA_QUESTION_BANK?.eligible?.()||[]).filter(x=>!catMode||(x.toolId&&scoped.some(t=>t.id===x.toolId)));
 // Earlier question-bank entries had no difficulty field; keep them eligible
 // as intermediate, rather than silently changing their original review status.
 const custom=bank.filter(x=>quizDifficulty==='all'||(x.difficulty||'intermediate')===quizDifficulty);
 const maxCustom=quizDifficulty==='all'?5:QUIZ_LENGTH;
 const extra=quizShuffle(custom).slice(0,Math.min(maxCustom,QUIZ_LENGTH));
 const linked=new Set(extra.map(x=>x.toolId).filter(Boolean));
 const wantTools=quizDifficulty==='all'||quizDifficulty==='basic';
 const imageChoices=wantTools?quizShuffle(quizApprovedPhotos().filter(x=>!linked.has(x.tool.id)&&(!catMode||scoped.some(y=>y.id===x.tool.id)))).slice(0,Math.min(5,QUIZ_LENGTH-extra.length)):[];
 const imageIds=new Set(imageChoices.map(x=>x.tool.id));
 const textChoices=wantTools?quizShuffle((catMode?scoped:pool).filter(x=>!imageIds.has(x.id)&&!linked.has(x.id))).slice(0,QUIZ_LENGTH-imageChoices.length-extra.length):[];
 const choices=quizShuffle([
  ...imageChoices.map(x=>({item:x.tool,image:x.image})),
  ...textChoices.map(x=>({item:x,image:null})),
  ...extra.map(x=>({custom:x}))
 ]);
 // Distractors may come from all categories; question topics remain scoped.
 quizQuestions=choices.map(({item,image,custom},i)=>{
  if(custom)return {id:'custom-'+custom.id,kind:'custom',prompt:custom.question,question:'เลือกคำตอบที่ถูกต้องหนึ่งข้อ',image:null,answer:custom.correct,options:quizShuffle([custom.correct,...custom.wrong]),toolId:custom.toolId||''};
  const useThai=i%2===1;
  const field=image?'th':(useThai?'en':'th');
  const others=quizShuffle(pool.filter(x=>x.id!==item.id&&x[field]!==item[field]));
  const options=[item[field]];
  for(const other of others)if(!options.includes(other[field]))options.push(other[field]);
  return {id:item.id,toolId:item.id,kind:image?'image':'text',
   prompt:image?'ภาพนี้คือเครื่องมืออะไร?':(useThai?item.th:item.en),
   question:image?'เลือกชื่อภาษาไทยของเครื่องมือในภาพ':(useThai?'ชื่อภาษาอังกฤษของเครื่องมือนี้คืออะไร?':'ชื่อภาษาไทยของเครื่องมือนี้คืออะไร?'),
   image:image?image.data:null,answer:item[field],options:quizShuffle(options.slice(0,4))};
 });
 quizIndex=0;quizChosen=null;quizConfirmed=false;quizFinished=false;quizAnswers=[];
}
function quizScore(){return quizAnswers.filter(x=>x&&x.correct).length;}
function quizRenderKeepPosition(callback){
 const card=document.getElementById('quiz-card');
 const offset=card?card.getBoundingClientRect().top:null;
 const before=window.scrollY||0;
 callback();render();
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const next=document.getElementById('quiz-card');
  const top=next&&offset!==null?Math.max(0,(window.scrollY||0)+next.getBoundingClientRect().top-offset):before;
  window.scrollTo({top,behavior:'instant'});
 }));
}
function quizPage(){
 if(!quizQuestions.length)quizNew();
 const total=quizQuestions.length;
 const photoCount=quizQuestions.filter(q=>q.kind==='image').length;
 if(!total)return `<div class="topline"><button class="back" data-act="go" data-id="home">← กลับหน้าแรก</button></div>${heading('📝 ทบทวนความรู้')}${endo172aHubLink()}${quizCategoryUi()}<section class="card vej129-quiz" id="quiz-card"><div class="empty">หมวดหรือระดับนี้ยังไม่มีคำถามพร้อมใช้งาน กรุณาเปลี่ยนหมวด/ระดับ หรือเพิ่มคำถามที่ระบุระดับและตรวจทานแล้ว</div></section><div id="v132-bank-slot"></div>`;
 if(quizFinished){
  const score=quizScore(),percent=total?Math.round(score/total*100):0;
  const title=score>=9?'ยอดเยี่ยม 🏆':score>=6?'ผ่านเกณฑ์ฝึกหัด 🌟':'ทบทวนเพิ่มเติมได้ 📚';
  return `<div class="topline"><button class="back" data-act="go" data-id="home">← กลับหน้าแรก</button></div>${heading('📝 ทบทวนความรู้')}${endo172aHubLink()}${quizCategoryUi()}<section class="card vej129-quiz" id="quiz-card"><div class="vej129-summary"><h3>🎓 สรุปคะแนนทบทวนความรู้</h3><strong>${score} / ${total}</strong><p>${esc(title)}</p><p>ตอบถูก ${score} ข้อ · ตอบผิด ${total-score} ข้อ · ${percent}%</p><p>คำถามภาพ ${photoCount} ข้อ · คำถามไม่มีภาพ ${total-photoCount} ข้อ</p>${total<10?'<p>รอบนี้มีคำถามไม่ถึง 10 ข้อ จึงไม่บันทึกในประวัติคะแนนสิบข้อ</p>':''}</div><h3>📚 เฉลยทั้ง ${total} ข้อ</h3>${quizQuestions.map((q,i)=>{const record=quizAnswers[i];return `<div class="vej129-review-row"><span class="${record?.correct?'vej129-correct':'vej129-wrong'}">${record?.correct?'✓':'✕'}</span><div><strong>ข้อ ${i+1}. ${q.kind==='image'?'🖼️ ภาพเครื่องมือ':'📝 '+esc(q.prompt)}</strong><small>${esc(q.question)}<br>ท่านตอบ: ${esc(record?.choice||'ไม่ได้ตอบ')}<br>คำตอบที่ถูก: ${esc(q.answer)}</small></div></div>`}).join('')}<button class="btn vej129-full" data-act="quiz-reset">↻ รีเซ็ตคะแนนและสุ่มข้อสอบใหม่</button></section><div class="vej-learn-cta"><button class="btn white" data-act="go" data-id="learning">📊 ประวัติคะแนนและสถิติ</button></div><div id="v132-bank-slot"></div><p class="preview-guide">แบบฝึกนี้ไม่ยืนยันชนิดเครื่องมือหรือสมรรถนะทางคลินิก · ภาพคัดจากรายการที่ลงทะเบียนเป็นภาพจริงและมีสถานะตรวจข้อมูลภาพแล้วภายในเครื่องนี้</p>`;
 }
 const q=quizQuestions[quizIndex],score=quizScore();
 return `<div class="topline"><button class="back" data-act="go" data-id="home">← กลับหน้าแรก</button></div>${heading('📝 ทบทวนความรู้')}${endo172aHubLink()}${quizCategoryUi()}<section class="card vej129-quiz" id="quiz-card"><div class="vej129-quiz-head"><span>ข้อ ${quizIndex+1} / ${total} · ${q.kind==='image'?'🖼️ คำถามภาพ':q.kind==='custom'?'📖 คำถามจากคลัง':'📝 คำถามปกติ'}</span><strong>คะแนนที่ยืนยัน ${score} / ${total}</strong></div><div class="vej129-progress"><span style="width:${(quizIndex+1)/total*100}%"></span></div><p class="subtle">${quizCategory==='all'?'สุ่มทุกหมวด':'ฝึกเฉพาะหมวดที่เลือก'} · ${({all:'สุ่มทุกระดับ',basic:'พื้นฐาน',intermediate:'ปานกลาง',advanced:'ขั้นสูง'})[quizDifficulty]} · ภาพ ${photoCount} ข้อ · ข้อความ ${total-photoCount} ข้อ${total<10?' · มีคำถามพร้อมใช้งานไม่ถึง 10 ข้อ':''}</p><h3 class="vej129-question">${esc(q.prompt)}</h3>${q.kind==='image'?`<figure class="vej130-photo"><img src="${q.image}" alt="ภาพเครื่องมือสำหรับคำถามทายชื่อ โดยซ่อนชื่อจนกว่าจะยืนยันคำตอบ" loading="eager"><figcaption>ภาพจากทะเบียนในอุปกรณ์นี้ · ตรวจข้อมูลภาพภายในระบบแล้ว (ไม่ใช่การรับรองทางคลินิก)</figcaption></figure>`:''}<p>${esc(q.question)}</p><div role="group" aria-label="ตัวเลือกคำตอบ">${q.options.map((option,i)=>{const chosen=quizChosen===option;const cls=quizConfirmed?(option===q.answer?' good':chosen?' bad':''):(chosen?' selected':'');return `<button type="button" class="quiz-option vej129-choice${cls}" data-act="quiz-select" data-option="${i}" aria-pressed="${chosen?'true':'false'}" ${quizConfirmed?'disabled':''}><b>${'กขคง'[i]||i+1}.</b> ${esc(option)}</button>`}).join('')}</div>${quizConfirmed?`<div class="vej129-explanation ${quizChosen===q.answer?'success':'error'}" role="status"><strong>${quizChosen===q.answer?'✅ ตอบถูกต้อง +1 คะแนน':'❌ คำตอบนี้ยังไม่ถูกต้อง'}</strong><div>เฉลย: ${esc(q.answer)}</div></div><button class="btn vej129-full" data-act="quiz-next">${quizIndex+1===total?'สรุปคะแนนทั้งหมด →':'ข้อถัดไป →'}</button>`:`<button class="btn vej129-full" data-act="quiz-confirm" ${quizChosen===null?'disabled':''}>✓ ยืนยันคำตอบ</button>`}<button class="btn white vej129-full vej129-reset" data-act="quiz-reset">↻ รีเซ็ตคะแนนและเริ่มใหม่</button></section><div class="vej-learn-cta"><button class="btn white" data-act="go" data-id="learning">📊 ประวัติคะแนนและสถิติ</button></div><div id="v132-bank-slot"></div><p class="preview-guide">ภาพ DEMO ภาพที่รอตรวจ และภาพที่ถูกแก้หลังตรวจไม่ถูกนำมาออกข้อสอบ · เลือกคำตอบแล้วไม่เลื่อนขึ้นบนสุด</p>`;
}
// เพิ่มรายการที่พบใน v0.2 แต่ยังไม่มีในข้อมูล v0.1
// The two scalers are different: Sickle is a manual scaler, Ultrasonic tip attaches to a powered handpiece.
// Keep the non-specific manual scaler photo only on the Sickle entry.
PHOTOS.sickle={...PHOTOS.scaler, note:'ภาพตัวอย่างปลายเครื่องมือขูดหินปูนแบบมือ ยังไม่ยืนยันชนิดย่อยว่าเป็น Sickle Scaler',quality:'group'};
delete PHOTOS.scaler;
function cleanClinicAliases(value) {
 const result = {};
 for (const item of DATA.filter(d => d.clinicAlias)) {
   if (!Object.prototype.hasOwnProperty.call(value || {}, item.id)) continue;
   const name = value[item.id];
   if (name === null) result[item.id] = null;
   else if (typeof name === 'string' && name.trim()) result[item.id] = name.trim().slice(0,60);
 }
 return result;
}
const STORE='vejdanta-demo-merged-v04';let state={name:'Userdemo',favorites:[],aliases:{},clinicAliases:{}};try{const raw=window.VEJDANTA_LOCAL.storage.getItem(STORE);const oldRaw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-demo-v01');const recentRaw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta_v02_local');const x=JSON.parse(raw||oldRaw||recentRaw||'{}');if(x&&typeof x==='object'){state.name=String(x.name||'Userdemo').slice(0,40);state.clinic=typeof x.clinic==='string'?x.clinic.slice(0,80):'';state.avatar=window.VEJDANTA_LOCAL.validAvatar(x.avatar)?x.avatar:'';state.favorites=(Array.isArray(x.favorites)?x.favorites:Array.isArray(x.favs)?x.favs:[]).filter(id=>DATA.some(d=>d.id===id));state.clinicAliases=cleanClinicAliases(x.clinicAliases);state.aliases={};if(x.aliases&&typeof x.aliases==='object'){for(const [k,v] of Object.entries(x.aliases)){if(DATA.some(d=>d.id===k)){state.aliases[k]=(Array.isArray(v)?v:[v]).filter(z=>typeof z==='string').map(z=>z.slice(0,60))}}}}}catch(e){}let page=window.VEJDANTA_LOCAL.consumeProfileReturn()?'profile':'home',category=null,detail=null,search='',imageUrl=null;
window.VEJDANTA_PROFILE_SNAPSHOT=()=>JSON.parse(JSON.stringify(state));
// Hotfix: update live state after storage succeeds, without navigating or reloading.
window.VEJDANTA_PROFILE_APPLY=(next,fields)=>{state=next;if(Object.keys(fields).every(k=>k==='avatar'))return;const y=window.scrollY;const current=page;render();toast('บันทึกโปรไฟล์แล้ว');requestAnimationFrame(()=>requestAnimationFrame(()=>{if(page===current)window.scrollTo({top:y,behavior:'instant'});}));};
// Keep the immediate origin when entering the scan screen, including instrument context.
let scanReturn=null;
const $=id=>document.getElementById(id);const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const persist=()=>{try{window.VEJDANTA_LOCAL.storage.setItem(STORE,JSON.stringify(state));return true;}catch(e){toast('บันทึกข้อมูลไม่สำเร็จ');return false;}};const catBy=id=>CATS.find(c=>c[0]===id);const aliasOf=id=>Array.isArray(state.aliases[id])?state.aliases[id]:[];
// v1.4.8: local reading history. Separate key, never changes favorites or scores.
const VIEW_HISTORY_KEY='vejdanta-reading-history-v148', VIEW_HISTORY_LIMIT=20;
let viewedHistory=[],viewHistoryStorageOK=true,lastRenderedTool=null;
function cleanViewedHistory(raw){
 if(!Array.isArray(raw))return [];
 const seen=new Set(),rows=[];
 for(const v of raw){if(!v||typeof v.id!=='string'||!catalogIds.has(v.id)||seen.has(v.id)||!Number.isFinite(v.at)||v.at<=0||v.at>8640000000000000)continue;seen.add(v.id);rows.push({id:v.id,at:v.at});if(rows.length===VIEW_HISTORY_LIMIT)break;}return rows;
}
try{viewedHistory=cleanViewedHistory(JSON.parse(window.VEJDANTA_LOCAL.storage.getItem(VIEW_HISTORY_KEY)||'[]'));}catch(e){viewHistoryStorageOK=false;}
function writeViewedHistory(rows){viewedHistory=cleanViewedHistory(rows);try{window.VEJDANTA_LOCAL.storage.setItem(VIEW_HISTORY_KEY,JSON.stringify(viewedHistory));viewHistoryStorageOK=true;}catch(e){viewHistoryStorageOK=false;}return viewHistoryStorageOK;}
function trackViewedTool(id){if(!catalogIds.has(id))return;writeViewedHistory([{id,at:Date.now()},...viewedHistory.filter(v=>v.id!==id)]);}
function readingHistoryLink(){return `<div style="display:flex;justify-content:flex-end;margin:4px 0 10px"><button class="btn white small" data-act="go" data-id="reading-history" aria-label="ประวัติการเข้าชม ${viewedHistory.length} รายการ">◷ ประวัติการเข้าชม · ${viewedHistory.length}</button></div>`;}
function readingHistoryPage(){return `<div class="topline"><button class="back" data-act="go" data-id="home">← หน้าแรก</button>${viewedHistory.length?'<button class="btn white small" data-act="clear-reading-history">ล้างประวัติ</button>':''}</div>${heading('◷ ประวัติการเข้าชม')}<p class="subtle">${viewedHistory.length} / ${VIEW_HISTORY_LIMIT} รายการล่าสุด · แตะเพื่อกลับไปทบทวน · เก็บเฉพาะเบราว์เซอร์นี้</p>${viewHistoryStorageOK?'':'<div class="info warn">บันทึกประวัติลงเบราว์เซอร์ไม่สำเร็จ ประวัติอาจหายหรือกลับมาหลังรีเฟรช</div>'}<div class="items">${viewedHistory.map(v=>{const d=DATA.find(x=>x.id===v.id);if(!d)return '';return `<div>${item(d)}<div class="subtle" style="padding:2px 10px 8px;text-align:right">${esc(new Date(v.at).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}))}</div></div>`;}).join('')||'<div class="empty">ยังไม่มีประวัติการเข้าชม ลองเปิดรายละเอียดเครื่องมือเพื่อเริ่มบันทึก</div>'}</div><p class="subtle">ล้างประวัติได้ทุกเมื่อ ไม่กระทบรายการโปรด ชื่อเรียกคลินิก หรือคะแนนเรียนรู้</p><button class="btn white" data-act="go" data-id="library">เปิดสารานุกรม</button>`;}

function toast(t){const n=$('toast');n.textContent=t;n.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>n.style.display='none',2400)}
let learningScrollY=0;
function go(p){
 if(page==='motion173'&&p!=='motion173')motion173Answers=[];
 editPersonal=-1;editingClinicAlias=null;
 const returningToLearning=p==='learning'&&page==='score-history';
 if(p==='score-history'&&page==='learning')learningScrollY=window.scrollY;
 if(p==='scan'&&page!=='scan'){scanReturn={page,detail,category,scrollY:window.scrollY||document.documentElement.scrollTop||0};}else if(page==='scan'&&p!=='scan'){scanReturn=null;}if(p==='quality'){qualityReturn=page==='detail'&&detail?{toolId:detail,scrollY:window.scrollY||document.documentElement.scrollTop||0}:null;}else if(page==='quality'&&p!=='quality'){qualityReturn=null;}if(p==='library'&&page!=='detail')catalogPage=0;page=p;if(p!=='detail')detail=null;if(p!=='category')category=null;
 render();
 if(returningToLearning)document.getElementById('score-history-link')?.focus({preventScroll:true});
 window.scrollTo({top:returningToLearning?learningScrollY:0,behavior:'instant'});
}
function item(d){const modelCode=({minnesota_crm:'CRM',molt9_p96:'P96',heidbrink_root_pick:'EHB13/146',adson_pliers:'TP5042',adson_tp43:'TP43',rongeur:'RBL',rongeur_rbl45:'RBL45',bone_file:'BF2X',bone_file_bf45:'BF45'})[d.id];return `<button class="item" data-act="detail" data-id="${d.id}">${toolIcon(d)}<span class="body"><strong>${esc(d.en)}</strong><small>${esc(d.th)}${modelCode?` · ${esc(modelCode)}`:``}${clinicAliasOf(d)?' · '+esc(clinicAliasOf(d)):''}${aliasOf(d.id).length?' · '+esc(aliasOf(d.id).join(', ')):''}</small></span><span class="arr">›</span></button>`}
function catTile(c){return `<button class="category" data-act="category" data-id="${c[0]}"><span class="emoji">${c[1]}</span><span><strong>${esc(c[2])}</strong><small>${esc(c[3])}</small></span></button>`}
function heading(h,action,label){return `<div class="heading"><h2>${h}</h2>${action?`<button class="link" data-act="${action}">${label||'ดูทั้งหมด'} ›</button>`:''}</div>`}
function renderHeader(){return `<div class="brandbar"><img class="brand-emblem" src="./icon-192.png?v=119-blue-restore-1" alt="ตรา VEJDANTA ฟันและหนังสือ"><div class="brandwords"><div class="brandname">VEJDANTA</div><div class="thai-brand">เวชทันตะ</div><div class="tagline">สารานุกรมการเรียนรู้ทางทันตกรรม</div></div><div class="brand-version"><span class="vtag">Ver. 1.7.4</span><span class="demo-label">DEMO</span></div></div><div class="greet"><h1>ยินดีต้อนรับสู่ เวชทันตะ</h1><p>ฐานข้อมูลเครื่องมือ วัสดุ และองค์ความรู้ทางทันตกรรม</p><div class="personal-greeting">สวัสดี ${esc(state.name)} 👋</div></div>`}

const navs=[['home','⌂','หน้าแรก'],['categories','▦','หมวดหมู่'],['scan','⌗','สแกน'],['library','▤','สารานุกรม'],['profile','◯','โปรไฟล์']];
function nav(){return navs.map(([id,icon,label])=>`<button class="navbtn ${page===id||(id==='library'&&['endo-hub','iso166','taper167','length168','visual171','endo169','motion173','obturation174'].includes(page))?'active':''} ${id==='scan'?'scan':''}" data-act="go" data-id="${id}"><span class="symbol">${icon}</span><span>${label}</span></button>`).join('')}
function searchBox(){return `<form id="searchForm" class="searchbar"><input id="searchInput" aria-label="ค้นหาเครื่องมือ" type="search" placeholder="ค้นหาชื่อเครื่องมือ / วัสดุ / ชื่อคลินิก" value="${esc(search)}"/><button class="btn" aria-label="ค้นหา" type="submit">⌕</button></form>`}
function homeProfileTileIcon(){const hasAvatar=!!(state.avatar&&window.VEJDANTA_LOCAL?.validAvatar?.(state.avatar));return hasAvatar?`<span class="vej-feature-icon" style="padding:0;background:#e8f3ff;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center"><img src="${esc(state.avatar)}" alt="รูปโปรไฟล์ ${esc(state.name)}" style="width:100%;height:100%;object-fit:cover;display:block"></span>`:`<span class="vej-feature-icon">👤</span>`}
function home(){return `<div id="v159-home-slot"></div>${window.VEJDANTA_FALLBACK_USED?'<div class="info warn">⚠️ เปิดข้อมูลสำรองอัตโนมัติ: ไม่พบไฟล์ข้อมูลหลัก กรุณาตรวจชื่อไฟล์ใน GitHub</div>':''}${DATA_ISSUES.length?'<div class="info warn">⚠️ พบปัญหาโครงสร้างข้อมูล '+esc(DATA_ISSUES.join(' · '))+'</div>':''}<div class="vej-home-grid"><button class="vej-feature" data-act="go" data-id="library"><span class="vej-feature-icon">📖</span><strong>สารานุกรม</strong><small>เครื่องมือทันตกรรม</small></button><button class="vej-feature" data-act="go" data-id="profile"><span class="vej-feature-icon">📦</span><strong>ระบบสต๊อก</strong><small>รับเข้า · เบิกออก</small></button><button class="vej-feature" data-act="go" data-id="profile"><span class="vej-feature-icon">🗓️</span><strong>แฟ้มรายเดือน</strong><small>ตรวจนับและยกยอด</small></button><button class="vej-feature" data-act="go" data-id="library"><span class="vej-feature-icon">📋</span><strong>ผู้ตรวจทาน</strong><small>เปิดเครื่องมือเพื่อดูบันทึก</small></button><button class="vej-feature" data-act="go" data-id="scan"><span class="vej-feature-icon">📷</span><strong>สแกนเครื่องมือ</strong><small>ทดลอง · ยังไม่มี AI วิเคราะห์</small></button><button class="vej-feature" data-act="go" data-id="profile">${homeProfileTileIcon()}<strong>โปรไฟล์</strong><small>${state.avatar&&window.VEJDANTA_LOCAL?.validAvatar?.(state.avatar)?`รูปของ ${esc(state.name)}`:`และตั้งค่า`}</small></button></div><div class="vej-progress-link"><button class="vej-feature vej-history-tile" data-act="go" data-id="learning"><span class="vej-feature-icon">📊</span><strong>ผลการเรียนรู้</strong><small>ประวัติคะแนนและสถิติ</small></button></div><div class="vej140-quicklink"><button class="btn white" data-act="detail" data-id="handpiece">🔧 เปิดทะเบียนรับ-ส่งซ่อม Handpiece</button></div><div class="vej-home-search">${searchBox()}${readingHistoryLink()}</div><div class="vej-home-extra">${heading('🦷 หมวดงานทันตกรรม (16 หมวด)','go-categories')}<div class="cats">${CATS.slice(0,8).map(catTile).join('')}</div>${heading('📚 เครื่องมือแนะนำ','go-library')}<div class="items">${['round','kfile','zirconia','elevator'].map(id=>item(DATA.find(d=>d.id===id))).join('')}</div><div class="actions" style="margin-top:12px"><button class="btn white" data-act="go" data-id="quality">🛡️ ตรวจคุณภาพข้อมูล</button><button class="btn white" data-act="go" data-id="quiz">📝 ฝึกจำเครื่องมือ</button><button class="btn white" data-act="go" data-id="checklists">🧰 เช็กลิสต์เตรียมเครื่องมือ</button></div><div class="info">✅ <strong>DEMO:</strong> ค้นหา ${DATA.length} รายการ · ระบบสต๊อก · ผู้ตรวจทาน · แฟ้มรายเดือน ใช้ข้อมูลภายในเบราว์เซอร์นี้<br>⚠️ <strong>ยังไม่พร้อม:</strong> วิเคราะห์ภาพด้วย AI และการยืนยันคำแนะนำทางคลินิก</div></div>`}

function categories(){return `${heading('หมวดงานทันตกรรมทั้ง 16 หมวด')}<p class="subtle">แตะหมวดเพื่อเปิดเครื่องมือที่เกี่ยวข้อง แต่ละหมวดมีรายการตัวอย่างต่างกัน</p><div class="cats">${CATS.map(catTile).join('')}</div>`}
function categoryPage(){const c=catBy(category);const rows=DATA.filter(d=>d.cats.includes(category));return `<div class="topline"><button class="back" data-act="go" data-id="categories">‹ หมวดทั้งหมด</button></div>${heading((c?c[1]+' '+esc(c[2]):'ไม่พบหมวด'))}<p class="subtle">${c?esc(c[3]):''} · มีข้อมูลตัวอย่าง ${rows.length} รายการ</p>${category==='endo'?endo172aHubLink():''}<div class="items">${catalogSlice(rows).map(item).join('')||'<div class="empty">หมวดนี้ยังไม่มีรายการตัวอย่าง</div>'}</div>${catalogPager(rows.length)}`}
function normalizeQuery(v){return String(v||'').normalize('NFKC').toLocaleLowerCase('th').replace(/[\s_‐‑–—-]+/g,'').trim()}
function matches(){const terms=String(search||'').trim().split(/\s+/).map(normalizeQuery).filter(Boolean);return DATA.filter(d=>{if(!terms.length)return true;const fields=[...(d.id==='elevator'?['ไครเออร์','Cryer ซ้าย','Cryer ขวา','Mini Cryer Left E21','Mini Cryer Right E22']:[]),d.en,d.th,d.desc,d.form,d.compat,d.check,d.safety,d.id,...d.cats.flatMap(k=>[catBy(k)?.[2]||'',catBy(k)?.[3]||'']),clinicAliasOf(d),...aliasOf(d.id),...(CONTENT_METADATA[d.id]?.searchAliases||[])].map(normalizeQuery);const joined=fields.join('');return terms.every(term=>fields.some(f=>f.includes(term))||joined.includes(term));})}
function documentReferences(d){const m=CONTENT_METADATA[d.id]||{};const refs=(m.referenceIds||[]).map(id=>REFERENCE_LIBRARY[id]).filter(Boolean);return `<section class="guide"><h3>📚 สถานะเอกสารและการตรวจทาน</h3><p><span class="review-chip">รอผู้เชี่ยวชาญตรวจทาน · ยังไม่รับรองข้อบ่งใช้</span></p><p class="subtle">คู่มือผู้ผลิต (IFU) เฉพาะรุ่น: ยังไม่ยืนยัน · แหล่งอ้างอิงทั่วไปไม่ยืนยันขนาด รุ่น หรือวิธีใช้อุปกรณ์ชิ้นนี้</p>${refs.length?`<h4>แหล่งอ้างอิงประกอบ (ไม่ใช่ IFU)</h4><ul class="reference-list">${refs.map(r=>`<li><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a><div class="subtle">${esc(r.scope)}</div></li>`).join('')}</ul>`:'<p class="subtle">ยังไม่มีแหล่งอ้างอิงจำเพาะที่บันทึกไว้สำหรับรายการนี้</p>'}</section>`}

function filteredLibraryRows(){
 let rows=matches().filter(d=>(libraryCategory==='all'||d.cats.includes(libraryCategory))&&(!libraryFavoritesOnly||state.favorites.includes(d.id)));
 if(librarySort==='original'&&normalizeQuery(search)){const exact=d=>[clinicAliasOf(d),...aliasOf(d.id),d.en,d.th,...(CONTENT_METADATA[d.id]?.searchAliases||[])].some(x=>normalizeQuery(x)===normalizeQuery(search));rows=rows.slice().sort((a,b)=>Number(exact(b))-Number(exact(a)));}
 if(librarySort==='th')rows=rows.slice().sort((a,b)=>String(a.th||'').localeCompare(String(b.th||''),'th')||String(a.id).localeCompare(String(b.id)));
 else if(librarySort==='en')rows=rows.slice().sort((a,b)=>String(a.en||'').localeCompare(String(b.en||''),'en')||String(a.id).localeCompare(String(b.id)));
 return rows;
}

// v1.6.6 read-only ISO reference
const ISO166_ROWS=[["06","ชมพู","Pink","#e88ca7"],["08","เทา","Gray","#a1a7ad"],["10","ม่วง","Purple","#8242a7"],["15","ขาว","White","#ffffff"],["20","เหลือง","Yellow","#f3d330"],["25","แดง","Red","#d92e39"],["30","น้ำเงิน","Blue","#2577ce"],["35","เขียว","Green","#218d54"],["40","ดำ","Black","#20242b"],["45","ขาว","White","#ffffff"],["50","เหลือง","Yellow","#f3d330"],["55","แดง","Red","#d92e39"],["60","น้ำเงิน","Blue","#2577ce"],["70","เขียว","Green","#218d54"],["80","ดำ","Black","#20242b"],["90","ขาว","White","#ffffff"],["100","เหลือง","Yellow","#f3d330"],["110","แดง","Red","#d92e39"],["120","น้ำเงิน","Blue","#2577ce"],["130","เขียว","Green","#218d54"],["140","ดำ","Black","#20242b"]];
function endo172aHubLink(){return '<button type="button" class="btn white endo-hub-entry" data-act="go" data-id="endo-hub">🦷 เรียนรู้รักษารากฟัน ›</button>'}
function endo172aHub(){const cards=[['iso166','🎨','เบอร์ ISO และสี','21 เบอร์ · ขนาดปลาย D0'],['taper167','📐','ความเรียว Taper','.02 / .04 / .06'],['length168','📏','ความยาวและฉลาก','ISO / Taper / Length'],['visual171','🖼️','เรียนรู้ตะไบจากภาพ','K-File / H-File / K-Reamer'],['motion173','🔄','การหมุนและ Endo Motor','Rotary / Reciprocating · Speed / Torque'],['obturation174','🦷','วัสดุและเครื่องมืออุดคลองรากฟัน','Gutta-percha / Paper Point / Spreader / Plugger / Sealer'],['endo169','📝','ฝึกฝนและแบบทดสอบ','40 ข้อข้อความ + 10 ข้อภาพ']];const tile=([id,icon,title,desc])=>`<button type="button" class="endo-hub-card" data-act="go" data-id="${id}"><span class="endo-hub-icon" aria-hidden="true">${icon}</span><span><strong>${title}</strong><small>${desc}</small></span><span aria-hidden="true">›</span></button>`;return `<div class="topline"><button class="back" data-act="go" data-id="library">← สารานุกรม</button></div><section class="card endo-hub"><h2>🦷 ศูนย์เรียนรู้รักษารากฟัน</h2><p class="subtle">คู่มือและแบบฝึกหัดในที่เดียว</p><h3>คู่มือการเรียนรู้ · 6 หัวข้อ</h3><div class="endo-hub-grid">${cards.slice(0,6).map(tile).join('')}</div><h3>ฝึกฝนและทบทวน</h3><div class="endo-hub-grid">${tile(cards[6])}</div><h3>สารานุกรมเครื่องมือ</h3><button type="button" class="endo-hub-card" data-act="category" data-id="endo"><span class="endo-hub-icon" aria-hidden="true">📚</span><span><strong>เครื่องมือรักษารากฟัน</strong><small>เปิดหมวดเครื่องมือและรายละเอียดรุ่น</small></span><span aria-hidden="true">›</span></button></section>`;}


const OBT174_ROWS=[["wog_gp","WaveOne Gold Conform Fit Gutta-Percha Points","กัตตาเพอร์ชา WaveOne Gold","แท่งวัสดุอุดคลองรากฟัน","แท่งเรียวสีตามระบบผลิตภัณฑ์","วัสดุอุด","ตรวจชื่อระบบและขนาดบนกล่อง ไม่อาศัยสีอย่างเดียว","https://www.dentsplysirona.com/en-us/explore/endodontics/brands/waveone-gold.html","gp"],["wog_paper","WaveOne Gold Absorbent Paper Points","เปเปอร์พอยต์ WaveOne Gold","แท่งกระดาษดูดซับความชื้นในคลองรากฟัน ไม่ใช่วัสดุอุดถาวร","แท่งกระดาษเรียว ดูดซับได้","วัสดุซับ","ตรวจชื่อระบบ ขนาด และสภาพบรรจุภัณฑ์","https://www.dentsplysirona.com/en-us/shop/categories/endodontics/irrigation-materials/absorbent-paper-points.html","paper"],["mani_finger_spreader","MANI Finger Spreader","ฟิงเกอร์สเปรดเดอร์ MANI","เครื่องมือมือสำหรับช่วยอัดวัสดุทางด้านข้างตามเทคนิคที่ทันตแพทย์เลือก","ปลายโลหะเรียวแหลม ด้ามจับนิ้ว","เครื่องมือมือ","ตรวจชนิดปลาย ขนาด และคู่มือเฉพาะรุ่น","https://mani-global.com/hcp/dental/products/obturation/spreader/","spreader"],["hfg_rcp40","40 ISO Root Canal Plugger (RCP40)","พลักเกอร์คลองรากฟัน ISO 40","เครื่องมือกดอัดวัสดุอุดคลองรากฟันตามเทคนิคที่เหมาะสม","ปลายกดทู่ ต่างจาก spreader ปลายเรียว","เครื่องมือมือ","ตรวจ REF RCP40 และรูปร่างปลายจากผู้ผลิต","https://www.hufriedygroup.com/en/pluggers/40-iso-root-canal-plugger","plugger"],["ahplus_sealer","AH Plus Root Canal Sealer","ซีลเลอร์คลองรากฟัน AH Plus","วัสดุช่วยปิดผนึกคลองรากฟันตามระบบและคู่มือผลิตภัณฑ์","วัสดุซีลเลอร์ รูปแบบบรรจุขึ้นกับรุ่น","วัสดุซีล","ตรวจชื่อเต็ม รุ่น LOT วันหมดอายุ และ IFU","https://www.dentsplysirona.com/en/explore/endodontics/brands/ah-plus.html","sealer"]];
function obturation174Icon(kind){const shapes={gp:'<path d="M20 49 L142 33 Q152 33 152 49 Q152 65 142 65 Z" fill="#e68c88" stroke="#9c5355" stroke-width="2"/>',paper:'<path d="M20 49 L142 34 L152 34 L152 64 L142 64 Z" fill="#fff" stroke="#8495a8" stroke-width="2"/><path d="M115 38v22m8-23v24m8-25v26" stroke="#c4d0dc"/>',spreader:'<path d="M18 49 L126 43 L126 55 Z" fill="#a9b9c7" stroke="#526d83"/><rect x="125" y="32" width="44" height="34" rx="7" fill="#78a9d5"/>',plugger:'<path d="M25 43 H126 V55 H25 Z" fill="#a9b9c7" stroke="#526d83"/><rect x="125" y="30" width="44" height="38" rx="7" fill="#78a9d5"/>',sealer:'<rect x="46" y="32" width="100" height="34" rx="5" fill="#d5e8f6" stroke="#6c91b3"/><path d="M46 40H25V58H46 M146 43H162L177 49L162 55H146" fill="#fff" stroke="#6c91b3" stroke-width="2"/><path d="M88 34v30m10-30v30" stroke="#9ab8d0"/>'};return `<svg viewBox="0 0 190 98" role="img" aria-label="แผนผังลักษณะทั่วไป" style="display:block;width:100%;max-width:220px;height:90px;margin:auto">${shapes[kind]}</svg>`;}
function obturation174Page(){return `<div class="topline"><button class="back" data-act="go" data-id="endo-hub">← ศูนย์เรียนรู้</button></div><section class="card endo-hub"><h2>🦷 วัสดุและเครื่องมืออุดคลองรากฟัน</h2><p class="subtle">เปรียบเทียบหน้าที่ 5 ชนิด · แผนผังเพื่อการเรียนรู้ ไม่ใช่ภาพถ่ายหรือขนาดจริง</p><div class="endo-hub-grid">${OBT174_ROWS.map(([id,en,th,desc,form,typ,check,url,kind])=>`<article style="padding:14px;border:1px solid #c4def3;border-radius:15px;background:#f5faff;min-width:0"><strong>${esc(en)}</strong><div class="subtle">${esc(th)}</div>${obturation174Icon(kind)}<p><strong>${esc(typ)}</strong> · ${esc(desc)}</p><p class="subtle">${esc(form)}</p><div class="actions"><button class="btn white" data-act="detail" data-id="${id}">เปิดสารานุกรม</button><a class="btn white" href="${esc(url)}" target="_blank" rel="noopener noreferrer">ดูจากผู้ผลิต ↗</a></div></article>`).join('')}</div><div class="info warn">Paper Point ใช้ซับ ไม่ใช่วัสดุอุดถาวร · Spreader และ Plugger มีหน้าที่ต่างกัน · ตรวจฉลากและ IFU จริงทุกครั้ง ไม่ใช่แนวทางทำหัตถการ</div></section>`;}

function iso166Link(){return '<button type="button" class="btn white" data-act="go" data-id="iso166">🎨 คู่มือเบอร์ ISO และสีตะไบรากฟัน</button>'}
function iso166Match(q){let t=String(q||'').normalize('NFKC').trim().toLowerCase().replace(/^(?:iso|เบอร์)\s*/,'').replace(/^#\s*/,'');if(!t)return ISO166_ROWS;return ISO166_ROWS.filter(([n,th,en])=>/^\d+$/.test(t)?Number(t)===Number(n):th.includes(t)||en.toLowerCase().includes(t)||(t==='grey'&&en==='Gray'));}
function iso166Rows(q){const rows=iso166Match(q);return rows.length?rows.map(([n,th,en,color])=>`<tr><th scope="row">${n}</th><td><span class="iso166-swatch" style="background:${color}" aria-hidden="true"></span>${th} <small>(${en})</small></td><td>${(Number(n)/100).toFixed(2)}</td></tr>`).join(''):'<tr><td colspan="3">ไม่พบเบอร์หรือสีที่ค้นหา</td></tr>';}
function iso166Page(){return `<div class="topline"><button class="back" data-act="go" data-id="endo-hub">← ศูนย์เรียนรู้</button></div><section class="card iso166"><h2>🎨 คู่มือเบอร์ ISO และสีตะไบรากฟัน</h2><p>ตะไบมือแบบมาตรฐาน · 21 เบอร์ (06–140)</p><div class="actions">${taper167Link()}${length168Link()}${endo169Link()}</div><label for="iso166-query">ค้นหาเบอร์หรือสี (ไทย / อังกฤษ)</label><div class="iso166-search"><input id="iso166-query" type="search" placeholder="เช่น 25, แดง, Red" autocomplete="off"><button type="button" class="btn white" id="iso166-clear">ล้าง</button></div><p id="iso166-count" role="status">พบ ${ISO166_ROWS.length} จาก ${ISO166_ROWS.length} เบอร์</p><table><thead><tr><th scope="col">ISO</th><th scope="col">สีด้าม</th><th scope="col">ปลาย D0 (มม.)</th></tr></thead><tbody id="iso166-results">${iso166Rows('')}</tbody></table><div class="info">ตัวอย่าง ISO 25 = ปลายตามพิกัด 0.25 มม. ไม่ใช่ความยาว 25 มม. หรือรหัส REF · สีซ้ำในหลายเบอร์ ต้องอ่านเลขบนด้ามและฉลากจริง</div><p class="subtle">สีในคู่มือเป็นภาพแทนเพื่อการเรียนรู้ ไม่ใช่สีที่รับรองของทุกยี่ห้อ ไม่ครอบคลุมขนาดพิเศษและระบบ rotary/reciprocating ที่ใช้สีเฉพาะรุ่น ไม่ใช้เพื่อเลือกขนาดรักษาผู้ป่วยแทนทันตแพทย์</p><a class="btn white" target="_blank" rel="noopener noreferrer" href="https://hub.dentsplysirona.com/content/dam/master/product-procedure-brand-categories/endodontics/vdw/product-categories/overarching-images/END-Catalog-VDW-2021-digital.pdf.coredownload.pdf#page=17">แค็ตตาล็อก VDW 2021 หน้า 17 ↗</a><p class="subtle">อ้างอิงตาราง VDW K-Files; ความพร้อมจำหน่ายและความยาวขึ้นกับรุ่น · รอตรวจทานทางคลินิก</p><div class="actions"><button class="btn white" data-act="detail" data-id="mani_kfile25">K-File</button><button class="btn white" data-act="detail" data-id="mani_hfile25">H-File</button><button class="btn white" data-act="detail" data-id="mani_reamer25">K-Reamer</button></div></section>`;}
function iso166Update(){const q=document.getElementById('iso166-query');if(!q)return;document.getElementById('iso166-results').innerHTML=iso166Rows(q.value);document.getElementById('iso166-count').textContent=`พบ ${iso166Match(q.value).length} จาก ${ISO166_ROWS.length} เบอร์`;}
document.addEventListener('input',e=>{if(e.target.id==='iso166-query')iso166Update();});
document.addEventListener('click',e=>{if(e.target.closest('#iso166-clear')){const q=document.getElementById('iso166-query');if(q){q.value='';iso166Update();q.focus();}}});


// v1.6.7: educational model of a constant taper, no patient data or treatment selection.
function taper167Link(){return '<button type="button" class="btn white" data-act="go" data-id="taper167">📐 คู่มือความเรียว Taper</button>'}
const TAPER167_RATES=[2,4,6];
function taper167Diameter(size,rate,distance){return (size+rate*distance)/100;}
function taper167Rows(size){return TAPER167_RATES.map(rate=>`<tr><th scope="row">.${String(rate).padStart(2,'0')}</th>${[0,5,10,16].map(x=>`<td>${taper167Diameter(size,rate,x).toFixed(2)}</td>`).join('')}</tr>`).join('');}
function taper167Diagram(size){const x0=45,x1=275,scale=24;return `<svg viewBox="0 0 330 216" role="img" aria-label="แผนผังความเรียวคงที่สามแบบ ปลายเท่ากัน" xmlns="http://www.w3.org/2000/svg"><text x="45" y="15" font-size="11" fill="#32587b">D0</text><text x="264" y="15" font-size="11" fill="#32587b">D16</text>${TAPER167_RATES.map((rate,i)=>{const y=49+i*65,a=taper167Diameter(size,rate,0)*scale/2,b=taper167Diameter(size,rate,16)*scale/2;return `<g><text x="3" y="${y+4}" font-size="13" font-weight="700" fill="#07569c">.0${rate}</text><line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="#8caac1" stroke-dasharray="4 3"/><path d="M${x0} ${y-a} L${x1} ${y-b} L${x1} ${y+b} L${x0} ${y+a} Z" fill="#b8dbf5" stroke="#155a8e" stroke-width="1.5"/><text x="280" y="${y+4}" font-size="12" fill="#123e66">${taper167Diameter(size,rate,16).toFixed(2)}</text></g>`}).join('')}</svg>`;}
function taper167Page(){return `<div class="topline"><button class="back" data-act="go" data-id="iso166">← คู่มือ ISO</button><button class="back" data-act="go" data-id="endo-hub">ศูนย์เรียนรู้</button></div><section class="card iso166 taper167"><h2>📐 คู่มือความเรียว Taper</h2><p>ความเรียว คือเส้นผ่านศูนย์กลางที่เพิ่มขึ้นต่อความยาว 1 มม.</p><div class="info"><strong>อ่านรหัส 25/.04</strong><br>25 = ปลาย D0 ตามพิกัด 0.25 มม.<br>.04 = เส้นผ่านศูนย์กลางเพิ่ม 0.04 มม. ต่อ 1 มม. (4%)</div><label for="taper167-size">เลือกเบอร์ ISO เพื่อเปรียบเทียบ</label><select id="taper167-size">${ISO166_ROWS.map(([n])=>`<option value="${n}" ${n==='25'?'selected':''}>ISO ${n}</option>`).join('')}</select><h3>เปรียบเทียบ .02 / .04 / .06</h3><div id="taper167-diagram">${taper167Diagram(25)}</div><p class="subtle">แผนผังขยายขนาดเพื่อการเรียนรู้ ไม่ใช่ภาพถ่ายหรือสัดส่วนจริง · ตัวเลขด้านขวาคือ D16 (มม.)</p><table><thead><tr><th>Taper</th><th>D0</th><th>D5</th><th>D10</th><th>D16</th></tr></thead><tbody id="taper167-results">${taper167Rows(25)}</tbody></table><p id="taper167-caption" role="status">ISO 25 · หน่วย มม.</p><div class="info">สูตร D(x) = ISO / 100 + Taper × x โดย x คือระยะจากปลาย (มม.) เฉพาะช่วงที่มีความเรียวคงที่</div><p class="subtle">ตัวอย่างทางคณิตศาสตร์ถึงระยะ 16 มม. ไม่ได้หมายความว่าทุกรุ่นมีส่วนทำงานยาวเท่านี้ หรือมีจำหน่ายทุกคู่ขนาด/ความเรียว เครื่องมือแบบ variable taper หรือจำกัดเส้นผ่านศูนย์กลางต้องตรวจข้อมูลรุ่นจริง ไม่ใช้คู่มือนี้เลือกเครื่องมือรักษาผู้ป่วยแทนทันตแพทย์ · รอตรวจทานทางคลินิก</p><a class="btn white" target="_blank" rel="noopener noreferrer" href="https://www.vdw-dental.com/fileadmin/Dokumente/Sortiment/Aufbereitung/Rotierende-Aufbereitung/FlexMaster/VDW-Dental-FlexMaster-Product-Brochure-EN.pdf#page=4">อ้างอิง VDW FlexMaster หน้า 7 ↗</a><div class="actions">${iso166Link()}${length168Link()}${endo169Link()}</div></section>`;}
document.addEventListener('change',e=>{if(e.target.id!=='taper167-size')return;const size=Number(e.target.value);if(!ISO166_ROWS.some(([n])=>Number(n)===size))return;document.getElementById('taper167-results').innerHTML=taper167Rows(size);document.getElementById('taper167-diagram').innerHTML=taper167Diagram(size);document.getElementById('taper167-caption').textContent=`ISO ${e.target.value} · หน่วย มม.`;});


// v1.7.3: read-only nominal instrument length reference.
const LENGTH168_VALUES=[21,25,28,31];
function length168Link(){return '<button type="button" class="btn white" data-act="go" data-id="length168">📏 คู่มือความยาว Length</button>'}
function length168Diagram(selected){return `<svg viewBox="0 0 340 220" role="img" aria-label="เปรียบเทียบความยาวตามฉลาก 21 25 28 31 มม. ด้วยมาตราส่วนเดียวกัน">${LENGTH168_VALUES.map((n,i)=>{const y=32+i*52,x=44+n*7;return `<g><rect x="1" y="${y-20}" width="338" height="44" rx="8" fill="${n===selected?'#dbeeff':'#f1f8ff'}"/><text x="8" y="${y+4}" font-size="12" font-weight="700" fill="#123e66">${n}</text><path d="M44 ${y} L${x} ${y-4} L${x} ${y+4} Z" fill="#b1cce2" stroke="#32658c"/><rect x="${x}" y="${y-8}" width="34" height="16" rx="5" fill="#c73b42"/><line x1="44" x2="${x}" y1="${y+12}" y2="${y+12}" stroke="#47728e"/><path d="M44 ${y+8}v8 M${x} ${y+8}v8" stroke="#47728e"/><text x="${(44+x)/2}" y="${y+10}" text-anchor="middle" font-size="10" fill="#173e64">${n} mm</text></g>`}).join('')}</svg>`;}
function length168Label(size,rate,len){return `<strong>${String(size).padStart(2,'0')}/.${rate} · ${len} mm</strong><br>ISO ${String(size).padStart(2,'0')} = ปลาย D0 ${(Number(size)/100).toFixed(2)} มม.<br>Taper .${rate} = เส้นผ่านศูนย์กลางเพิ่ม ${(Number(rate)/100).toFixed(2)} มม. ต่อระยะ 1 มม. (กรณีคงที่)<br>Length ${len} mm = ความยาวเครื่องมือตามฉลาก ไม่ใช่ความลึกที่จะใส่ในคลองรากฟัน`}
function length168Page(){return `<div class="topline"><button class="back" data-act="go" data-id="taper167">← คู่มือ Taper</button><button class="back" data-act="go" data-id="endo-hub">ศูนย์เรียนรู้</button></div><section class="card iso166 taper167 length168"><h2>📏 คู่มือความยาวตะไบรากฟัน</h2><p>เปรียบเทียบความยาวตามฉลาก 21 / 25 / 28 / 31 มม. ไม่รวมด้ามในแผนผัง</p><label for="length168-len">เลือกความยาวเพื่อเน้นในภาพ</label><select id="length168-len">${LENGTH168_VALUES.map(n=>`<option value="${n}" ${n===25?'selected':''}>${n} มม.</option>`).join('')}</select><div id="length168-diagram">${length168Diagram(25)}</div><p class="subtle">ภาพสัญลักษณ์ใช้สเกลความยาวเดียวกัน ไม่ใช่ภาพถ่ายหรือขนาดจริงบนหน้าจอ ไม่แสดงความยาวส่วนคมตัดจริง ด้ามสีแดงเป็นตัวอย่างเท่านั้น</p><h3>ฝึกอ่านฉลาก ISO / Taper / Length</h3><label for="length168-size">เบอร์ ISO</label><select id="length168-size">${ISO166_ROWS.map(([n])=>`<option value="${n}" ${n==='25'?'selected':''}>ISO ${n}</option>`).join('')}</select><label for="length168-rate">Taper คงที่</label><select id="length168-rate"><option value="02" selected>.02</option><option value="04">.04</option><option value="06">.06</option></select><div class="info" id="length168-label" role="status">${length168Label('25','02',25)}</div><div class="info"><strong>Length ≠ Working length</strong><br>ความยาวบนฉลากเป็นคุณลักษณะเครื่องมือ ส่วน working length คือระยะจากจุดอ้างอิงบนตัวฟันถึงตำแหน่งสิ้นสุดการเตรียมและอุดคลองรากฟันที่ผู้รักษากำหนด ไม่สามารถใช้เบอร์ความยาวแทนการวัดจริงได้</div><p class="subtle">ตัวอย่าง MANI K-Files มีความยาว 21, 25, 28, 31 มม. และ 18 มม. ในบางเบอร์ โดยรุ่นนี้ระบุ taper .02; ตัวเลือก .04/.06 เป็นแบบฝึกอ่านรหัส ไม่ใช่การยืนยันว่ามีผลิตภัณฑ์ทุกชุดขนาด ตรวจฉลากและคู่มือผู้ผลิตเสมอ ไม่ใช้เลือกเครื่องมือรักษาผู้ป่วยแทนทันตแพทย์ · รอตรวจทานทางคลินิก</p><a class="btn white" target="_blank" rel="noopener noreferrer" href="https://mani-global.com/hcp/dental/products/handfile/kfike/">แค็ตตาล็อก MANI K-Files ↗</a><div class="actions">${iso166Link()}${taper167Link()}<button class="btn white" data-act="detail" data-id="mani_kfile25">K-File</button></div></section>`;}
document.addEventListener('change',e=>{if(!['length168-len','length168-size','length168-rate'].includes(e.target.id))return;const len=Number(document.getElementById('length168-len').value),size=document.getElementById('length168-size').value,rate=document.getElementById('length168-rate').value;if(!LENGTH168_VALUES.includes(len)||!ISO166_ROWS.some(([n])=>n===size)||!['02','04','06'].includes(rate))return;document.getElementById('length168-diagram').innerHTML=length168Diagram(len);document.getElementById('length168-label').innerHTML=length168Label(size,rate,len);});


// v1.7.3: dedicated endodontic label-reading practice; no patient-specific guidance.
function endo169Link(){return '<button type="button" class="btn white" data-act="go" data-id="endo169">📝 ฝึกฝนรักษารากฟัน · คลัง 40 ข้อ</button>'+visual171Link()}
const ENDO169_BANK=[
 ['สี ISO','ตะไบมือมาตรฐาน ISO 25 มีสีอะไร?','แดง',['ขาว','แดง','เขียว','น้ำเงิน'],'ISO 25 ใช้สีแดงตามตารางสีมาตรฐานทั่วไป สีซ้ำในหลายเบอร์ ต้องอ่านฉลากด้วย'],
 ['สี ISO','ตะไบมือมาตรฐาน ISO 08 มีสีอะไร?','เทา',['ชมพู','ม่วง','เทา','เหลือง'],'ISO 08 ใช้สีเทา ส่วน 06 ชมพู และ 10 ม่วง'],
 ['สี ISO','กลุ่มใดใช้สีแดงเหมือนกันในตารางมาตรฐาน?','25, 55, 110',['15, 45, 90','20, 50, 100','25, 55, 110','30, 60, 120'],'สีแดงวนซ้ำที่ 25, 55 และ 110 จึงไม่ควรระบุเบอร์จากสีเพียงอย่างเดียว'],
 ['ขนาดปลาย','ISO 40 มีเส้นผ่านศูนย์กลางปลาย D0 ตามพิกัดเท่าใด?','0.40 มม.',['0.04 มม.','0.25 มม.','0.40 มม.','4.00 มม.'],'D0 = ISO / 100 หน่วยมิลลิเมตร'],
 ['ความเรียว','Taper .04 แบบคงที่หมายถึงอะไร?','เส้นผ่านศูนย์กลางเพิ่ม 0.04 มม. ต่อ 1 มม.',['ปลายกว้าง 0.04 มม.','เครื่องมือยาว 4 มม.','เส้นผ่านศูนย์กลางเพิ่ม 0.04 มม. ต่อ 1 มม.','ปลายกว้าง 4 มม.'],'Taper .04 หรือ 4% คืออัตราเพิ่มของเส้นผ่านศูนย์กลางตามระยะ ไม่ใช่ขนาดปลาย'],
 ['ความเรียว','ISO 25/.02 แบบคงที่ ที่ D5 มีเส้นผ่านศูนย์กลางเท่าใด?','0.35 มม.',['0.25 มม.','0.35 มม.','0.45 มม.','0.55 มม.'],'0.25 + 0.02 × 5 = 0.35 มม. เป็นแบบฝึกคำนวณความเรียวคงที่'],
 ['ความยาว','ในฉลาก 25/.02 · 31 mm ตัวเลข 31 mm หมายถึงอะไร?','ความยาวเครื่องมือตามฉลาก',['เบอร์ ISO','ขนาดปลาย D0','ความยาวเครื่องมือตามฉลาก','ความยาวทำงานของผู้ป่วยทุกคน'],'Length คือความยาวเครื่องมือตามฉลาก ไม่ใช่ working length ของคลองรากฟัน'],
 ['อ่านฉลาก','ฉลาก 40/.06 · 25 mm ระบุขนาดปลายและความเรียวอย่างไร?','0.40 มม. และ .06',['0.25 มม. และ .06','0.40 มม. และ .02','0.06 มม. และ .40','0.40 มม. และ .06'],'40 ระบุปลาย 0.40 มม. ส่วน .06 ระบุความเรียว ไม่ใช่ความยาว 25 มม.'],
 ['ชนิดเครื่องมือ','เครื่องมือใดมีคมตัดแบบ Hedström?','H-File',['K-File','H-File','K-Reamer','Nabers Probe'],'H-File มีคมตัดแบบ Hedström; ตรวจรูปทรงและฉลากรุ่นจริงประกอบ','mani_hfile25'],
 ['ชนิดเครื่องมือ','เมื่อเปรียบเทียบ K-File กับ K-Reamer แบบทั่วไป ชนิดใดมีเกลียวห่างกว่า?','K-Reamer',['K-File','H-File','K-Reamer','WHO Probe'],'K-Reamer โดยทั่วไปมีเกลียวห่างกว่า K-File แต่ต้องตรวจรุ่นจริง','mani_reamer25']
];
const ENDO170_EXTRA = [["สี ISO", "ตะไบมือมาตรฐาน ISO 06 มีสีอะไร?", "ชมพู", ["ชมพู", "ขาว", "เหลือง", "แดง"], "ISO 06 = สีชมพู ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 10 มีสีอะไร?", "ม่วง", ["ม่วง", "ขาว", "เหลือง", "แดง"], "ISO 10 = สีม่วง ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 15 มีสีอะไร?", "ขาว", ["ขาว", "เหลือง", "แดง", "น้ำเงิน"], "ISO 15 = สีขาว ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 20 มีสีอะไร?", "เหลือง", ["เหลือง", "ขาว", "แดง", "น้ำเงิน"], "ISO 20 = สีเหลือง ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 30 มีสีอะไร?", "น้ำเงิน", ["น้ำเงิน", "ขาว", "เหลือง", "แดง"], "ISO 30 = สีน้ำเงิน ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 35 มีสีอะไร?", "เขียว", ["เขียว", "ขาว", "เหลือง", "แดง"], "ISO 35 = สีเขียว ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 40 มีสีอะไร?", "ดำ", ["ดำ", "ขาว", "เหลือง", "แดง"], "ISO 40 = สีดำ ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 45 มีสีอะไร?", "ขาว", ["ขาว", "เหลือง", "แดง", "น้ำเงิน"], "ISO 45 = สีขาว ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 60 มีสีอะไร?", "น้ำเงิน", ["น้ำเงิน", "ขาว", "เหลือง", "แดง"], "ISO 60 = สีน้ำเงิน ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["สี ISO", "ตะไบมือมาตรฐาน ISO 130 มีสีอะไร?", "เขียว", ["เขียว", "ขาว", "เหลือง", "แดง"], "ISO 130 = สีเขียว ตามตารางมาตรฐานทั่วไป สีอาจซ้ำกัน ต้องตรวจฉลากจริง", "", "basic"], ["ขนาดปลาย", "ISO 15 มีขนาดปลาย D0 ตามพิกัดเท่าใด?", "0.15 มม.", ["0.15 มม.", "0.10 มม.", "0.25 มม.", "0.40 มม."], "15 ÷ 100 = 0.15 มม.", "", "basic"], ["ขนาดปลาย", "ISO 20 มีขนาดปลาย D0 ตามพิกัดเท่าใด?", "0.20 มม.", ["0.20 มม.", "0.10 มม.", "0.25 มม.", "0.40 มม."], "20 ÷ 100 = 0.20 มม.", "", "basic"], ["ขนาดปลาย", "ISO 30 มีขนาดปลาย D0 ตามพิกัดเท่าใด?", "0.30 มม.", ["0.30 มม.", "0.10 มม.", "0.25 มม.", "0.40 มม."], "30 ÷ 100 = 0.30 มม.", "", "basic"], ["ขนาดปลาย", "ISO 55 มีขนาดปลาย D0 ตามพิกัดเท่าใด?", "0.55 มม.", ["0.55 มม.", "0.10 มม.", "0.25 มม.", "0.40 มม."], "55 ÷ 100 = 0.55 มม.", "", "basic"], ["ขนาดปลาย", "ISO 100 มีขนาดปลาย D0 ตามพิกัดเท่าใด?", "1.00 มม.", ["1.00 มม.", "0.10 มม.", "0.25 มม.", "0.40 มม."], "100 ÷ 100 = 1.00 มม.", "", "basic"], ["ความเรียว", "ISO 20/.04 แบบคงที่ ที่ D5 มีเส้นผ่านศูนย์กลางเท่าใด?", "0.40 มม.", ["0.40 มม.", "0.20 มม.", "0.50 มม.", "0.60 มม."], "0.20 + 0.04 × 5 = 0.40 มม. เฉพาะช่วงความเรียวคงที่", "", "advanced"], ["ความเรียว", "ISO 30/.06 แบบคงที่ ที่ D5 มีเส้นผ่านศูนย์กลางเท่าใด?", "0.60 มม.", ["0.60 มม.", "0.30 มม.", "0.70 มม.", "0.80 มม."], "0.30 + 0.06 × 5 = 0.60 มม. เฉพาะช่วงความเรียวคงที่", "", "advanced"], ["ความเรียว", "ISO 35/.02 แบบคงที่ ที่ D10 มีเส้นผ่านศูนย์กลางเท่าใด?", "0.55 มม.", ["0.55 มม.", "0.35 มม.", "0.65 มม.", "0.75 มม."], "0.35 + 0.02 × 10 = 0.55 มม. เฉพาะช่วงความเรียวคงที่", "", "advanced"], ["ความเรียว", "ISO 40/.04 แบบคงที่ ที่ D10 มีเส้นผ่านศูนย์กลางเท่าใด?", "0.80 มม.", ["0.80 มม.", "0.40 มม.", "0.90 มม.", "1.00 มม."], "0.40 + 0.04 × 10 = 0.80 มม. เฉพาะช่วงความเรียวคงที่", "", "advanced"], ["ความเรียว", "ISO 15/.06 แบบคงที่ ที่ D10 มีเส้นผ่านศูนย์กลางเท่าใด?", "0.75 มม.", ["0.75 มม.", "0.15 มม.", "0.85 มม.", "0.95 มม."], "0.15 + 0.06 × 10 = 0.75 มม. เฉพาะช่วงความเรียวคงที่", "", "advanced"], ["อ่านฉลาก", "ฉลากสมมติ 15/.02 · 21 mm อ่าน D0 / Taper / Length อย่างไร?", "0.15 มม. / .02 / 21 มม.", ["0.15 มม. / .02 / 21 มม.", "0.21 มม. / .02 / 15 มม.", "0.15 มม. / .08 / 21 มม.", "0.15 มม. / .02 / 18 มม."], "อ่าน ISO เป็น D0 (หาร 100) ตามด้วย Taper และความยาวฉลาก ไม่ได้ยืนยันว่ามีรุ่นจำหน่ายจริง", "", "advanced"], ["อ่านฉลาก", "ฉลากสมมติ 20/.04 · 25 mm อ่าน D0 / Taper / Length อย่างไร?", "0.20 มม. / .04 / 25 มม.", ["0.20 มม. / .04 / 25 มม.", "0.25 มม. / .04 / 20 มม.", "0.20 มม. / .08 / 25 มม.", "0.20 มม. / .04 / 18 มม."], "อ่าน ISO เป็น D0 (หาร 100) ตามด้วย Taper และความยาวฉลาก ไม่ได้ยืนยันว่ามีรุ่นจำหน่ายจริง", "", "advanced"], ["อ่านฉลาก", "ฉลากสมมติ 30/.06 · 28 mm อ่าน D0 / Taper / Length อย่างไร?", "0.30 มม. / .06 / 28 มม.", ["0.30 มม. / .06 / 28 มม.", "0.28 มม. / .06 / 30 มม.", "0.30 มม. / .08 / 28 มม.", "0.30 มม. / .06 / 18 มม."], "อ่าน ISO เป็น D0 (หาร 100) ตามด้วย Taper และความยาวฉลาก ไม่ได้ยืนยันว่ามีรุ่นจำหน่ายจริง", "", "advanced"], ["อ่านฉลาก", "ฉลากสมมติ 35/.02 · 31 mm อ่าน D0 / Taper / Length อย่างไร?", "0.35 มม. / .02 / 31 มม.", ["0.35 มม. / .02 / 31 มม.", "0.31 มม. / .02 / 35 มม.", "0.35 มม. / .08 / 31 มม.", "0.35 มม. / .02 / 18 มม."], "อ่าน ISO เป็น D0 (หาร 100) ตามด้วย Taper และความยาวฉลาก ไม่ได้ยืนยันว่ามีรุ่นจำหน่ายจริง", "", "advanced"], ["อ่านฉลาก", "ฉลากสมมติ 40/.04 · 21 mm อ่าน D0 / Taper / Length อย่างไร?", "0.40 มม. / .04 / 21 มม.", ["0.40 มม. / .04 / 21 มม.", "0.21 มม. / .04 / 40 มม.", "0.40 มม. / .08 / 21 มม.", "0.40 มม. / .04 / 18 มม."], "อ่าน ISO เป็น D0 (หาร 100) ตามด้วย Taper และความยาวฉลาก ไม่ได้ยืนยันว่ามีรุ่นจำหน่ายจริง", "", "advanced"], ["ความยาว", "ความยาวบนฉลาก 21 mm รวมด้ามในแผนผังคู่มือนี้หรือไม่?", "ไม่รวมด้าม", ["รวมด้าม", "ไม่รวมด้าม", "หมายถึง D0", "หมายถึง Taper"], "คู่มือแสดงความยาวเครื่องมือตามฉลากโดยไม่รวมด้าม ตรวจเอกสารรุ่นจริง", "", "basic"], ["ความยาว", "เครื่องมือที่มี Length 31 mm หมายถึง working length 31 mm ของผู้ป่วยเสมอหรือไม่?", "ไม่ใช่", ["ใช่เสมอ", "ไม่ใช่", "ใช่ถ้า ISO 25", "ใช่ถ้าสีแดง"], "Length ตามฉลากไม่ใช่ working length ของคลองรากฟัน", "", "basic"], ["ความเรียว", "สูตรคำนวณความเรียวคงที่ใช้กับ variable taper ทั้งชิ้นได้หรือไม่?", "ไม่ได้โดยอัตโนมัติ", ["ได้เสมอ", "ไม่ได้โดยอัตโนมัติ", "ได้เมื่อสีแดง", "ได้เมื่อยาว 25 มม."], "ต้องตรวจข้อมูลรุ่นจริงเมื่อความเรียวเปลี่ยนตามระยะ", "", "advanced"], ["สี ISO", "ถ้าพบตะไบด้ามสีแดง ควรใช้ข้อมูลใดแยกเบอร์?", "เลข ISO และฉลากจริง", ["สีอย่างเดียว", "ความยาวอย่างเดียว", "เลข ISO และฉลากจริง", "ชื่อคลินิก"], "สีแดงซ้ำได้หลายเบอร์และบางระบบใช้สีเฉพาะรุ่น", "", "basic"], ["ชนิดเครื่องมือ", "ISO 25 เพียงอย่างเดียวระบุว่าเป็น K-File หรือ H-File ได้หรือไม่?", "ไม่ได้", ["ได้เสมอ", "ไม่ได้", "ได้ถ้ายาว 25 มม.", "ได้ถ้าสีแดง"], "ISO ระบุขนาดปลายตามพิกัด ไม่ใช่ชนิดเครื่องมือหรือ REF", "", "advanced"]];
const ENDO170_BANK=ENDO169_BANK.map((q,i)=>[...q.slice(0,6),...(q.length<6?['']:[]),[5,7].includes(i)?'advanced':'basic']).concat(ENDO170_EXTRA);
function endo170Shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

// v1.7.3: original educational schematics; no real-world identification guarantee.
const VIS171_TOOLS=[['K-File','เกลียวบิดค่อนข้างถี่','mani_kfile25'],['H-File','ร่องลึกและคมตัดแบบ Hedström','mani_hfile25'],['K-Reamer','เกลียวบิดค่อนข้างห่าง','mani_reamer25']];
function visual171Link(){return '<button type="button" class="btn white" data-act="go" data-id="visual171">🖼️ เรียนรู้ตะไบจากภาพ</button>'}
function visual171Diagram(kind,color='#7396b6',mark=false){
 const h=kind==='H-File', count=kind==='K-Reamer'?5:kind==='K-File'?10:7;
 const x0=24,x1=244,w=x1-x0, y=55, rad=x=>2+(x-x0)/w*12;
 const flutes=Array.from({length:count},(_,i)=>{const x=x0+(i+0.18)*w/count, x2=Math.min(x+w/count*.85,x1), a=rad(x), b=rad(x2);return h?`<path d="M${x} ${y-a} L${x2} ${y-b} L${x2} ${y+b} Z" fill="#587990" stroke="#264a66" stroke-width="1.2"/><path d="M${x2} ${y-b} V${y+b}" stroke="#153f61" stroke-width="2"/>`:`<path d="M${x} ${y-a} Q${(x+x2)/2} ${y-2} ${x2} ${y+b}" fill="none" stroke="#274e70" stroke-width="2.6"/>`;}).join('');
 return `<svg viewBox="0 0 330 108" role="img" aria-label="แผนผังเครื่องมือสำหรับฝึกสังเกต" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;background:#f1f8ff;border:1px solid #cfe3f4;border-radius:12px"><path d="M${x0} ${y} L${x1} ${y-14} L260 ${y-14} V${y+14} L${x1} ${y+14} Z" fill="#cedce8" stroke="#456984" stroke-width="1.4"/>${flutes}<rect x="260" y="${y-19}" width="56" height="38" rx="9" fill="${color}" stroke="#526c82" stroke-width="1.5"/>${mark?`<path d="M${h?160:120} 18v19" stroke="#0876d9" stroke-width="2"/><circle cx="${h?160:120}" cy="40" r="5" fill="none" stroke="#0876d9" stroke-width="2"/><text x="${h?160:120}" y="13" text-anchor="middle" fill="#07569c" font-size="11">${h?'ขอบคมตัด':'ช่วงเกลียว'}</text>`:''}</svg>`;
}
function visual171Question(q,mark=false){if(!q[7])return '';const f=q[7];return `<div class="visual171-figure">${visual171Diagram(f.kind,f.color,mark&&f.mode==='shape')}<p class="subtle">${f.mode==='color'?'สังเกตสีด้ามในภาพ':'สังเกตลักษณะเกลียวหรือคมตัด'} · ภาพแผนผัง ไม่ใช่ภาพถ่าย</p></div>`;}
const VIS171_BANK=VIS171_TOOLS.map(([name,hint,id])=>['ภาพรูปทรง','เครื่องมือในแผนผังนี้คือชนิดใด?',name,['K-File','H-File','K-Reamer','ระบุเป็นหัวกรอฟัน'],'จุดสังเกต: '+hint+' โดยทั่วไป ต้องยืนยันกับฉลากและรูปทรงจริง',id,'visual',{mode:'shape',kind:name}]).concat(ISO166_ROWS.slice(2,9).map(([n,th,en,color])=>['ภาพสีด้าม','ด้ามสีในภาพตรงกับเบอร์ ISO ใด ในช่วง 10–40?',n,[n,...ISO166_ROWS.slice(2,9).map(x=>x[0]).filter(x=>x!==n).slice(0,3)],'สี'+th+' ตรงกับ ISO '+n+' ในช่วงนี้ สีซ้ำในเบอร์อื่นได้ ต้องอ่านฉลากจริง','','visual',{mode:'color',kind:'K-File',color}]));
function visual171Page(){return `<div class="topline"><button class="back" data-act="go" data-id="endo-hub">← ศูนย์เรียนรู้</button></div><section class="card visual171"><h2>🖼️ เรียนรู้ตะไบจากภาพ</h2><p>เปรียบเทียบลักษณะส่วนทำงานของตะไบมือ 3 ชนิด</p>${VIS171_TOOLS.map(([name,hint,id])=>`<article class="info" style="margin:12px 0"><h3>${name}</h3>${visual171Diagram(name,'#7396b6',true)}<p>${hint}</p><button class="btn white" data-act="detail" data-id="${id}">เปิดสารานุกรม</button></article>`).join('')}<h3>สีด้ามในช่วง ISO 10–40</h3><div style="display:flex;flex-wrap:wrap;gap:10px">${ISO166_ROWS.slice(2,9).map(([n,th,en,color])=>`<span style="background:white;padding:8px;border:1px solid #cfe3f4;border-radius:10px"><span class="iso166-swatch" style="background:${color}"></span>${n} ${th}</span>`).join('')}</div><p class="subtle">แผนผังขยายลักษณะโดยสังเขป ไม่ใช่สัดส่วนจริง จำนวนเกลียวไม่ใช่เกณฑ์ยืนยันชนิด สีอาจต่างตามรุ่นและซ้ำกันในเบอร์อื่น ต้องตรวจฉลากและคู่มือผู้ผลิต ไม่ใช้ตัดสินใจรักษาผู้ป่วย · รอตรวจทานทางคลินิก</p><a class="btn white" target="_blank" rel="noopener noreferrer" href="https://www.mani-us.com/product/endodontic-instruments/">ดูตัวอย่างจริงจาก MANI ↗</a><div class="actions"><button class="btn" data-visual171="start">ฝึกจากภาพ 10 ข้อ</button>${iso166Link()}${endo169Link()}</div></section>`;}
document.addEventListener('click',e=>{if(!e.target.closest('[data-visual171="start"]')||page!=='visual171')return;if(endo169Round&&!endo169Round.done&&!confirm('เริ่มรอบภาพใหม่? รอบเดิมที่ยังไม่จบจะไม่ถูกบันทึก'))return;endo170Original=null;endo169Start('visual');go('endo169');});

const ENDO170_LEVELS={all:'ผสม',basic:'พื้นฐาน',advanced:'ขั้นสูง',visual:'ฝึกจากภาพ'};
let endo169Round=null,endo170Original=null;
function endo169Start(level='all',missed=null){
 const pool=missed||(level==='visual'?VIS171_BANK:ENDO170_BANK.filter(q=>level==='all'||q[6]===level));
 const questions=endo170Shuffle(pool).slice(0,10).map(q=>{const v=q.slice();v[3]=endo170Shuffle(q[3]);return v;});
 endo169Round={questions,level,review:!!missed,index:0,answers:[],chosen:null,done:false,saved:false,attempted:false};
}
function endo169Persist(){const r=endo169Round;if(!r||r.review||r.attempted||r.answers.length!==10)return;r.attempted=true;
 try{const l=window.VEJDANTA_LEARNING,s=window.VEJDANTA_LOCAL.storage;const raw=s.getItem(l.key);if(raw!==null)l.validate(JSON.parse(raw));const before=l.load().history[0]?.id;
 const qs=r.questions.map(q=>({kind:'text',prompt:'รักษารากฟัน · '+q[0]+(q[7]?' · '+q[4]:''),question:q[1],answer:q[2],options:q[3],toolId:q[5]||''}));l.record(qs,r.answers,{category:'endo',difficulty:r.level==='visual'?'all':r.level});const latest=l.load().history[0];r.saved=!!latest&&latest.id!==before&&latest.score===r.answers.filter(x=>x.correct).length;
 }catch(e){r.saved=false;}}
function endo170Guide(topic){return topic.startsWith('ภาพ')?visual171Link():topic==='ความเรียว'?taper167Link():['ความยาว','อ่านฉลาก'].includes(topic)?length168Link():topic==='ชนิดเครื่องมือ'?'<button class="btn white" data-act="detail" data-id="mani_kfile25">เปรียบเทียบชนิดตะไบ</button>':iso166Link();}
function endo170Analysis(r){const stats={};r.questions.forEach((q,i)=>{const s=stats[q[0]]||(stats[q[0]]={n:0,ok:0});s.n++;s.ok+=Number(r.answers[i].correct);});return '<h3>วิเคราะห์หัวข้อรอบนี้</h3>'+Object.entries(stats).map(([topic,s])=>`<div class="info"><strong>${esc(topic)} · ${s.ok}/${s.n}</strong>${s.ok<s.n?'<p>ควรทบทวน</p>'+endo170Guide(topic):'<p>ตอบถูกครบในรอบนี้</p>'}</div>`).join('');}
function endo169Page(){
 const header='<div class="topline"><button class="back" data-act="go" data-id="endo-hub">← ศูนย์เรียนรู้</button><button class="back" data-act="go" data-id="learning">ผลการเรียนรู้</button></div>';
 const note='<p class="subtle">แบบฝึกอ่านฉลากและรูปทรง ไม่ใช่การประเมินความสามารถทางคลินิก · ตรวจฉลากจริงเสมอ · รอบปกติ 10 ข้อบันทึกคะแนนในโปรไฟล์นี้ รอบทบทวนไม่บันทึกเพิ่ม</p>';
 if(!endo169Round)return header+`<section class="card vej129-quiz endo169"><h2>📝 ฝึกฝนรักษารากฟัน</h2><p>คลังข้อความ 40 ข้อ + แบบฝึกภาพ 10 ข้อ · สุ่มลำดับและตัวเลือก</p><h3>เลือกระดับ</h3>${Object.entries(ENDO170_LEVELS).map(([id,label])=>`<button class="btn white vej129-full" data-endo169="start" data-level="${id}">${label} · ${id==='visual'?VIS171_BANK.length:id==='all'?40:ENDO170_BANK.filter(q=>q[6]===id).length} ข้อในคลัง</button>`).join('')}${note}<div class="actions">${visual171Link()}${iso166Link()}${taper167Link()}${length168Link()}</div></section>`;
 const r=endo169Round,q=r.questions[r.index],score=r.answers.filter(x=>x.correct).length,n=r.questions.length,confirmed=r.answers.length>r.index;
 if(r.done)return header+`<section class="card vej129-quiz endo169"><h2>🎓 ${r.review?'ผลทบทวนข้อผิด':'สรุปคะแนนรักษารากฟัน'}</h2><div class="vej129-summary"><strong>${score} / ${n}</strong><p role="status">${r.review?'รอบทบทวน · ไม่บันทึกเพิ่ม':r.saved?'✅ บันทึกคะแนนในโปรไฟล์แล้ว':'⚠️ บันทึกคะแนนไม่สำเร็จ กรุณาตรวจพื้นที่จัดเก็บและข้อมูลเดิม'}</p></div>${endo170Analysis(r)}${score<n&&!r.review?'<button class="btn vej129-full" data-endo169="review">ทบทวนเฉพาะข้อผิด ('+(n-score)+')</button>':''}${r.review?'<button class="btn white vej129-full" data-endo169="original">กลับผลสอบเดิม</button>':''}<h3>เฉลยพร้อมคำอธิบาย</h3>${r.questions.map((x,i)=>`<div class="vej129-review-row"><span>${r.answers[i].correct?'✓':'✕'}</span><div><strong>${i+1}. ${esc(x[1])}</strong>${visual171Question(x,true)}<p>ตอบ: ${esc(r.answers[i].choice)}<br>เฉลย: ${esc(x[2])}<br>${esc(x[4])}</p></div></div>`).join('')}<button class="btn vej129-full" data-endo169="reset">เลือกระดับ / ทำใหม่</button><button class="btn white vej129-full" data-act="go" data-id="learning">ดูผลการเรียนรู้</button>${note}</section>`;
 return header+`<section class="card vej129-quiz endo169"><h2>📝 ${r.review?'ทบทวนข้อผิด':'ฝึกฝนรักษารากฟัน'}</h2><p class="subtle">${r.review?'รอบทบทวน':ENDO170_LEVELS[r.level]}</p><div class="vej129-quiz-head"><span>ข้อ ${r.index+1} / ${n} · ${esc(q[0])}</span><strong>คะแนน ${score}/${n}</strong></div><div class="vej129-progress"><span style="width:${r.answers.length/n*100}%"></span></div><h3 class="vej129-question">${esc(q[1])}</h3>${visual171Question(q,confirmed)}<div role="group" aria-label="ตัวเลือกคำตอบ">${q[3].map((o,i)=>`<button type="button" class="quiz-option vej129-choice${confirmed?(o===q[2]?' good':r.chosen===i?' bad':''):r.chosen===i?' selected':''}" data-endo169="choice" data-option="${i}" aria-pressed="${r.chosen===i}" ${confirmed?'disabled':''}>${'กขคง'[i]}. ${esc(o)}</button>`).join('')}</div>${confirmed?`<div class="vej129-explanation ${r.answers[r.index].correct?'success':'error'}" role="status"><strong>${r.answers[r.index].correct?'✅ ตอบถูก':'❌ ยังไม่ถูก'}</strong><p>เฉลย: ${esc(q[2])}<br>${esc(q[4])}</p></div><button class="btn vej129-full" data-endo169="next">${r.index===n-1?'สรุปคะแนน':'ข้อถัดไป →'}</button>`:`<button class="btn vej129-full" data-endo169="confirm" ${r.chosen===null?'disabled':''}>ยืนยันคำตอบ</button>`}<button class="btn white vej129-full" data-endo169="reset">เลือกระดับ / เริ่มใหม่</button>${note}</section>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-endo169]');if(!b||page!=='endo169')return;const a=b.dataset.endo169,r=endo169Round;let move=false;
 if(a==='start'&&!r&&Object.hasOwn(ENDO170_LEVELS,b.dataset.level)){endo170Original=null;endo169Start(b.dataset.level);move=true;}
 else if(!r)return;
 else if(a==='reset'){if(!r.done&&(r.answers.length||r.chosen!==null)&&!confirm('เริ่มใหม่โดยไม่บันทึกคะแนนรอบนี้หรือไม่?'))return;endo169Round=null;endo170Original=null;move=true;}
 else if(a==='review'&&r.done&&!r.review&&r.answers.some(x=>!x.correct)){endo170Original=r;endo169Start(r.level,r.questions.filter((q,i)=>!r.answers[i].correct));move=true;}
 else if(a==='original'&&r.review&&r.done&&endo170Original){endo169Round=endo170Original;endo170Original=null;move=true;}
 else if(!r.done&&a==='choice'&&r.answers.length===r.index){const n=Number(b.dataset.option);if(!Number.isInteger(n)||n<0||n>=4)return;r.chosen=n;}
 else if(!r.done&&a==='confirm'&&r.answers.length===r.index&&r.chosen!==null){const q=r.questions[r.index],choice=q[3][r.chosen];r.answers.push({choice,correct:choice===q[2]});}
 else if(!r.done&&a==='next'&&r.answers.length===r.index+1){if(r.index===r.questions.length-1){r.done=true;endo169Persist();}else{r.index++;r.chosen=null;}move=true;}
 else return;
 if(move){render();document.querySelector('.endo169')?.scrollIntoView({block:'start'});}else{const y=window.scrollY;render();window.scrollTo(0,y);}
});

function library(){const rows=filteredLibraryRows();const catOptions=[`<option value="all">ทุกหมวด (${CATS.length} หมวด)</option>`,...CATS.map(c=>`<option value="${esc(c[0])}" ${libraryCategory===c[0]?'selected':''}>${esc(c[2])}</option>`)].join('');return `<div class="topline"><button class="back" data-act="back" aria-label="ย้อนกลับหน้าแรก">← ย้อนกลับ</button></div>${heading('🔍 ค้นหาสารานุกรม')}${searchBox()}<div class="actions"><button class="btn white" data-act="go" data-id="dictionary">🏷️ พจนานุกรมคลินิก</button>${endo172aHubLink()}</div><section class="v120-filterbox" aria-label="ตัวกรองสารานุกรม"><div class="v120-controls"><label>หมวดเครื่องมือ<select id="v120-cat" aria-label="กรองตามหมวด">${catOptions}</select></label><label>เรียงรายการ<select id="v120-sort" aria-label="เรียงรายการ"><option value="original" ${librarySort==='original'?'selected':''}>ลำดับฐานข้อมูล</option><option value="th" ${librarySort==='th'?'selected':''}>ชื่อไทย ก-ฮ</option><option value="en" ${librarySort==='en'?'selected':''}>ชื่ออังกฤษ A-Z</option></select></label></div><div class="v120-filterbottom"><label class="v120-fav"><input id="v120-favs" type="checkbox" ${libraryFavoritesOnly?'checked':''}/> เฉพาะรายการโปรด</label><button class="btn white small" type="button" data-act="v120-reset">ล้างตัวกรอง</button></div><p class="v120-summary" role="status">พบ <strong>${rows.length}</strong> จาก ${DATA.length} รายการ · แสดงหน้าละ ${CATALOG_PAGE_SIZE}${libraryCategory!=='all'?' · หมวด '+esc(catBy(libraryCategory)?.[2]||libraryCategory):''}${libraryFavoritesOnly?' · รายการโปรด':''}</p></section>${catalogWarnings.length?'<div class="info warn">⚠️ ตรวจพบข้อมูลรายการที่ต้องแก้ไข: '+esc(catalogWarnings.join(' · '))+'</div>':''}<div class="items">${catalogSlice(rows).map(item).join('')||'<div class="empty">ไม่พบรายการตามตัวกรอง ลองเปลี่ยนหมวดหรือกดล้างตัวกรอง</div>'}</div>${catalogPager(rows.length)}`}

function favorites(){const rows=DATA.filter(d=>state.favorites.includes(d.id));return `<div class="topline"><button class="back" data-act="go" data-id="home">‹ กลับหน้าแรก</button></div>${heading('⭐ รายการโปรด')}<p class="subtle">บันทึกไว้เฉพาะเบราว์เซอร์นี้</p><div class="items">${rows.map(item).join('')||'<div class="empty">ยังไม่มีรายการโปรด ลองเปิดเครื่องมือแล้วแตะ ⭐ บันทึก</div>'}</div>`}
let editingClinicAlias = null;
function clinicAliasOf(d) {
 return Object.prototype.hasOwnProperty.call(state.clinicAliases||{},d.id) ? state.clinicAliases[d.id] : d.clinicAlias;
}
let editPersonal=-1,dictSearch='';
function duplicateAlias(d,name,skip=-1,skipClinic=false){const k=normalizeQuery(name);return (!skipClinic&&normalizeQuery(clinicAliasOf(d))===k)||aliasOf(d.id).some((n,i)=>i!==skip&&normalizeQuery(n)===k);}
function savePersonal(id,list){const prior=state.aliases;state.aliases={...prior,[id]:list};try{window.VEJDANTA_LOCAL.storage.setItem(STORE,JSON.stringify(state));}catch(e){state.aliases=prior;toast('บันทึกไม่สำเร็จ');return false;}return true;}
function personalControls(d){return aliasOf(d.id).map((n,i)=>`<div class="info"><strong>${esc(n)}</strong><div class="actions"><button class="btn white small" data-act="alias-edit" data-id="${i}">✎ แก้ไข</button><button class="btn white small" data-act="alias-delete" data-id="${i}">✕ ลบ</button></div></div>`).join('')||'<span class="subtle">ยังไม่มีชื่อเรียกส่วนตัว</span>';}
function dictionary(){const q=normalizeQuery(dictSearch),all=DATA.flatMap(d=>[...(clinicAliasOf(d)?[{d,n:clinicAliasOf(d),type:'ชื่อเรียกประจำคลินิก'}]:[]),...aliasOf(d.id).map(n=>({d,n,type:'ชื่อเรียกส่วนตัว'}))]);const rows=all.filter(r=>!q||[r.n,r.d.en,r.d.th].some(v=>normalizeQuery(v).includes(q))).sort((a,b)=>a.n.localeCompare(b.n,'th'));return `<div class="topline"><button class="back" data-act="go" data-id="library">← สารานุกรม</button></div>${heading('🏷️ พจนานุกรมคลินิก')}<div class="info">ข้อมูลเฉพาะเบราว์เซอร์นี้ · ชื่อเรียกไม่ใช่ชื่อมาตรฐาน</div><form id="dictForm" class="searchbar"><input class="field" id="dictInput" type="search" aria-label="ค้นพจนานุกรม" placeholder="ค้นชื่อเรียก / ชื่อมาตรฐาน" value="${esc(dictSearch)}"><button class="btn" type="submit">ค้นหา</button></form><p class="subtle">พบ ${rows.length} / ${all.length} ชื่อ · ชื่อเดียวอาจหมายถึงหลายเครื่องมือ</p>${rows.map(r=>`<div class="card"><div class="sectiontitle">${esc(r.n)}</div><small>${esc(r.type)}</small><p><strong>${esc(r.d.en)}</strong><br>${esc(r.d.th)}</p><button class="btn white" data-act="detail" data-id="${esc(r.d.id)}">ดู / จัดการชื่อเรียก ›</button></div>`).join('')||'<div class="empty">ไม่พบชื่อเรียก</div>'}<button class="btn" data-act="go" data-id="library">เลือกเครื่องมือเพื่อเพิ่มชื่อเรียก</button>`;}
function saveClinicAlias(id,name) {
 const d=DATA.find(x=>x.id===id);if(!d)return;if(name&&(!normalizeQuery(name)||duplicateAlias(d,name,-1,true))){toast('ชื่อเรียกซ้ำหรือไม่ถูกต้อง');return;}
 const prior = state.clinicAliases;
 state.clinicAliases = {...prior, [id]:name};
 try {
   window.VEJDANTA_LOCAL.storage.setItem(STORE,JSON.stringify(state));
 } catch {
   state.clinicAliases = prior;
   toast('เบราว์เซอร์ไม่อนุญาตให้บันทึกข้อมูล');
   return;
 }
 editingClinicAlias = null;
 render();
 toast(name ? 'บันทึกชื่อเรียกแล้ว' : 'ลบชื่อเรียกแล้ว');
}
function surgicalBurDetails(d) {
 const related = DATA.find(item => item.id === d.relatedId);
 if (!related) return '';
 const name = clinicAliasOf(d);
 const controls = editingClinicAlias === d.id
   ? `<form id="clinicAliasForm"><label class="fieldlabel" for="clinicAliasInput">ชื่อเรียกใหม่</label><input class="field" id="clinicAliasInput" maxlength="60" required value="${esc(name)}"><div class="actions"><button class="btn" type="submit">บันทึก</button><button class="btn white" type="button" data-act="clinic-alias-cancel">ยกเลิก</button></div></form>`
   : `<div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px"><span style="overflow-wrap:anywhere">${esc(name || 'ยังไม่มีชื่อเรียก')}</span><button class="btn white" type="button" data-act="clinic-alias-edit">${name ? '✎ แก้ไข' : '+ เพิ่มชื่อเรียก'}</button>${name ? '<button class="btn white" type="button" data-act="clinic-alias-delete">✕ ลบ</button>' : ''}</div>`;
 return `<div class="info"><strong>ชื่อเรียกที่บ่อวินสไมล์</strong>${controls}</div><div class="actions"><button class="btn white" data-act="related-detail" data-id="${esc(related.id)}">ดูอีกแบบ · ${esc(clinicAliasOf(related) || related.th)}</button></div>`;
}
const miniCryers = [
  {side:'left', label:'ซ้าย', code:'E21', photo:'https://www.henryschein.com/Products/6001539_US_front_01_600x600.jpg'},
  {side:'right', label:'ขวา', code:'E22', photo:'https://henryschein.com.au/images/ProductImages/HF-E22.jpg'}
];

function cryerComparison() {
  const cards = miniCryers.map(({side,label,code,photo}) => `
    <article class="cryer-card" data-side="${side}">
      <h3>${label} · ${code}</h3>
      <p>Mini Cryer ${side === 'left' ? 'Left' : 'Right'}</p>
      <img src="${photo}" loading="lazy" referrerpolicy="no-referrer"
        alt="Mini Cryer ${label} ${code}" onerror="this.hidden=true;this.nextElementSibling.hidden=false">
      <p hidden>โหลดภาพไม่ได้ กรุณาเปิดภาพจากผู้ผลิต</p>
      <a href="https://www.hufriedygroup.com/en/dental-elevators/miniature-cryer-${side}" target="_blank" rel="noopener">ดูภาพ ${code} จากผู้ผลิต ↗</a>
    </article>`).join('');
  return `<details class="cryer">
    <summary>เทียบ Cryer ซ้าย–ขวา</summary>
    <div class="cryer-tabs" role="group" aria-label="เลือกด้านที่แสดง">
      <button type="button" data-cryer="both" aria-pressed="true">ดูทั้งคู่</button>
      <button type="button" data-cryer="left" aria-pressed="false">ซ้าย E21</button>
      <button type="button" data-cryer="right" aria-pressed="false">ขวา E22</button>
    </div>
    <div class="cryer-grid">${cards}</div>
    <p>ตัวอย่างรุ่น HuFriedyGroup · ภาพจาก Henry Schein</p>
    <a href="https://www.hufriedygroup.com/en/documents/2608" target="_blank" rel="noopener">เปิดเอกสารเทียบทั้งคู่ ↗</a>
    <button type="button" data-cryer="close">← กลับหน้า Dental Elevator</button>
  </details>`;
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-cryer]');
  if (!button) return;
  const panel = button.closest('.cryer');
  const side = button.dataset.cryer;
  if (side === 'close') {
    panel.open = false;
    panel.querySelector('summary').focus();
    return;
  }
  for (const tab of panel.querySelectorAll('.cryer-tabs button')) {
    tab.setAttribute('aria-pressed', String(tab === button));
  }
  for (const card of panel.querySelectorAll('[data-side]')) {
    card.hidden = side !== 'both' && card.dataset.side !== side;
  }
});

const surgeryModelCards=[
 ...[{"id":"ptgold_f2","group":"endo_motor","code":"25/.08v","name":"ProTaper Gold F2","hint":"Rotary NiTi · หมุนต่อเนื่อง · shaping/finishing · ปลายตามพิกัด 0.25 มม. · .08v ความเรียวแปรผัน","url":"https://www.dentsplysirona.com/en-us/explore/endodontics/brands/protaper-ultimate/protaper-gold.html"},{"id":"wog_primary","group":"endo_motor","code":"25/.07v","name":"WaveOne Gold Primary","hint":"Reciprocating · หมุนสลับทิศ · shaping · ปลายตามพิกัด 0.25 มม. · .07v ความเรียวแปรผัน · ตัวอย่าง 25 มม.","url":"https://www.dentsplysirona.com/en-us/shop/product-page.html/BP-300485/waveone-gold-reciprocating-files-primary-25mm-red.html"},{"id":"proglider_16","group":"endo_motor","code":"16/.02v","name":"ProGlider","hint":"Rotary · หมุนต่อเนื่อง · glide path · ปลายตามพิกัด 0.16 มม. · .02 ที่ปลาย ความเรียวแปรผัน · ตัวอย่าง 25 มม.","url":"https://www.dentsplysirona.com/en-us/shop/BP-300712/proglider-rotary-glide-path-files.html"}],
 ...[{"id":"mani_kfile25","group":"endo_hand","code":"ISO 25 · 25 mm","name":"MANI K-File","hint":"เกลียวบิดถี่โดยทั่วไป · ปลาย 0.25 มม. ตามพิกัด · taper .02","url":"https://mani-global.com/hcp/dental/products/handfile/kfike/"},{"id":"mani_hfile25","group":"endo_hand","code":"ISO 25 · 25 mm","name":"MANI H-File","hint":"คมตัดแบบ Hedström มีร่องลึก · ปลาย 0.25 มม. ตามพิกัด · taper .02","url":"https://mani-global.com/hcp/dental/products/handfile/hfike/"},{"id":"mani_reamer25","group":"endo_hand","code":"ISO 25 · 25 mm","name":"MANI K-Reamer","hint":"เกลียวห่างกว่า K-File โดยทั่วไป · ปลาย 0.25 มม. ตามพิกัด · taper .02","url":"https://mani-global.com/hcp/dental/products/handfile/reamer/"}],
 ...[{"id":"probe_unc15","group":"probe","code":"PCPUNC15","name":"UNC-15 Color-Coded Probe","hint":"สเกล 1–15 มม.","url":"https://www.hufriedygroup.com/en/dental-probe/15-unc-color-coded-probe"},{"id":"probe_who","group":"probe","code":"PCP11.5B","name":"WHO / CP-11.5B Screening Probe","hint":"สเกล 3.5 / 5.5 / 8.5 / 11.5 มม.","url":"https://www.hufriedygroup.com/en/dental-probe/cp-115b-screening-color-coded-probe"},{"id":"probe_nabers_2n","group":"probe","code":"PQ2N","name":"2N Color-Coded Nabers Probe","hint":"ปลายโค้งสำหรับง่ามรากฟัน สเกล 3 / 6 / 9 / 12 มม.","url":"https://www.hufriedygroup.com/en/dental-probe/2n-color-coded-nabers-probe"}],
 ...[{"id":"gracey_78_xe2","group":"gracey_curette","code":"SG7/8XE2","name":"Gracey 7/8 Curette","hint":"ผิวด้านแก้มและด้านลิ้นของฟันกรามน้อยและฟันกราม","url":"https://www.hufriedygroup.com/en/standard-gracey-curettes/7-8-gracey-curette-harmonytm-handle"},{"id":"gracey_1112_xe2","group":"gracey_curette","code":"SG11/12XE2","name":"Gracey 11/12 Curette","hint":"ผิวด้านใกล้กลาง (mesial) ของฟันหลัง","url":"https://www.hufriedygroup.com/en/standard-gracey-curettes/11-12-gracey-curette-harmonytm-ergonomic-handle"},{"id":"gracey_1314_xe2","group":"gracey_curette","code":"SG13/14XE2","name":"Gracey 13/14 Curette","hint":"ผิวด้านไกลกลาง (distal) ของฟันหลัง","url":"https://www.hufriedygroup.com/en/standard-gracey-curettes/13-14-gracey-curette-harmonytm-ergonomic-handle"}],
 ...[{"id":"forceps_f150","group":"forceps","code":"F150","name":"150 Cryer Forceps","hint":"กลุ่มฟันบนตามแค็ตตาล็อก","url":"https://www.hufriedygroup.com/latin-america/en/upper-and-lower-anterior-forceps-root-forceps/150-cryer-forceps"},{"id":"forceps_f151","group":"forceps","code":"F151","name":"151 Cryer Forceps","hint":"กลุ่มฟันล่างตามแค็ตตาล็อก","url":"https://www.hufriedygroup.com/en/lower-anterior-and-premolar-forceps/151-cryer-forceps"}],
 ...[{"id":"needle_nhmh","group":"needleholder","code":"NHMH","name":"Mayo-Hegar Needle Holder","hint":"แบบ Mayo-Hegar ปากจับมีร่อง ยาว 16 ซม.","url":"https://www.hufriedygroup.com/en/dental-needle-holders/mayo-hegar-grooved-needle-holder-16-cm-6-1-4"},{"id":"needle_nhm","group":"needleholder","code":"NHM","name":"Mathieu Needle Holder","hint":"แบบ Mathieu ยาว 14 ซม.","url":"https://www.hufriedygroup.com/en/dental-needle-holders/mathieu-needle-holder-14-cm-55"},{"id":"iris_s17","group":"suturescissors","code":"S17","name":"17 Straight Iris Scissors","hint":"ใบกรรไกรแบบตรง","url":"https://www.hufriedygroup.com/en/dental-scissors/17-straight-iris-scissors"},{"id":"iris_s18","group":"suturescissors","code":"S18","name":"18 Curved Iris Scissors","hint":"ใบกรรไกรแบบโค้ง","url":"https://www.hufriedygroup.com/en/dental-scissors/18-curved-iris-scissors"}],
 ...[{"id":"austin_tra2","group":"retractor","code":"TRA2","name":"2 Austin Tissue Retractor","hint":"แบบ Austin #2","url":"https://www.hufriedygroup.com/en/cheek-lip-retractors/2-austin-tissue-retractor"},{"id":"prichard_ppr3s6","group":"periosteal","code":"PPR3S6","name":"3 Prichard Periosteal Elevator","hint":"แบบ Prichard #3 ด้าม #6","url":"https://www.hufriedygroup.com/en/periosteals/3-prichard-periosteal"}],
 ...[{"id":"adson_pliers","group":"adson_pliers","code":"TP5042","name":"Adson 1×2 Perma Sharp Tissue Pliers","hint":"ฟันปลายปากคีบ 1×2","url":"https://www.hufriedygroup.com/en/tissue-forceps/1x2-adson-perma-sharptm-tissue-pliers"},{"id":"adson_tp43","group":"adson_pliers","code":"TP43","name":"Adson-Brown 7×7 Tissue Pliers","hint":"ฟันปลายปากคีบ 7×7","url":"https://www.hufriedygroup.com/en/tissue-forceps/43-7x7-adson-brown-tissue-pliers"},{"id":"rongeur","group":"rongeur","code":"RBL","name":"Blumenthal Rongeur 30°","hint":"มุมปลาย 30 องศา","url":"https://www.hufriedygroup.com/en/rongeurs/30deg-standard-blumenthal-rongeurs"},{"id":"rongeur_rbl45","group":"rongeur","code":"RBL45","name":"Blumenthal Rongeur 45°","hint":"มุมปลาย 45 องศา","url":"https://www.hufriedygroup.com/en/rongeurs/45deg-blumenthal-rongeurs"},{"id":"bone_file","group":"bone_file","code":"BF2X","name":"2X Miller-Colburn Bone File","hint":"ผิวตะไบแบบ cross-cut","url":"https://www.hufriedygroup.com/en/surgical-files/2x-miller-colburn-bone-file"},{"id":"bone_file_bf45","group":"bone_file","code":"BF45","name":"45 Miller Bone File","hint":"ผิวตะไบแบบ straight-cut","url":"https://www.hufriedygroup.com/en/surgical-files/45-miller-bone-file"}],
 {id:'minnesota_crm',group:'retractor',code:'CRM',name:'Minnesota Retractor',hint:'เครื่องมือถ่างเนื้อเยื่อ',url:'https://www.hufriedygroup.com/en/cheek-lip-retractors/university-minnesota-retractor'},
 {id:'molt9_p96',group:'periosteal',code:'P96',name:'Molt #9 Periosteal Elevator',hint:'เครื่องมือแยกเยื่อหุ้มกระดูก',url:'https://catalog.hufriedygroup.com/surgical/files/basic-html/page21.html'},
 {id:'heidbrink_root_pick',group:'elevator',code:'EHB13/146',name:'Heidbrink Root Tip Pick',hint:'เครื่องมือปลายรากฟัน ไม่ใช่ Cryer',url:'https://catalog.hufriedygroup.com/surgical/files/basic-html/page125.html'}
];
function surgicalModelPanel(d){
 const group=surgeryModelCards.find(x=>x.id===d.id)?.group||(['kfile','hfile'].includes(d.id)?'endo_hand':d.id==='rotaryfile'?'endo_motor':d.id);
 const rows=surgeryModelCards.filter(x=>x.id===d.id||x.group===d.id||(['adson_pliers','rongeur','bone_file','retractor','periosteal','needleholder','suturescissors','forceps','gracey_curette','probe','endo_hand','endo_motor'].includes(group)&&x.group===group));
 if(!rows.length)return '';
 return `<section class="model150"><h3>🔎 ${rows.length>1?'เปรียบเทียบรุ่นจากแค็ตตาล็อก':'รุ่นตัวอย่างจากแค็ตตาล็อก'}</h3>${rows.map(x=>`<article><strong>${esc(x.code)}</strong>${x.id===d.id?'<span class="tag model-current">รายการนี้</span>':''}<h4>${esc(x.name)}</h4><p>${esc(x.hint)}</p><div class="actions">${x.id!==d.id?`<button class="btn white" data-act="detail" data-id="${esc(x.id)}">เปิดสารานุกรม</button>`:''}<a class="btn white" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${['endo_hand','endo_motor'].includes(x.group)?'ดูภาพและขนาดจากผู้ผลิต ↗':'ดูภาพและรหัสจากผู้ผลิต ↗'}</a></div></article>`).join('')}<p class="subtle">ชื่อและรหัสตัวอย่างจากแค็ตตาล็อกเท่านั้น · เครื่องมือในกลุ่มเดียวกันไม่จำเป็นต้องใช้แทนกันได้ · ไม่ใช่การรับรองชิ้นจริงหรือ IFU · รอผู้เชี่ยวชาญตรวจทาน</p></section>`;
}

function detailPage(){const d=DATA.find(d=>d.id===detail);if(!d)return '<div class="empty">ไม่พบรายการ</div>';const fav=state.favorites.includes(d.id);return `<div class="topline"><button class="back" data-act="back">← ย้อนกลับ</button><span class="tag">รายการตัวอย่างเพื่อการศึกษา</span></div>${toolPhoto(d)}<div class="detailtitle">${esc(d.en)}</div><div class="subtle">${esc(d.th)}</div>${d.id==='elevator'?cryerComparison():''}${surgicalModelPanel(d)}${['gutta','endo_spreader','endo_plugger',...OBT174_ROWS.map(x=>x[0])].includes(d.id)?'<div class="actions"><button class="btn white" data-act="go" data-id="obturation174">🦷 คู่มือวัสดุอุดคลองรากฟัน</button></div>':''}${['ptgold_f2','wog_primary','proglider_16','rotaryfile'].includes(d.id)?'<div class="info"><strong>อ่านฉลากเครื่องมือแบบใช้มอเตอร์</strong><p>25/.08v = ปลายตามพิกัด 0.25 มม. และความเรียวแปรผันตามระบบ; 25 mm คือความยาว ไม่ใช่ขนาดปลาย. Rotary = หมุนต่อเนื่อง; reciprocating = หมุนสลับทิศ; glide path = หน้าที่ ไม่ใช่รูปแบบการหมุน. ห้ามคำนวณ D16 ด้วยสูตร taper คงที่สำหรับรุ่นเหล่านี้. ตรวจ REF/LOT, โหมดมอเตอร์ และ IFU จริงเสมอ.</p></div>':''}${['kfile','hfile','mani_kfile25','mani_hfile25','mani_reamer25'].includes(d.id)?endo172aHubLink():''}${surgicalBurDetails(d)}<div class="tags">${d.cats.map(k=>`<span class="tag">${esc(catBy(k)?.[2]||k)}</span>`).join('')}</div><div class="actions"><button class="btn ${fav?'ghost':''}" data-act="favorite" data-id="${d.id}">${fav?'★ บันทึกแล้ว':'☆ บันทึกในโปรด'}</button><button class="btn white" data-act="go" data-id="scan">📷 เพิ่มภาพประกอบ</button></div><div class="card"><div class="sectiontitle">📖 ข้อมูลทั่วไป</div><p style="font-size:13px;line-height:1.8">${esc(d.desc)}</p><div class="datagrid"><div>ชื่ออังกฤษ</div><div>${esc(d.en)}</div><div>ชื่อไทย</div><div>${esc(d.th)}</div><div>รูปทรง / วัสดุ</div><div>${esc(d.form)}</div><div>ชนิดก้าน / ระบบ</div><div>${esc(d.compat)}</div><div>REF / Serial / ISO</div><div>${surgeryModelCards.find(x=>x.id===d.id)?esc(surgeryModelCards.find(x=>x.id===d.id).code)+(surgeryModelCards.find(x=>x.id===d.id).group==='endo_motor'?' (ขนาดปลายและความเรียวตามรุ่น · ไม่ใช่ REF · ตรวจความยาวและรหัสสินค้าจากฉลากจริง)':surgeryModelCards.find(x=>x.id===d.id).group==='endo_hand'?' (ขนาด ISO และความยาวตัวอย่าง · REF/Serial ตรวจฉลากจริง)':' (REF ตัวอย่าง · Serial/ISO ยังไม่ยืนยัน)'):'ยังไม่ได้เชื่อมข้อมูลผู้ผลิต'}</div></div>${GUIDES[d.id]?`<section class="guide"><h3>📘 วิธีใช้และเตรียมเครื่องมือ</h3><p class="subtle">เพื่อการเรียนรู้สำหรับผู้ช่วยทันตกรรม ไม่ใช่ขั้นตอนให้ทำหัตถการด้วยตนเอง</p><h4>🦷 ใช้ทำอะไร</h4><p>${esc(GUIDES[d.id].how)}</p><h4>🧰 ผู้ช่วยควรเตรียมอะไร</h4><p>${esc(GUIDES[d.id].prep)}</p><h4>🔎 ตรวจสอบก่อนส่งเครื่องมือ</h4><p>${esc(GUIDES[d.id].check)}</p></section>`:''}${Object.entries(RELATIONS).filter(([key,ids])=>ids.includes(d.id)).length?`<section class="guide"><h3>🧰 เช็กลิสต์ที่เกี่ยวข้อง</h3><div class="actions">${Object.entries(RELATIONS).filter(([key,ids])=>ids.includes(d.id)).map(([key])=>{const c=CHECKLISTS.find(x=>x.id===key);return c?`<button class="btn white small" data-act="opencheck" data-id="${esc(key)}">${esc(c.icon)} ${esc(c.name)}</button>`:''}).join('')}</div><p class="subtle">เป็นการเชื่อมโยงเพื่อฝึกทบทวน ไม่ใช่รายการเครื่องมือที่จำเป็นสำหรับทุกเคส</p></section>`:''}${DEEP_NOTES[d.id]?`<section class="guide"><h3>📗 ข้อมูลเชิงลึกสำหรับผู้ช่วยทันตกรรม</h3><span class="review-chip">ตัวอย่างเพื่อการศึกษา · รอผู้เชี่ยวชาญตรวจทาน</span><h4>🔎 จุดสังเกตเพื่อแยกชนิด</h4><p>${esc(DEEP_NOTES[d.id].identify)}</p><h4>🧰 สิ่งที่ผู้ช่วยควรตรวจเตรียม</h4><p>${esc(DEEP_NOTES[d.id].assist)}</p><h4>⚠️ ข้อผิดพลาดที่ควรระวัง</h4><p>${esc(DEEP_NOTES[d.id].pitfall)}</p><h4>📚 แหล่งข้อมูลสำหรับตรวจสอบต่อ</h4><p><a href="${esc(DEEP_NOTES[d.id].sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(DEEP_NOTES[d.id].sourceName)} ↗</a></p><p class="subtle">ข้อมูลนี้เป็นแนวทางเรียนรู้ ไม่ใช่การรับรองเครื่องมือหรือคำสั่งปฏิบัติต่อผู้ป่วย</p></section>`:''}${articleReadingCard(d)}<section id="v126-gallery" data-tool-id="${esc(d.id)}"></section><section id="v125-review-detail" data-tool-id="${esc(d.id)}"></section><section id="v124-editor-slot" data-tool-id="${esc(d.id)}"></section>${documentReferences(d)}${qualityPanel(d)}<span class="review-chip">ข้อมูลรายการนี้ยังรอผู้เชี่ยวชาญตรวจทาน</span><div class="sectiontitle">🔍 สิ่งที่ควรตรวจสอบ</div><p class="subtle" style="font-size:13px;line-height:1.7">${esc(d.check)}</p><div class="info warn"><strong>ข้อควรระวัง:</strong> ${esc(d.safety)} ข้อมูลนี้ไม่แทนคำสั่งทันตแพทย์หรือคู่มือผู้ผลิต (IFU)</div><hr class="thin"><div class="sectiontitle">🏷️ ชื่อที่คลินิกใช้เรียก</div><div id="personal-alias-list">${personalControls(d)}</div><form id="aliasForm"><label class="fieldlabel" for="aliasInput">${editPersonal>=0?'แก้ไขชื่อเรียก':'เพิ่มชื่อเรียกในคลินิก (บันทึกเฉพาะเครื่องนี้)'}</label><div class="searchbar"><input class="field" id="aliasInput" maxlength="60" required placeholder="เช่น ชื่อที่เรียกกันในคลินิก" value="${esc(editPersonal>=0?aliasOf(d.id)[editPersonal]:'')}"/><button class="btn" type="submit">${editPersonal>=0?'บันทึก':'เพิ่ม'}</button></div>${editPersonal>=0?'<button class="btn white" type="button" data-act="alias-cancel">ยกเลิก</button>':''}</form>${aliasOf(d.id).length?`<button class="btn ghost small" style="margin-top:12px" data-act="clearalias" data-id="${d.id}">ล้างชื่อเรียกทั้งหมด</button>`:''}</div><div class="footer">ข้อมูลรายการยังรอการตรวจทานจากผู้เชี่ยวชาญ ไม่ใช่ข้อมูลยืนยันรุ่นหรือข้อบ่งใช้เฉพาะผลิตภัณฑ์</div>`}
function scan(){return `<div class="topline"><button class="back" data-act="scan-back">← ย้อนกลับ</button><button class="btn white small" data-act="go" data-id="home">⌂ หน้าแรก</button></div>${heading('📷 หน้าสแกนภาพ')}<div class="card"><div class="info warn"><strong>DEMO · Ver. 1.7.4:</strong> หน้านี้เลือกภาพหรือเปิดกล้องของมือถือเพื่อแสดงภาพได้ แต่ยังไม่มี AI Vision หรือ OCR วิเคราะห์ภาพจริง และจะไม่แสดงผลระบุชนิดปลอม</div><label class="fieldlabel" for="imageInput">เลือกรูปเครื่องมือ / ถ่ายภาพด้วยมือถือ</label><input class="field" id="imageInput" type="file" accept="image/*" capture="environment"/><div id="previewBox">${imageUrl?`<img class="photo" src="${imageUrl}" alt="ภาพตัวอย่างที่เลือก"/>`:'<div class="empty">🦷<br>ยังไม่ได้เลือกรูปภาพ</div>'}</div><div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="clearimage">ล้างภาพ</button><button class="btn" data-act="go" data-id="library">ค้นหาเครื่องมือด้วยชื่อแทน</button></div><div class="sectiontitle">ฟีเจอร์รุ่นถัดไป</div><ul class="bullets"><li>จำแนกเครื่องมือ Dental Bur / Handpiece / วัสดุ ด้วย AI</li><li>OCR อ่านฉลาก REF, LOT, Serial, UDI หรือ ISO เมื่อมีข้อมูล</li><li>แสดงระดับความเชื่อมั่นและหลักฐานจากผู้ผลิต</li></ul></div>`}
function profile(){return `${heading('👤 โปรไฟล์ผู้ใช้งาน')}<div class="actions"><button class="btn white" data-act="go" data-id="dictionary">🏷️ พจนานุกรมคลินิก</button></div><div class="info"><strong>📊 รายงานคุณภาพฐานข้อมูล v${DATA_VERSION}</strong><br>ทั้งหมด ${QUALITY_REPORT.total} รายการ · รอตรวจทาน ${QUALITY_REPORT.pending} รายการ · มีเอกสารทั่วไปประกอบ ${QUALITY_REPORT.withBackgroundSources} รายการ · ยืนยัน IFU เฉพาะรุ่น ${QUALITY_REPORT.withManufacturerIfu} รายการ<br><small>ตัวเลขอ้างอิงทั่วไปไม่ใช่การอนุมัติใช้งานทางคลินิก</small></div><div class="actions" style="margin:12px 0"><button class="btn" data-act="go" data-id="quality">🛡️ เปิดศูนย์ตรวจคุณภาพทั้ง ${QUALITY_REPORT.total} รายการ</button></div><div id="v159-identity-slot"></div><div id="v159-offline-slot"></div><div id="v161-health-slot"></div><div id="v100-backup-slot"></div><div class="card"><p class="subtle">ชื่อโปรไฟล์ในเครื่องสามารถเปลี่ยนได้ ข้อความต้อนรับหน้าแรกจะเปลี่ยนตาม</p><form id="nameForm"><label class="fieldlabel" for="nameInput">ชื่อผู้ใช้</label><input class="field" id="nameInput" maxlength="40" value="${esc(state.name)}" required/><div style="margin-top:10px"><button class="btn" type="submit">บันทึกชื่อ</button></div></form><hr class="thin"><div class="sectiontitle">ข้อมูลส่วนตัวในเดโม</div><div class="datagrid"><div>รายการโปรด</div><div>${state.favorites.length} รายการ</div><div>ชื่อเรียกคลินิก</div><div>${Object.values(state.aliases).filter(Array.isArray).reduce((a,b)=>a+b.length,0)} ชื่อ</div><div>ที่จัดเก็บ</div><div>LocalStorage ในเบราว์เซอร์</div><div>บัญชีออนไลน์</div><div>ไม่ใช้บัญชีออนไลน์</div></div><div class="actions" style="margin-top:15px"><button class="btn ghost" data-act="export">⬇ สำรองข้อมูล JSON</button><button class="btn white" data-act="reset">ล้างข้อมูลเดโม</button></div><hr class="thin"><div class="sectiontitle">📥 นำเข้าข้อมูลส่วนตัวจากไฟล์สำรอง</div><p class="backup-note">รองรับไฟล์ JSON ที่ส่งออกจาก VEJDANTA เท่านั้น ระบบจะแสดงจำนวนรายการก่อนให้ยืนยันการแทนที่ และไม่อัปโหลดข้อมูลขึ้นเซิร์ฟเวอร์</p><label class="fieldlabel" for="backupInput">เลือกไฟล์สำรอง .json (สูงสุด 256 KB)</label><input class="backup-file" id="backupInput" type="file" accept=".json,application/json"><p class="backup-note">ควรเก็บไฟล์สำรองไว้ในที่ปลอดภัย หากล้างข้อมูลเว็บไซต์หรือย้ายอุปกรณ์ ข้อมูลในเบราว์เซอร์เดิมอาจหายได้</p></div><div class="info">🔒 ข้อมูลชื่อผู้ใช้ รายการโปรด และชื่อเรียกจะอยู่ในเบราว์เซอร์นี้ ไม่ส่งไปยังเซิร์ฟเวอร์ แต่ข้อมูลอาจหายเมื่อมีการล้างข้อมูลเว็บไซต์หรือใช้โหมดส่วนตัว</div>`}

// Motion guide: illustrative animation only; deliberately no clinical motor settings.
const MOTION173_Q=[
 ['การหมุนต่อเนื่องไปทิศเดียวเรียกว่าอะไร?',['Rotary','Reciprocating','Glide path'],0,'Rotary หมุนต่อเนื่องไปทิศเดียวในโหมดปกติ'],
 ['ภาพหมุนไปและย้อนกลับซ้ำ ๆ สื่อถึงอะไร?',['Rotary','Reciprocating','Length'],1,'Reciprocating หมุนสลับทิศตามรูปแบบเฉพาะระบบ'],
 ['Speed ในการหมุนต่อเนื่องหมายถึงอะไร?',['ความยาวตะไบ','ความเร็วรอบ (rpm)','แรงบิด'],1,'rpm คือจำนวนรอบต่อนาทีในบริบทการหมุนต่อเนื่อง'],
 ['Torque หมายถึงอะไร?',['แรงบิด','สีด้าม','ขนาดปลาย'],0,'Torque คือแรงบิด มักแสดงหน่วย N·cm บนมอเตอร์'],
 ['ก่อนเลือกโหมดมอเตอร์ควรตรวจอะไร?',['เลือกจากสีด้ามเท่านั้น','ใช้โหมดใดก็ได้','รุ่นตะไบ คู่มือ และความเข้ากันได้ของมอเตอร์'],2,'ตรวจคู่มือผู้ผลิต (IFU) และให้ทันตแพทย์กำหนดโหมด ไม่ใช้แผนภาพแทนค่าจริง']
];
function motion173Diagram(type){const rotary=type==='rotary';return `<svg viewBox="0 0 220 150" role="img" aria-label="${rotary?'ภาพจำลองหมุนต่อเนื่อง':'ภาพจำลองหมุนสลับทิศ'}"><circle cx="110" cy="65" r="45" fill="#e4f2ff" stroke="#8db8dc" stroke-width="2"/><circle cx="110" cy="65" r="33" fill="#fff" stroke="#c2dcef" stroke-dasharray="3 4"/><g class="motion173-rotor ${rotary?'motion173-cont':'motion173-recip'}"><path d="M110 27 A38 38 0 0 1 148 65" fill="none" stroke="#1276c8" stroke-width="5" stroke-linecap="round"/><path d="M141 57 L148 70 L156 57" fill="#1276c8"/><path d="M110 41 L122 65 L110 89 L98 65Z" fill="#6e9dbb" stroke="#174d76" stroke-width="2"/><circle cx="110" cy="65" r="4" fill="#174d76"/></g><text x="110" y="132" text-anchor="middle" fill="#174d76" font-size="13">${rotary?'ทิศเดียวต่อเนื่อง':'สลับทิศไป–กลับ'}</text></svg>`;}
function motion173Page(){return `<div class="topline"><button class="back" data-act="go" data-id="endo-hub">← ศูนย์เรียนรู้</button></div><section class="card motion173" id="motion173"><h2>🔄 คู่มือการหมุนและ Endo Motor</h2><p>เปรียบเทียบหลักการเคลื่อนไหวของตะไบแบบใช้มอเตอร์</p><div class="actions"><button type="button" class="btn" id="motion173-play" aria-pressed="false">▶ เล่นภาพเคลื่อนไหว</button></div><p class="subtle" id="motion173-status" role="status">ภาพหยุดนิ่ง · กดเล่นเพื่อสังเกตทิศทาง</p><div class="motion173-grid"><article><h3>Rotary</h3>${motion173Diagram('rotary')}<p>หมุนต่อเนื่องทิศเดียวในโหมดปกติ</p><button class="btn white" data-act="detail" data-id="ptgold_f2">ตัวอย่าง ProTaper Gold F2</button></article><article><h3>Reciprocating</h3>${motion173Diagram('recip')}<p>หมุนสลับทิศ มุมและจังหวะขึ้นกับระบบ</p><button class="btn white" data-act="detail" data-id="wog_primary">ตัวอย่าง WaveOne Gold</button></article></div><p class="subtle">แผนภาพจำลองเชิงแนวคิด ไม่ใช่ทิศ มุม ความเร็ว หรือจังหวะจริงของเครื่องรุ่นใด ไม่ใช้ตั้งค่ามอเตอร์</p><h3>อ่านคำศัพท์บนมอเตอร์</h3><div class="info"><strong>Speed · ความเร็ว</strong><p>ในโหมดหมุนต่อเนื่อง rpm หมายถึงรอบต่อนาที ส่วนระบบหมุนสลับมีลักษณะการควบคุมเฉพาะรุ่น</p><strong>Torque · แรงบิด</strong><p>แรงบิดรอบแกน มักแสดงเป็น N·cm ไม่ใช่ความเร็ว และไม่ได้เท่ากับแรงกดตามแนวแกน</p></div><div class="info warn"><strong>ตรวจความเข้ากันได้ก่อนใช้งาน</strong><p>ตรวจรุ่นตะไบ โหมดที่รองรับ และ IFU ของตะไบและมอเตอร์ ให้ทันตแพทย์กำหนดค่าที่เหมาะสม ห้ามอนุมานโหมดจากสีหรือวัสดุ NiTi เพียงอย่างเดียว</p><p>Glide path คือหน้าที่ของเครื่องมือ ไม่ใช่ชื่อโหมดหมุน</p></div><div class="actions"><a class="btn white" href="https://www.dentsplysirona.com/en/explore/endodontics/brands/waveone-gold.html" target="_blank" rel="noopener noreferrer">WaveOne Gold ↗</a><a class="btn white" href="https://www.dentsplysirona.com/en/explore/endodontics/brands/protaper-ultimate/protaper-gold.html" target="_blank" rel="noopener noreferrer">ProTaper Gold ↗</a><a class="btn white" href="https://www.dentsplysirona.com/en/explore/endodontics/brands/x-smart-pro-plus.html" target="_blank" rel="noopener noreferrer">Endo Motor ↗</a></div><h3>ทบทวนหลักการ · 5 ข้อ</h3><p class="subtle">รอบฝึกสั้น ไม่บันทึกลงกราฟคะแนนเดิม · ไม่ประเมินความสามารถรักษาผู้ป่วย</p><div id="motion173-quiz">${motion173Quiz()}</div></section>`;}
let motion173Answers=[];
function motion173Quiz(){const n=motion173Answers.length;if(n===MOTION173_Q.length)return `<div class="info" role="status"><strong>ผลทบทวน ${motion173Answers.filter(x=>x).length} / ${n}</strong></div><button class="btn white" data-motion173="restart">เริ่มใหม่</button>`;const [q,opts]=MOTION173_Q[n];return `<p>ข้อ ${n+1} / ${MOTION173_Q.length}</p><h3>${q}</h3><div class="motion173-options">${opts.map((o,i)=>`<button type="button" class="btn white" data-motion173="answer" data-option="${i}">${o}</button>`).join('')}</div><div id="motion173-feedback" role="status"></div>`;}
document.addEventListener('click',e=>{if(page!=='motion173')return;const panel=document.getElementById('motion173');if(!panel)return;const play=e.target.closest('#motion173-play');if(play){const active=panel.classList.toggle('motion173-playing');play.setAttribute('aria-pressed',String(active));play.textContent=active?'Ⅱ หยุดภาพเคลื่อนไหว':'▶ เล่นภาพเคลื่อนไหว';document.getElementById('motion173-status').textContent=active?'กำลังแสดงภาพจำลอง (ไม่ใช่ความเร็วจริง)':'หยุดภาพแล้ว';return;}const b=e.target.closest('[data-motion173]');if(!b)return;const qbox=document.getElementById('motion173-quiz');if(b.dataset.motion173==='restart'){motion173Answers=[];qbox.innerHTML=motion173Quiz();return;}if(b.dataset.motion173==='next'){qbox.innerHTML=motion173Quiz();return;}if(b.dataset.motion173==='answer'){const n=motion173Answers.length;if(n>=MOTION173_Q.length||b.disabled)return;const [,opts,correct,why]=MOTION173_Q[n],i=Number(b.dataset.option);if(!Number.isInteger(i)||i<0||i>=opts.length)return;motion173Answers.push(i===correct);qbox.querySelectorAll('[data-motion173="answer"]').forEach(x=>{x.disabled=true;if(Number(x.dataset.option)===correct)x.classList.add('motion173-correct');});document.getElementById('motion173-feedback').innerHTML=`<div class="info">${i===correct?'✅ ถูกต้อง':'คำตอบที่ถูก: '+opts[correct]}<p>${why}</p></div><button type="button" class="btn" data-motion173="next">${n===MOTION173_Q.length-1?'ดูผลทบทวน':'ข้อถัดไป'}</button>`;}});

function render(){ const currentTool=page==='detail'&&catalogIds.has(detail)?detail:null;if(currentTool&&currentTool!==lastRenderedTool)trackViewedTool(currentTool);lastRenderedTool=currentTool; $('header').innerHTML=renderHeader();$('nav').innerHTML=nav();$('main').innerHTML=page==='home'?home():page==='categories'?categories():page==='category'?categoryPage():page==='library'?library():page==='endo-hub'?endo172aHub():page==='iso166'?iso166Page():page==='taper167'?taper167Page():page==='length168'?length168Page():page==='motion173'?motion173Page():page==='obturation174'?obturation174Page():page==='endo169'?endo169Page():page==='visual171'?visual171Page():page==='dictionary'?dictionary():page==='reading-history'?readingHistoryPage():page==='detail'?detailPage():page==='favorites'?favorites():page==='scan'?scan():page==='profile'?profile():page==='quality'?qualityPage():page==='quiz'?quizPage():page==='learning'?(window.VEJDANTA_LEARNING?.renderPage()||'<p>ไม่สามารถแสดงประวัติได้</p>'):page==='score-history'?(window.VEJDANTA_LEARNING?.renderHistory()||'<p>ไม่สามารถแสดงประวัติได้</p>'):page==='checklists'?checklistPage():home();document.title='เวชทันตะ | VEJDANTA DEMO · Ver. 1.7.4'}
let previousPage='library';let returnView=null;
function rememberReturnView(){returnView={page,category,search,catalogPage,libraryCategory,librarySort,libraryFavoritesOnly,scrollY:window.scrollY||document.documentElement.scrollTop||0};}
function restoreReturnView(){const prior=returnView;returnView=null;if(!prior){go('library');return;}page=prior.page;category=prior.category;search=prior.search;catalogPage=prior.catalogPage||0;libraryCategory=prior.libraryCategory||'all';librarySort=prior.librarySort||'original';libraryFavoritesOnly=!!prior.libraryFavoritesOnly;detail=null;render();requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:prior.scrollY,behavior:'instant'})));}
document.addEventListener('change',e=>{if(e.target?.id==='vej135-quiz-level'){
 const next=e.target.value;if(!['all','basic','intermediate','advanced'].includes(next)){e.target.value=quizDifficulty;return;}
 if(quizAnswers.length&&!quizFinished&&!confirm('เปลี่ยนระดับแล้วจะเริ่มข้อสอบใหม่ คะแนนรอบที่ยังไม่จบจะไม่ถูกบันทึก ยืนยันหรือไม่?')){e.target.value=quizDifficulty;return;}
 quizRenderKeepPosition(()=>{quizDifficulty=next;quizNew();});
 }});
document.addEventListener('change',e=>{if(e.target?.id==='vej134-quiz-category'){
 const next=e.target.value;if(next!== 'all'&&!CATS.some(c=>c[0]===next)){e.target.value=quizCategory;return;}
 if(quizAnswers.length&&!quizFinished&&!confirm('เปลี่ยนหมวดแล้วจะเริ่มข้อสอบใหม่ คะแนนรอบที่ยังไม่จบจะไม่ถูกบันทึก ยืนยันหรือไม่?')){e.target.value=quizCategory;return;}
 quizRenderKeepPosition(()=>{quizCategory=next;quizNew();});
 }});
document.addEventListener('change',e=>{if(e.target?.id==='v122-category-select'){keepQualityViewport('v122-category',()=>{qualityCategory=e.target.value;Object.keys(qualityPages).forEach(k=>qualityPages[k]=0);render();});}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;if(a==='clear-reading-history'){if(page==='reading-history'&&viewedHistory.length&&confirm('ล้างประวัติการเข้าชมทั้งหมด? รายการโปรดและคะแนนจะไม่ถูกลบ')){const ok=writeViewedHistory([]);render();toast(ok?'ล้างประวัติแล้ว':'ล้างในหน้านี้แล้ว แต่บันทึกไม่สำเร็จ');}}else if(a==='v122-category'){keepQualityViewport('v122-category',()=>{qualityCategory=id;Object.keys(qualityPages).forEach(k=>qualityPages[k]=0);render();});}else if(a==='v122-page'){const area=b.dataset.area,step=Number(b.dataset.step)||0;if(Object.prototype.hasOwnProperty.call(qualityPages,area)){keepQualityViewport(area==='readiness'?'v119-readiness':area==='coverage'?'v121-editorial':'v122-queue',()=>{qualityPages[area]+=step;render();});}}else if(a==='v121-filter'){keepQualityViewport('v121-editorial',()=>{articleCoverageFilter=id;qualityPages.coverage=0;render();});}else if(a==='v121-open'){previousPage='quality';rememberReturnView();detail=id;page='detail';render();window.scrollTo({top:0,behavior:'instant'});requestAnimationFrame(()=>document.getElementById('v121-reading')?.scrollIntoView({block:'start',behavior:'instant'}));}else if(a==='v120-reset'){search='';libraryCategory='all';librarySort='original';libraryFavoritesOnly=false;catalogPage=0;render();}else if(a==='opencheck'){selectedChecklist=id;go('checklists')}else if(a==='checkpick'){selectedChecklist=id;render();window.scrollTo(0,0)}else if(a==='clearcheck'){checklistMarks[selectedChecklist]=[];render();toast('ล้างเครื่องหมายแล้ว')}else if(a==='quiz-select'){
 if(quizConfirmed||quizFinished)return;
 const option=quizQuestions[quizIndex]?.options[Number(b.dataset.option)];
 if(typeof option!=='string')return;
 quizChosen=option;
 document.querySelectorAll('[data-act="quiz-select"]').forEach(btn=>{const chosen=btn.dataset.option===b.dataset.option;btn.classList.toggle('selected',chosen);btn.setAttribute('aria-pressed',chosen?'true':'false');});
 const confirmBtn=document.querySelector('[data-act="quiz-confirm"]');if(confirmBtn)confirmBtn.disabled=false;
 }else if(a==='quiz-confirm'){
 if(quizConfirmed||quizFinished||quizChosen===null)return;
 const q=quizQuestions[quizIndex];quizAnswers[quizIndex]={choice:quizChosen,correct:quizChosen===q.answer};quizConfirmed=true;
 quizRenderKeepPosition(()=>{});
 }else if(a==='quiz-next'){
 if(!quizConfirmed||quizFinished)return;
 quizRenderKeepPosition(()=>{if(quizIndex+1>=quizQuestions.length){quizFinished=true;if(quizQuestions.length===10)window.VEJDANTA_LEARNING?.record(quizQuestions,quizAnswers,{category:quizCategory,difficulty:quizDifficulty});}else{quizIndex++;quizChosen=null;quizConfirmed=false;}});
 }else if(a==='quiz-reset'){
 quizRenderKeepPosition(()=>quizNew());
 }else if(a==='readiness-filter'){keepQualityViewport('v119-readiness',()=>{readinessFilter=id;qualityPages.readiness=0;render();})}else if(a==='readiness-open'){const y=window.scrollY;previousPage='quality';rememberReturnView();detail=id;page='detail';render();window.scrollTo({top:0,behavior:'instant'});requestAnimationFrame(()=>document.getElementById('v115-reference-slot')?.scrollIntoView({block:'start',behavior:'instant'}))}else if(a==='quality-filter'){keepQualityViewport('v122-queue',()=>{qualityFilter=id;qualityPages.queue=0;render();})}else if(a==='quality-return'){const prior=qualityReturn;qualityReturn=null;if(prior&&DATA.some(x=>x.id===prior.toolId)){detail=prior.toolId;page='detail';render();requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:prior.scrollY,behavior:'instant'})));}else go('profile')}else if(a==='reference-jump'){const add=document.getElementById('v115-new');if(add){add.click();requestAnimationFrame(()=>document.getElementById('v115-form')?.scrollIntoView({block:'start',behavior:'smooth'}));}else document.getElementById('v115-reference-slot')?.scrollIntoView({block:'start',behavior:'smooth'});}else if(a==='scan-back'){const prior=scanReturn;scanReturn=null;if(prior&&prior.page&&prior.page!=='scan'){page=prior.page;detail=prior.detail;category=prior.category;render();requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:prior.scrollY||0,behavior:'instant'})));}else go('home');}else if(a==='go')go(id);else if(a==='go-categories')go('categories');else if(a==='go-library')go('library');else if(a==='catalog-page'){turnCatalogPage(Number(b.dataset.step)||0)}else if(a==='category'){catalogPage=0;category=id;page='category';render();window.scrollTo(0,0)}else if(a==='alias-edit'){editPersonal=Number(id);render();$('aliasInput')?.focus();}else if(a==='alias-cancel'){editPersonal=-1;render();}else if(a==='alias-delete'){const i=Number(id),list=aliasOf(detail);if(Number.isInteger(i)&&i>=0&&i<list.length&&confirm('ลบชื่อเรียกนี้?')&&savePersonal(detail,list.filter((_,j)=>j!==i))){editPersonal=-1;render();toast('ลบชื่อเรียกแล้ว');}}else if(a==='clinic-alias-edit'){editingClinicAlias=detail;render();$('clinicAliasInput')?.focus();}else if(a==='clinic-alias-cancel'){editingClinicAlias=null;render();}else if(a==='clinic-alias-delete'){const item=DATA.find(d=>d.id===detail&&d.clinicAlias);if(item&&confirm('ลบชื่อเรียกที่บ่อวินสไมล์ของรายการนี้?'))saveClinicAlias(item.id,null);}else if(a==='related-detail'){editingClinicAlias=null;editPersonal=-1;detail=id;render();window.scrollTo({top:0,behavior:'instant'})}else if(a==='detail'){editingClinicAlias=null;editPersonal=-1;previousPage=page;rememberReturnView();detail=id;page='detail';render();window.scrollTo({top:0,behavior:'instant'})}else if(a==='back'){editingClinicAlias=null;editPersonal=-1;if(page==='detail')restoreReturnView();else if(page==='quality')go('profile');else if(page==='library'||page==='favorites'||page==='categories')go('home');else if(page==='category')go('categories');else go('home')}else if(a==='favorite'){const prior=state.favorites.slice();if(state.favorites.includes(id))state.favorites=state.favorites.filter(x=>x!==id);else state.favorites.push(id);if(persist()){render();toast('บันทึกการเปลี่ยนแปลงรายการโปรดแล้ว')}else{state.favorites=prior;render();toast('บันทึกรายการโปรดไม่สำเร็จ ข้อมูลเดิมยังอยู่')}}else if(a==='clearalias'){if(confirm('ล้างชื่อเรียกส่วนตัวทั้งหมดของรายการนี้?')){editPersonal=-1;if(savePersonal(id,[]))render()}}else if(a==='clearimage'){if(imageUrl){URL.revokeObjectURL(imageUrl);imageUrl=null}render()}else if(a==='export'){const blob=new Blob([JSON.stringify({format:'VEJDANTA_USER_BACKUP',schemaVersion:1,exportedAt:new Date().toISOString(),name:state.name,favorites:state.favorites,aliases:state.aliases,clinicAliases:state.clinicAliases,clinic:state.clinic||'',avatar:state.avatar||''},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),lnk=document.createElement('a');lnk.href=url;lnk.download='vejdanta-backup-'+window.VEJDANTA_LOCAL.id.slice(0,8)+'.json';lnk.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}else if(a==='reset'){if(confirm('ล้างรายการโปรดและชื่อเรียกของโปรไฟล์นี้? ชื่อและรูปโปรไฟล์จะคงเดิม')){const next={...state,favorites:[],aliases:{},clinicAliases:{}};try{window.VEJDANTA_LOCAL.storage.setItem(STORE,JSON.stringify(next));state=next;render();toast('ล้างข้อมูลแล้ว')}catch(e){toast('บันทึกไม่ได้')}}}});
document.addEventListener('change',e=>{const id=e.target?.id;if(!['v120-cat','v120-sort','v120-favs'].includes(id))return;if(id==='v120-cat')libraryCategory=e.target.value;if(id==='v120-sort')librarySort=e.target.value;if(id==='v120-favs')libraryFavoritesOnly=!!e.target.checked;catalogPage=0;const y=window.scrollY||0;render();requestAnimationFrame(()=>window.scrollTo({top:y,behavior:'instant'}));});
document.addEventListener('submit',e=>{if(e.target.id==='clinicAliasForm'){e.preventDefault();const name=$('clinicAliasInput')?.value.trim().slice(0,60);if(!name){toast('กรุณากรอกชื่อเรียก');return;}if(editingClinicAlias===detail&&DATA.some(d=>d.id===detail&&d.clinicAlias))saveClinicAlias(detail,name);}else if(e.target.id==='dictForm'){e.preventDefault();dictSearch=$('dictInput').value.trim();render();}else if(e.target.id==='searchForm'){e.preventDefault();search=($('searchInput')?.value||'').trim();go('library')}else if(e.target.id==='nameForm'){e.preventDefault();const v=$('nameInput').value.trim();if(!v)return;try{const next={...state,name:v.slice(0,40)};window.VEJDANTA_LOCAL.storage.setItem(STORE,JSON.stringify(next));state=next;render();toast('เปลี่ยนชื่อผู้ใช้เรียบร้อย')}catch(e){toast(e.message||'บันทึกไม่ได้')}}else if(e.target.id==='aliasForm'){e.preventDefault();const v=$('aliasInput').value.trim().slice(0,60),d=DATA.find(x=>x.id===detail);if(!d||!normalizeQuery(v))return;const list=aliasOf(detail);if(duplicateAlias(d,v,editPersonal)){toast('มีชื่อนี้แล้ว');return;}if(editPersonal<0&&list.length>=30){toast('สูงสุด 30 ชื่อต่อเครื่องมือ');return;}const next=editPersonal>=0?list.map((x,i)=>i===editPersonal?v:x):[...list,v];if(savePersonal(detail,next)){editPersonal=-1;render();toast('บันทึกชื่อเรียกในคลินิกแล้ว');}}});
// v0.7.1: File upload is processed locally. No patient data, no network transfer.
function validateBackup(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('รูปแบบ JSON ไม่ถูกต้อง');
 if(data.format!==undefined&&data.format!=='VEJDANTA_USER_BACKUP')throw Error('ไม่ใช่ไฟล์สำรอง VEJDANTA');
 if(!('name' in data)&&!('favorites' in data)&&!('aliases' in data))throw Error('ไม่พบข้อมูลสำรอง VEJDANTA');
 if(data.schemaVersion!==undefined&&data.schemaVersion!==1)throw Error('เวอร์ชันไฟล์สำรองยังไม่รองรับ');
 if(data.name!==undefined&&typeof data.name!=='string')throw Error('ชื่อผู้ใช้ไม่ถูกต้อง');
 if(data.favorites!==undefined&&!Array.isArray(data.favorites))throw Error('รายการโปรดไม่ถูกต้อง');
 if(data.aliases!==undefined&&(!data.aliases||typeof data.aliases!=='object'||Array.isArray(data.aliases)))throw Error('ข้อมูลชื่อเรียกไม่ถูกต้อง');
 const name=String(data.name||'Userdemo').trim().slice(0,40)||'Userdemo';
 const favorites=[...new Set((data.favorites||[]).filter(id=>typeof id==='string'&&DATA.some(d=>d.id===id)))].slice(0,DATA.length);
 const aliases={};let count=0;
 for(const [id,list] of Object.entries(data.aliases||{})){
   if(!DATA.some(d=>d.id===id))continue;
   if(!Array.isArray(list))throw Error('รูปแบบชื่อเรียกไม่ถูกต้อง');
   const cleaned=[...new Set(list.filter(s=>typeof s==='string').map(s=>s.trim().slice(0,60)).filter(Boolean))].slice(0,30);
   if(cleaned.length){aliases[id]=cleaned;count+=cleaned.length;}
 }
 return {name,favorites,aliases,clinicAliases:cleanClinicAliases(data.clinicAliases),aliasCount:count};
}
async function importBackupFile(file){
 if(!file)return;
 if(file.size>256*1024){toast('ไฟล์ใหญ่เกิน 256 KB');return}
 if(!/\.json$/i.test(file.name)){toast('โปรดเลือกไฟล์ JSON');return}
 try{
  const content=await file.text();const input=JSON.parse(content);const cleaned=validateBackup(input);
  if(!confirm('นำเข้าชื่อ '+cleaned.name+' · รายการโปรด '+cleaned.favorites.length+' รายการ · ชื่อเรียก '+cleaned.aliasCount+' ชื่อ?\nข้อมูลส่วนตัวของโปรไฟล์ '+state.name+' ('+window.VEJDANTA_LOCAL.id.slice(0,8)+') จะถูกแทนที่'))return;
  const next={...state,name:cleaned.name,favorites:cleaned.favorites,aliases:cleaned.aliases,clinicAliases:cleaned.clinicAliases};if(typeof input.clinic==='string')next.clinic=input.clinic.slice(0,80);if(input.avatar!==undefined){if(!window.VEJDANTA_LOCAL.validAvatar(input.avatar))throw Error('รูปโปรไฟล์ไม่ถูกต้อง');next.avatar=input.avatar;}window.VEJDANTA_LOCAL.storage.setItem(STORE,JSON.stringify(next));state=next;render();toast('นำเข้าข้อมูลส่วนตัวสำเร็จ');
 }catch(err){toast('นำเข้าไม่ได้: '+String(err.message||'ไฟล์ไม่ถูกต้อง').slice(0,80))}
}
document.addEventListener('change',e=>{if(e.target.matches('[data-check]')){const id=e.target.dataset.check;const n=Number(e.target.dataset.step);const prior=checklistMarks[id]||[];checklistMarks[id]=e.target.checked?[...new Set([...prior,n])]:prior.filter(x=>x!==n);const c=CHECKLISTS.find(x=>x.id===id);const p=$('progressText');if(p&&c)p.textContent='ทำเครื่องหมายแล้ว '+checklistMarks[id].length+' / '+c.tasks.length;return}if(e.target.id==='backupInput'){const file=e.target.files?.[0];importBackupFile(file);return}if(e.target.id==='imageInput'){const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){toast('กรุณาเลือกรูปภาพ');return}if(imageUrl)URL.revokeObjectURL(imageUrl);imageUrl=URL.createObjectURL(file);const box=$('previewBox');if(box)box.innerHTML=`<img class="photo" alt="ภาพที่เลือก" src="${imageUrl}"><p class="mini">ภาพนี้แสดงเฉพาะในเครื่อง ไม่ส่งไปวิเคราะห์ AI</p>`}});
try { render(); } catch (err) { console.error('VEJDANTA startup:', err); document.getElementById('main').innerHTML='<div class="card" style="margin:24px"><h2>⚠️ ไม่สามารถเปิดสารานุกรมได้</h2><p>เกิดข้อผิดพลาดในการโหลดข้อมูล กรุณารายงานเวอร์ชัน v1.7.3 ให้ผู้พัฒนาตรวจสอบ</p></div>'; }

// v1.1.9 priority controls: read-only, no persistent data mutations.
document.addEventListener('change',event=>{
 const el=event.target;
 if(el&&el.id==='work-priority-filter'){keepQualityViewport('v122-queue',()=>{priorityFilter=el.value;qualityPages.queue=0;render();});}
 else if(el&&el.id==='work-sort'){keepQualityViewport('v122-queue',()=>{priorityOrder=el.value;qualityPages.queue=0;render();});}
});

// Refresh the read-only quality panel after local reference edits, preserving the entry form.
window.addEventListener('vejdanta:references-changed',event=>{
 if(page!=='detail'||event.detail?.toolId!==detail)return;
 const d=DATA.find(x=>x.id===detail),panel=document.querySelector('.quality-detail');
 if(!d||!panel)return;
 const shell=document.createElement('div');shell.innerHTML=qualityPanel(d);
 const updated=shell.querySelector('.quality-detail');if(updated)panel.replaceWith(updated);
});
