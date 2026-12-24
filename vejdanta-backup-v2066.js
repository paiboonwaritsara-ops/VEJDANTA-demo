/* VEJDANTA v1.0 Safe Combined Backup. Local-only, all-or-nothing rollback.
   Data keys are unchanged; existing modules reload after an accepted import. */
(()=>{'use strict';
const STORE_KEYS = [
 {id:'profile',key:'vejdanta-demo-merged-v04',label:'โปรไฟล์ / รายการโปรด / ชื่อเรียก'},
 {id:'stock',key:'vejdanta-stock-v081',label:'สต๊อกและประวัติรับเข้า–เบิกออก'},
 {id:'reviews',key:'vejdanta-reviews-v080',label:'ผู้ตรวจทาน (ประวัติเดิม)'},
 {id:'monthly',key:'vejdanta-monthly-v090',label:'แฟ้มรายเดือน / ยกยอด / ผู้ตรวจทานรายเดือน'},
 {id:'references',key:'vejdanta-references-v115',label:'ทะเบียนแหล่งอ้างอิงและคู่มือผู้ผลิต'},
 {id:'editor',key:'vejdanta-editor-v124',label:'ฉบับร่างบรรณาธิการและประวัติ'},
 {id:'editorialReview',key:'vejdanta-editorial-reviews-v125',label:'ผลตรวจทานฉบับร่างและประวัติ'},
 {id:'images',key:'vejdanta-images-v126',label:'ภาพประกอบและแหล่งที่มาของภาพ'},
 {id:'imageReview',key:'vejdanta-image-review-v128',label:'การตรวจทานภาพและประวัติ'},
 {id:'imageEvidence',key:'vejdanta-image-evidence-v131',label:'หลักฐานและสิทธิ์ใช้ภาพประกอบ'},
 {id:'questionBank',key:'vejdanta-question-bank-v132',label:'คลังคำถามและประวัติการตรวจทาน'},
 {id:'learning',key:'vejdanta-learning-v133',label:'ประวัติคะแนนและผลการทบทวนความรู้'},
 {id:'smartReview',key:'vejdanta-smart-review-v136',label:'ผลการฝึกทบทวนจุดอ่อน'},
 {id:'goals',key:'vejdanta-goals-v138',label:'เป้าหมายคะแนนและเหรียญความสำเร็จ'},
 {id:'achievements',key:'vejdanta-achievements-v139',label:'ความคืบหน้า Achievement แบบสมัครใจ'},
 {id:'handpieceRepair',key:'vejdanta-handpiece-repair-v140',label:'ทะเบียนส่งซ่อมและประวัติประทับรับคืน Handpiece'},
 {id:'readingHistory',key:'vejdanta-reading-history-v148',label:'ประวัติการเข้าชมสารานุกรม'}
];
const BACKUP_FORMAT='VEJDANTA_FULL_BACKUP';
const MAX_BYTES=10*1024*1024;
// Canonical JSON: sort object keys; preserve array order. No secret or cloud involved.
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
async function digest(payload){if(!window.crypto?.subtle)throw Error('เบราว์เซอร์ต้องรองรับ SHA-256 และเปิดผ่าน HTTPS');const {integrity,...body}=payload;const bytes=new TextEncoder().encode(canonical(body));const hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
async function verifyIntegrity(payload){if(!isObj(payload))throw Error('รูปแบบไฟล์ไม่ถูกต้อง');if(!Object.hasOwn(payload,'integrity')){if(['1.6.2','1.6.3','1.6.4','1.6.5','1.6.6','1.6.7','1.6.8','1.6.9','1.7.0','1.7.1','1.7.2','1.7.3','1.7.3a','1.7.4','1.7.5','1.7.6','1.7.7','1.7.8','1.7.9','1.8.0','1.8.1','1.8.2','1.8.2a','1.8.2b','1.8.3','1.8.4','1.8.5','1.8.6','1.8.7','1.8.8','1.8.9','1.9.0','1.9.1','1.9.3','1.9.4','1.9.5','1.9.9','2.0.1','2.0.41','2.0.42','2.0.43','2.0.44','2.0.45','2.0.46','2.0.47','2.0.48','2.0.49','2.0.50','2.0.51','2.0.51a','2.0.52','2.0.53','2.0.54','2.0.55','2.0.56','2.0.57','2.0.58','2.0.59','2.0.60','2.0.61','2.0.62','2.0.63','2.0.63a','2.0.63b','2.0.64','2.0.64a','2.0.65','2.0.66'].includes(payload.appVersion))throw Error('ไฟล์รุ่นที่กำหนด SHA-256 ขาดค่า SHA-256');return false;}const x=payload.integrity;if(!isObj(x)||x.algorithm!=='SHA-256'||x.canonical!=='sorted-json-v1'||typeof x.value!=='string'||! /^[a-f0-9]{64}$/.test(x.value))throw Error('รูปแบบ SHA-256 ไม่ถูกต้อง');if(await digest(payload)!==x.value)throw Error('SHA-256 ไม่ตรง: เนื้อหาไฟล์อาจเปลี่ยนหรือเสียหาย');return true;}

const isObj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const safeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const catalog=new Set((window.VEJDANTA_DB?.DATA||[]).map(d=>d.id));
const nonNegative=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const validMonth=s=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(s);
const acceptableString=(s,max)=>typeof s==='string'&&s.length<=max;
const units=['ชิ้น','ด้าม','กล่อง','แพ็ก','ชุด','หลอด','ซอง','ขวด','ตลับ','ม้วน','คู่','ชิ้น/ซอง'];
let pending=null,selectionToken=0;
const LEGACY_IDS=['profile','stock','reviews','monthly'];
const PRE_EDITOR_IDS=['profile','stock','reviews','monthly','references'];
const PRE_REVIEW_IDS=['profile','stock','reviews','monthly','references','editor'];
const PRE_IMAGES_IDS=['profile','stock','reviews','monthly','references','editor','editorialReview'];
const PRE_IMAGE_REVIEW_IDS=[...PRE_IMAGES_IDS,'images'];
const PRE_EVIDENCE_IDS=[...PRE_IMAGE_REVIEW_IDS,'imageReview'];
const PRE_QUESTION_IDS=[...PRE_EVIDENCE_IDS,'imageEvidence'];
const PRE_LEARNING_IDS=[...PRE_QUESTION_IDS,'questionBank'];
const PRE_SMART_IDS=[...PRE_LEARNING_IDS,'learning'];
const PRE_GOALS_IDS=[...PRE_SMART_IDS,'smartReview'];
const PRE_ACHIEVEMENTS_IDS=[...PRE_GOALS_IDS,'goals'];
const PRE_REPAIRS_IDS=[...PRE_ACHIEVEMENTS_IDS,'achievements'];
function checkProfile(p){
 if(!isObj(p)||!acceptableString(p.name,40)||!Array.isArray(p.favorites)||p.favorites.length>catalog.size||!isObj(p.aliases))throw Error('ข้อมูลโปรไฟล์ไม่ถูกต้อง');
 if(p.clinic!==undefined&&!acceptableString(p.clinic,80))throw Error('ชื่อคลินิกไม่ถูกต้อง');if(p.avatar!==undefined&&!window.VEJDANTA_LOCAL.validAvatar(p.avatar))throw Error('รูปโปรไฟล์ไม่ถูกต้อง');
 if(p.favorites.some(id=>!catalog.has(id)))throw Error('รายการโปรดมีเครื่องมือที่ไม่รู้จัก');
 if(Object.keys(p.aliases).length>catalog.size)throw Error('ชื่อเรียกจำนวนมากเกินไป');
 for(const [id,names] of Object.entries(p.aliases))if(!catalog.has(id)||!Array.isArray(names)||names.length>30||names.some(s=>!acceptableString(s,60)))throw Error('ชื่อเรียกไม่ถูกต้อง');
 if(p.clinicAliases!==undefined){
   if(!isObj(p.clinicAliases)||Object.keys(p.clinicAliases).length>catalog.size)throw Error('ข้อมูลชื่อเรียกคลินิกไม่ถูกต้อง');
   for(const [id,name] of Object.entries(p.clinicAliases)){
     if(!catalog.has(id)||(name!==null&&!acceptableString(name,60)))throw Error('ชื่อเรียกคลินิกไม่ถูกต้อง');
   }
 }
 return [p.favorites.length,Object.values(p.aliases).reduce((n,a)=>n+a.length,0)];
}
function checkStock(p){
 if(!isObj(p)||!Array.isArray(p.variants)||!Array.isArray(p.events)||p.variants.length>3000||p.events.length>20000)throw Error('รูปแบบสต๊อกไม่ถูกต้อง');
 const ids=new Set(),keys=new Set();
 for(const v of p.variants){
  if(!isObj(v)||typeof v.id!=='string'||!/^stk-[a-z0-9-]{8,80}$/i.test(v.id)||ids.has(v.id)||!catalog.has(v.toolId)||!acceptableString(v.iso,30)||!acceptableString(v.length,20)||!(v.length===''||(/^\d+(?:\.\d{1,2})?$/.test(v.length)&&Number(v.length)>0&&Number(v.length)<=1000))||!units.includes(v.unit)||!acceptableString(v.location,80)||!acceptableString(v.lot,80)||!nonNegative(v.qty)||!nonNegative(v.minimum)||!acceptableString(v.updatedAt,50))throw Error('รายการสต๊อกไม่ผ่านการตรวจสอบ');
  ids.add(v.id);const k=[v.toolId,v.iso.toLowerCase(),v.length,v.unit,v.location.toLowerCase(),v.lot.toLowerCase()].join('|');if(keys.has(k))throw Error('มีรายการสต๊อกซ้ำกัน');keys.add(k);
 }
 for(const e of p.events){if(!isObj(e)||!ids.has(e.variantId)||!['in','out','count'].includes(e.action)||!Number.isSafeInteger(e.change)||Math.abs(e.change)>1000000||!nonNegative(e.before)||!nonNegative(e.after)||e.after-e.before!==e.change||!acceptableString(e.when,50)||!acceptableString(e.note,200))throw Error('ประวัติสต๊อกไม่ถูกต้อง');}
 return [p.variants.length,p.events.length];
}
function checkReviews(p){
 if(!isObj(p)||Object.keys(p).length>catalog.size)throw Error('ประวัติผู้ตรวจทานไม่ถูกต้อง');let total=0;
 for(const [id,records] of Object.entries(p)){
  if(!catalog.has(id)||!Array.isArray(records)||records.length>500)throw Error('รายการผู้ตรวจทานไม่ถูกต้อง');
  for(const r of records){if(!isObj(r)||!acceptableString(r.reviewer,100)||!acceptableString(r.role,100)||!/^\d{4}-\d{2}-\d{2}$/.test(r.reviewDate)||!['pending','reviewed','revision','progress'].includes(r.status)||!acceptableString(r.note,1000)||!acceptableString(r.recordedAt,60))throw Error('ข้อมูลผู้ตรวจทานไม่ถูกต้อง');}
  total+=records.length;
 }
 return [total];
}
function checkMonthly(p){
 if(!isObj(p)||p.version!==1||!isObj(p.stock)||!isObj(p.review)||!validMonth(p.stockMonth)||!validMonth(p.reviewMonth)||Object.keys(p.stock).length>240||Object.keys(p.review).length>240)throw Error('แฟ้มรายเดือนไม่ถูกต้อง');
 let stockCount=0,reviewCount=0;
 for(const [m,r] of Object.entries(p.stock)){
  if(!validMonth(m)||!isObj(r)||!Array.isArray(r.rows)||r.rows.length>3000||!Array.isArray(r.audit)||r.audit.length>20000)throw Error('รอบตรวจนับสต๊อกไม่ถูกต้อง');
  let seen=new Set();
  for(const v of r.rows){if(!isObj(v)||typeof v.id!=='string'||seen.has(v.id)||!catalog.has(v.toolId)||!nonNegative(v.baseline)||!(v.counted===null||nonNegative(v.counted))||!acceptableString(v.unit,60)||!acceptableString(v.iso,40)||!acceptableString(v.length,40)||!acceptableString(v.location,80)||!acceptableString(v.lot,80))throw Error('รายการตรวจนับไม่ถูกต้อง');seen.add(v.id);}
  stockCount++;
 }
 for(const [m,r] of Object.entries(p.review)){
  if(!validMonth(m)||!isObj(r)||!isObj(r.items)||!Array.isArray(r.audit)||r.audit.length>20000)throw Error('แฟ้มผู้ตรวจทานรายเดือนไม่ถูกต้อง');
  for(const [id,v] of Object.entries(r.items))if(!catalog.has(id)||!isObj(v)||!acceptableString(v.reviewer,100)||!['pending','progress','revision','reviewed'].includes(v.status)||!acceptableString(v.note,1000)||!acceptableString(v.reviewDate,60))throw Error('บันทึกผู้ตรวจทานรายเดือนไม่ถูกต้อง');
  reviewCount++;
 }
 return [stockCount,reviewCount];
}
function checkReferences(p){
 if(!window.VEJDANTA_REFERENCE_REGISTRY)throw Error('โมดูลทะเบียนเอกสารยังไม่พร้อม');
 const n=window.VEJDANTA_REFERENCE_REGISTRY.validate(p);
 return [n,p.audit.length];
}
function checkEditor(p){if(!window.VEJDANTA_EDITOR)throw Error('โมดูลบรรณาธิการยังไม่พร้อม');return [window.VEJDANTA_EDITOR.validate(p),p.history.length];}
function checkEditorialReview(p){if(!window.VEJDANTA_EDITORIAL_REVIEW)throw Error('โมดูลตรวจทานฉบับร่างยังไม่พร้อม');return [window.VEJDANTA_EDITORIAL_REVIEW.validate(p),p.history.length];}
function checkImages(p){if(!window.VEJDANTA_IMAGES)throw Error('โมดูลภาพประกอบยังไม่พร้อม');return window.VEJDANTA_IMAGES.validate(p);}
function checkImageReview(p){if(!window.VEJDANTA_IMAGE_REVIEW)throw Error('โมดูลตรวจทานภาพยังไม่พร้อม');return window.VEJDANTA_IMAGE_REVIEW.validate(p);}
function checkQuestionBank(p){if(!window.VEJDANTA_QUESTION_BANK)throw Error('โมดูลคลังคำถามยังไม่พร้อม');return window.VEJDANTA_QUESTION_BANK.validate(p);}
function checkImageEvidence(p){if(!window.VEJDANTA_IMAGE_EVIDENCE)throw Error('โมดูลหลักฐานภาพยังไม่พร้อม');return window.VEJDANTA_IMAGE_EVIDENCE.validate(p);}
function checkLearning(p){if(!window.VEJDANTA_LEARNING)throw Error('โมดูลประวัติคะแนนยังไม่พร้อม');return window.VEJDANTA_LEARNING.validate(p);}
function checkSmartReview(p){if(!window.VEJDANTA_SMART_REVIEW)throw Error('โมดูลฝึกจุดอ่อนยังไม่พร้อม');return window.VEJDANTA_SMART_REVIEW.validate(p);}
function checkGoals(p){if(!window.VEJDANTA_GOALS)throw Error('โมดูลเป้าหมายยังไม่พร้อม');return window.VEJDANTA_GOALS.validate(p);}
function checkRepairs(p){if(!window.VEJDANTA_HANDPIECE_REPAIR)throw Error('โมดูลทะเบียนซ่อมยังไม่พร้อม');return window.VEJDANTA_HANDPIECE_REPAIR.validate(p);}
function checkAchievements(p){if(!window.VEJDANTA_ACHIEVEMENTS)throw Error('โมดูล Achievement ยังไม่พร้อม');return window.VEJDANTA_ACHIEVEMENTS.validate(p);}
function checkReadingHistory(rows){
 if(!Array.isArray(rows)||rows.length>20)throw Error('ประวัติการเข้าชมไม่ถูกต้อง');
 const seen=new Set();for(const r of rows){if(!isObj(r)||!catalog.has(r.id)||seen.has(r.id)||!Number.isFinite(r.at)||r.at<=0||r.at>8640000000000000)throw Error('รายการประวัติการเข้าชมไม่ถูกต้อง');seen.add(r.id);}return [rows.length];
}
const validators={readingHistory:checkReadingHistory,handpieceRepair:checkRepairs,achievements:checkAchievements,goals:checkGoals,smartReview:checkSmartReview,learning:checkLearning,questionBank:checkQuestionBank,imageEvidence:checkImageEvidence,imageReview:checkImageReview,profile:checkProfile,stock:checkStock,reviews:checkReviews,monthly:checkMonthly,references:checkReferences,editor:checkEditor,editorialReview:checkEditorialReview,images:checkImages};
const blank={readingHistory:[],profile:{name:'Userdemo',favorites:[],aliases:{}},stock:{variants:[],events:[]},reviews:{},monthly:{version:1,stock:{},review:{},stockMonth:'2026-12',reviewMonth:'2026-12'},references:{schema:1,items:{},audit:[]},editor:{schema:1,items:{},history:[]},editorialReview:{schema:1,items:{},history:[]},images:{schema:1,items:{}},imageReview:{schema:1,items:{},history:[]},imageEvidence:{schema:1,items:{},history:[]},questionBank:{schema:1,items:[],history:[]},learning:{schema:1,history:[]},smartReview:{schema:1,attempts:[]},goals:{schema:1,target:9,setAt:''},achievements:{schema:1,resetAt:''},handpieceRepair:{schema:1,records:[],audit:[]}};
function readCurrent(){const data={};const present={};for(const item of STORE_KEYS){const raw=window.VEJDANTA_LOCAL.storage.getItem(item.key);present[item.id]=raw!==null;data[item.id]=raw===null?structuredClone(blank[item.id]):JSON.parse(raw);if(item.id==='profile'&&raw===null&&typeof window.VEJDANTA_PROFILE_SNAPSHOT==='function'){data[item.id]=window.VEJDANTA_PROFILE_SNAPSHOT();present[item.id]=true;}validators[item.id](data[item.id]);}return {data,present};}
window.VEJDANTA_CHECK_STORAGE=()=>STORE_KEYS.map(item=>{try{let raw=window.VEJDANTA_LOCAL.storage.getItem(item.key);if(raw===null&&item.id==='profile'){for(const old of ['vejdanta-demo-v01','vejdanta_v02_local']){const legacy=window.VEJDANTA_LOCAL.storage.getItem(old);if(legacy!==null){const parsed=JSON.parse(legacy);if(!isObj(parsed))throw Error('ข้อมูลเดิมผิดรูปแบบ');break;}}}if(raw===null)return {label:item.label,status:'empty'};validators[item.id](JSON.parse(raw));return {label:item.label,status:'ok'};}catch(_){return {label:item.label,status:'error'};}});
function getCounts(d){return {readingHistory:validators.readingHistory(d.readingHistory),profile:validators.profile(d.profile),stock:validators.stock(d.stock),reviews:validators.reviews(d.reviews),monthly:validators.monthly(d.monthly),references:validators.references(d.references),editor:validators.editor(d.editor),editorialReview:validators.editorialReview(d.editorialReview),images:validators.images(d.images),imageReview:validators.imageReview(d.imageReview),imageEvidence:validators.imageEvidence(d.imageEvidence),questionBank:validators.questionBank(d.questionBank),learning:validators.learning(d.learning),smartReview:validators.smartReview(d.smartReview),goals:validators.goals(d.goals),achievements:validators.achievements(d.achievements),handpieceRepair:validators.handpieceRepair(d.handpieceRepair)};}
function reportRows(d,counts,present){return STORE_KEYS.map(item=>{const n=counts[item.id].join(' / ');return `<div class="v100-row"><span>${safeText(item.label)}</span><strong>${safeText(n)}${present&&!present[item.id]?' · ยังไม่มีข้อมูล':''}</strong></div>`}).join('')}
function presentInfo(){
 const el=document.getElementById('v100-backup-slot');if(!el)return;pending=null;selectionToken++;
 el.innerHTML=`<section class="card v100-card" aria-label="สำรองและกู้คืนทั้งหมด"><h3>🛡️ สำรองและกู้คืนโปรไฟล์นี้ · 17 ส่วน</h3><div class="v100-info">ปลายทาง: ${safeText(window.VEJDANTA_LOCAL.current().name)} · ${safeText(window.VEJDANTA_LOCAL.id.slice(0,8))}</div><p class="subtle">รวมโปรไฟล์ สต๊อก ผู้ตรวจทาน แฟ้มรายเดือน ทะเบียนเอกสาร ฉบับร่าง ภาพ คลังคำถาม ประวัติคะแนน เหรียญความสำเร็จ และประวัติการเข้าชมในไฟล์ JSON เดียว บันทึกในอุปกรณ์ของท่าน ไม่ส่งขึ้นเซิร์ฟเวอร์ · JSON ไม่ได้เข้ารหัส โปรดเก็บในที่ปลอดภัยและไม่ใส่ข้อมูลผู้ป่วย</p><div class="actions"><button type="button" class="btn" id="v100-export">⬇ สำรองทั้งหมด (JSON + SHA-256)</button><button type="button" class="btn white" id="v100-choose">⬆ เลือกไฟล์เพื่อกู้คืน</button></div><p class="subtle">SHA-256 ตรวจความเปลี่ยนแปลงของเนื้อหา ไม่ใช่การเข้ารหัสหรือการยืนยันผู้สร้างไฟล์</p><p class="subtle" id="v162-export-status" role="status"></p><input id="v100-file" type="file" accept=".json,application/json" hidden><div id="v100-preview" aria-live="polite"></div><p class="subtle" style="margin-top:10px">⚠️ อย่าลบไฟล์สำรองเก่า ก่อนยืนยันว่ากู้คืนสำเร็จ การกู้คืนจะแทนที่เฉพาะส่วนที่มีอยู่ในรูปแบบไฟล์สำรองบนเบราว์เซอร์นี้เท่านั้น ส่วนที่ไม่รองรับในไฟล์เก่าจะคงเดิม</p></section>`;
}
let exporting=false;
async function dl(){if(exporting)return;exporting=true;const button=document.getElementById('v100-export');if(button)button.disabled=true;try{
 const {data,present}=readCurrent();const payload={format:BACKUP_FORMAT,schemaVersion:1,exportedAt:new Date().toISOString(),appVersion:'2.0.66',sourceProfile:{id:window.VEJDANTA_LOCAL.id,name:data.profile.name},sections:data,sectionsPresent:present};
 payload.integrity={algorithm:'SHA-256',canonical:'sorted-json-v1',value:await digest(payload)};
 const json=JSON.stringify(payload,null,2);const blob=new Blob([json],{type:'application/json'});if(blob.size>MAX_BYTES)throw Error('ไฟล์สำรองเกิน 10 MB ไม่สามารถนำเข้าด้วยระบบนี้ได้');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='VEJDANTA-full-backup-'+window.VEJDANTA_LOCAL.id.slice(0,8)+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 const status=document.getElementById('v162-export-status');if(status)status.textContent='✅ สร้างไฟล์พร้อม SHA-256 แล้ว กรุณาตรวจสอบไฟล์ในอุปกรณ์';
 }catch(e){alert('สำรองไม่สำเร็จ: '+e.message)}finally{exporting=false;if(button)button.disabled=false;}
}
function parseBackup(payload){
 if(!isObj(payload)||payload.format!==BACKUP_FORMAT||payload.schemaVersion!==1||!isObj(payload.sections)||!isObj(payload.sectionsPresent))throw Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองรวม VEJDANTA v1.0');
 const ids=Object.keys(payload.sections).sort().join(',');
 const seen=Object.keys(payload.sectionsPresent).sort().join(',');
 const full=STORE_KEYS.map(s=>s.id).sort().join(',');
 const preHistory=STORE_KEYS.filter(s=>s.id!=='readingHistory').map(s=>s.id).sort().join(',');
 const legacy=LEGACY_IDS.slice().sort().join(',');
 const previous=PRE_EDITOR_IDS.slice().sort().join(',');
 const preReview=PRE_REVIEW_IDS.slice().sort().join(',');
 const preImages=PRE_IMAGES_IDS.slice().sort().join(',');
 const preImageReview=PRE_IMAGE_REVIEW_IDS.slice().sort().join(',');
 const preEvidence=PRE_EVIDENCE_IDS.slice().sort().join(',');
 const preQuestion=PRE_QUESTION_IDS.slice().sort().join(',');
 const preLearning=PRE_LEARNING_IDS.slice().sort().join(',');
 const preSmart=PRE_SMART_IDS.slice().sort().join(',');
 const preGoals=PRE_GOALS_IDS.slice().sort().join(',');
 const preAchievements=PRE_ACHIEVEMENTS_IDS.slice().sort().join(',');
 const preRepairs=PRE_REPAIRS_IDS.slice().sort().join(',');
 if(!((ids===full&&seen===full)||(ids===preHistory&&seen===preHistory)||(ids===legacy&&seen===legacy)||(ids===previous&&seen===previous)||(ids===preReview&&seen===preReview)||(ids===preImages&&seen===preImages)||(ids===preImageReview&&seen===preImageReview)||(ids===preEvidence&&seen===preEvidence)||(ids===preQuestion&&seen===preQuestion)||(ids===preLearning&&seen===preLearning)||(ids===preSmart&&seen===preSmart)||(ids===preGoals&&seen===preGoals)||(ids===preAchievements&&seen===preAchievements)||(ids===preRepairs&&seen===preRepairs)))throw Error('ข้อมูลสำรองมีส่วนเกินหรือขาด');
 const source=payload.sourceProfile;if(source!==undefined&&(!isObj(source)||!window.VEJDANTA_LOCAL.validId(source.id)||!acceptableString(source.name,40)))throw Error('รหัสต้นทางในไฟล์ไม่ถูกต้อง');const included=Object.keys(payload.sections);const isPreHistory=!included.includes('readingHistory');const isLegacy=ids===legacy;const isPrevious=ids===previous;const isPreReview=ids===preReview;const isPreImages=ids===preImages;const isPreImageReview=ids===preImageReview;const isPreEvidence=ids===preEvidence;const isPreQuestion=ids===preQuestion;const isPreLearning=ids===preLearning;const isPreSmart=ids===preSmart;const isPreGoals=ids===preGoals;const isPreAchievements=ids===preAchievements;const isPreRepairs=ids===preRepairs;
 const sections={...payload.sections},present={...payload.sectionsPresent};
 if(isLegacy){
  // Do not erase current source register when importing an older four-part backup.
  const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-references-v115');
  sections.references=raw===null?structuredClone(blank.references):JSON.parse(raw);
  present.references=raw!==null;
 }
 if(isLegacy||isPrevious){
  const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-editor-v124');
  sections.editor=raw===null?structuredClone(blank.editor):JSON.parse(raw);
  present.editor=raw!==null;
 }
 if(isLegacy||isPrevious||isPreReview){
  const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-editorial-reviews-v125');
  sections.editorialReview=raw===null?structuredClone(blank.editorialReview):JSON.parse(raw);
  present.editorialReview=raw!==null;
 }
 if(isLegacy||isPrevious||isPreReview||isPreImages){
  const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-images-v126');
  sections.images=raw===null?structuredClone(blank.images):JSON.parse(raw);
  present.images=raw!==null;
 }
 if(isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){
  const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-image-review-v128');
  sections.imageReview=raw===null?structuredClone(blank.imageReview):JSON.parse(raw);
  present.imageReview=raw!==null;
 }
 if(isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-image-evidence-v131');sections.imageEvidence=raw===null?structuredClone(blank.imageEvidence):JSON.parse(raw);present.imageEvidence=raw!==null;}
 if(isPreQuestion||isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-question-bank-v132');sections.questionBank=raw===null?structuredClone(blank.questionBank):JSON.parse(raw);present.questionBank=raw!==null;}
 if(isPreLearning||isPreQuestion||isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-learning-v133');sections.learning=raw===null?structuredClone(blank.learning):JSON.parse(raw);present.learning=raw!==null;}
 if(isPreSmart||isPreLearning||isPreQuestion||isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-smart-review-v136');sections.smartReview=raw===null?structuredClone(blank.smartReview):JSON.parse(raw);present.smartReview=raw!==null;}
 if(isPreGoals||isPreSmart||isPreLearning||isPreQuestion||isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-goals-v138');sections.goals=raw===null?structuredClone(blank.goals):JSON.parse(raw);present.goals=raw!==null;}
 if(isPreAchievements||isPreGoals||isPreSmart||isPreLearning||isPreQuestion||isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-achievements-v139');sections.achievements=raw===null?structuredClone(blank.achievements):JSON.parse(raw);present.achievements=raw!==null;}
 if(isPreRepairs||isPreAchievements||isPreGoals||isPreSmart||isPreLearning||isPreQuestion||isPreEvidence||isLegacy||isPrevious||isPreReview||isPreImages||isPreImageReview){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-handpiece-repair-v140');sections.handpieceRepair=raw===null?structuredClone(blank.handpieceRepair):JSON.parse(raw);present.handpieceRepair=raw!==null;}
 if(isPreHistory){const raw=window.VEJDANTA_LOCAL.storage.getItem('vejdanta-reading-history-v148');sections.readingHistory=raw===null?[]:JSON.parse(raw);present.readingHistory=raw!==null;}
 for(const item of STORE_KEYS)if(typeof present[item.id]!=='boolean')throw Error('สถานะส่วนข้อมูลไม่ถูกต้อง');
 const counts=getCounts(sections);
 return {source:source||null,data:sections,present,counts,included,isPreHistory,isLegacy,isPrevious,isPreReview,isPreImages,isPreImageReview,isPreEvidence,isPreQuestion,isPreLearning,isPreGoals,isPreRepairs,date:acceptableString(payload.exportedAt,40)?payload.exportedAt:'ไม่ระบุ'};
}
async function chooseFile(file){const token=++selectionToken;pending=null;const box=document.getElementById('v100-preview');if(!box||!file)return;
 if(file.size>MAX_BYTES||file.size===0){box.innerHTML='<p class="v100-error">ไฟล์เกิน 10 MB หรือเป็นไฟล์ว่าง</p>';return;}
 if(!/\.json$/i.test(file.name)){box.innerHTML='<p class="v100-error">โปรดเลือกไฟล์ .json</p>';return;}
 try{const text=await file.text();if(token!==selectionToken||!box.isConnected)return;if(text.length>MAX_BYTES)throw Error('ไฟล์ใหญ่เกินกำหนด');const payload=JSON.parse(text);const verified=await verifyIntegrity(payload);if(token!==selectionToken||!box.isConnected)return;const data=parseBackup(payload);data.verified=verified;
 let current;try{current=readCurrent()}catch(e){throw Error('ข้อมูลปัจจุบันมีข้อผิดพลาด: '+e.message)}
 const currentCounts=getCounts(current.data);data.target=window.VEJDANTA_LOCAL.id;data.snapshot=STORE_KEYS.map(i=>window.VEJDANTA_LOCAL.storage.getItem(i.key));pending=data;const cross=!!data.source&&data.source.id!==data.target;const warning=cross?'ไฟล์มาจากอีกโปรไฟล์: จะคงชื่อและรหัสประจำตัวปลายทาง แต่ข้อมูลส่วนอื่นในไฟล์อาจแทนที่ข้อมูลเดิม':!data.source?'ไฟล์รุ่นเก่าไม่ระบุรหัสต้นทาง: คงชื่อปลายทาง กรุณาตรวจสอบเจ้าของไฟล์ก่อนกู้คืน':'รหัสต้นทางตรงกับโปรไฟล์ปัจจุบัน';
 box.innerHTML=`<div class="v100-preview"><strong>🔎 ตรวจไฟล์แล้ว: ${safeText(file.name)}</strong><p class="subtle">วันที่สำรอง: ${safeText(data.date)}</p>${data.verified?'<div class="v100-info">✅ SHA-256 ตรงกับเนื้อหาไฟล์</div>':'<div class="v100-error">⚠️ ไฟล์เก่าไม่มี SHA-256 ตรวจได้เฉพาะรูปแบบข้อมูล</div><label class="v100-consent"><input type="checkbox" id="v162-legacy"> เข้าใจว่าไฟล์นี้ยังไม่ได้ตรวจความสมบูรณ์ด้วย SHA-256</label>'}<div class="v100-info">ต้นทาง: ${safeText(data.source?data.source.name+' · '+data.source.id.slice(0,8):data.data.profile.name+' · ไม่ระบุรหัส')}<br>ปลายทาง: ${safeText(current.data.profile.name+' · '+data.target.slice(0,8))}<br>${safeText(warning)}</div>${cross||!data.source?'<label class="v100-consent"><input type="checkbox" id="v160-cross"> ยืนยันว่าเลือกไฟล์ของผู้ใช้ถูกต้องและอนุญาตให้นำเข้าปลายทางนี้</label>':''}${data.isLegacy?'<div class="v100-info">ไฟล์เก่า 4 ส่วน: รักษาทะเบียนเอกสารและฉบับร่างปัจจุบันไว้</div>':data.isPrevious?'<div class="v100-info">ไฟล์เก่า 5 ส่วน: รักษาฉบับร่างและผลตรวจทานในเครื่องไว้</div>':data.isPreReview?'<div class="v100-info">ไฟล์เก่า 6 ส่วน: รักษาผลตรวจทานและภาพในเครื่องไว้</div>':data.isPreImages?'<div class="v100-info">ไฟล์เก่า 7 ส่วน: รักษาทะเบียนภาพในเครื่องไว้</div>':data.isPreImageReview?'<div class="v100-info">ไฟล์เก่า 8 ส่วน: รักษาประวัติตรวจทานภาพในเครื่องไว้</div>':data.isPreEvidence?'<div class="v100-info">ไฟล์เก่า 9 ส่วน: รักษาทะเบียนหลักฐานภาพและคลังคำถามในเครื่องไว้</div>':data.isPreQuestion?'<div class="v100-info">ไฟล์เก่า 10 ส่วน: รักษาคลังคำถามและประวัติคะแนนในเครื่องไว้</div>':data.isPreLearning?'<div class="v100-info">ไฟล์เก่า 11 ส่วน: รักษาประวัติคะแนนในเครื่องไว้</div>':data.isPreSmart?'<div class="v100-info">ไฟล์เก่า 12 ส่วน: รักษาผลฝึกจุดอ่อนในเครื่องไว้</div>':data.isPreGoals?'<div class="v100-info">ไฟล์เก่า 13 ส่วน: รักษาเป้าหมาย เหรียญ และ Achievement ในเครื่องไว้</div>':data.isPreAchievements?'<div class="v100-info">ไฟล์เก่า 14 ส่วน: รักษา Achievement และทะเบียนซ่อมในเครื่องไว้</div>':data.isPreRepairs?'<div class="v100-info">ไฟล์เก่า 15 ส่วน: รักษาทะเบียนซ่อมในเครื่องไว้</div>':''}<div class="v100-thead"><b>ประเภท</b><b>ในไฟล์ (แทนที่ข้อมูลเดิม)</b></div>${data.isPreHistory?'<div class="v100-info">ไฟล์เก่า: ส่วนที่ไม่มีในรูปแบบไฟล์ รวมถึงประวัติการเข้าชม จะไม่ถูกแทนที่</div>':''}${reportRows(data.data,data.counts,data.present)}<details><summary>เปรียบเทียบกับข้อมูลในเครื่องปัจจุบัน</summary>${reportRows(current.data,currentCounts,current.present)}</details><label class="v100-consent"><input type="checkbox" id="v100-consent"> ข้าพเจ้าได้สำรองข้อมูลปัจจุบันแล้ว และยืนยันให้แทนที่เฉพาะส่วนที่มีในไฟล์สำรอง (รวมส่วนที่ระบุว่าว่าง)</label><div class="actions"><button type="button" class="btn" id="v100-restore" disabled>ยืนยันกู้คืนข้อมูลทั้งหมด</button><button type="button" class="btn white" id="v100-cancel">ยกเลิก</button></div></div>`;
 }catch(e){if(token!==selectionToken||!box.isConnected)return;pending=null;box.innerHTML=`<p class="v100-error">❌ ตรวจไฟล์ไม่ผ่าน: ${safeText(e.message)}</p>`;}
}
function restore(){if(!pending||!document.getElementById('v100-consent')?.checked)return;if(!pending.verified&&!document.getElementById('v162-legacy')?.checked){alert('กรุณายืนยันความเสี่ยงของไฟล์รุ่นเก่าก่อน');return;}const gate=document.getElementById('v160-cross');if(gate&&!gate.checked){alert('กรุณายืนยันต้นทางและปลายทางก่อน');return;}if(pending.target!==window.VEJDANTA_LOCAL.id||STORE_KEYS.some((i,k)=>window.VEJDANTA_LOCAL.storage.getItem(i.key)!==pending.snapshot[k])){pending=null;document.getElementById('v100-preview').textContent='ข้อมูลเปลี่ยนหลังตรวจไฟล์ โปรดเลือกไฟล์ใหม่';return;}
 if(!confirm('ยืนยันแทนที่ข้อมูลเฉพาะส่วนที่มีในไฟล์สำรองในโปรไฟล์ที่กำลังใช้?\\nการยืนยันนี้ไม่สามารถยกเลิกได้'))return;
 const before=new Map();try{
  // Check the backup again and pre-serialize before touching storage.
  const parsed=parseBackup({format:BACKUP_FORMAT,schemaVersion:1,sections:pending.data,sectionsPresent:pending.present,...(pending.source?{sourceProfile:pending.source}:{})});
  const priorProfile=readCurrent().data.profile;const cross=!parsed.source||parsed.source.id!==window.VEJDANTA_LOCAL.id;if(cross&&parsed.present.profile)parsed.data.profile.name=priorProfile.name;if(parsed.present.profile){for(const k of ['clinic','avatar'])if(parsed.data.profile[k]===undefined&&priorProfile[k]!==undefined)parsed.data.profile[k]=priorProfile[k];}
  const writes=STORE_KEYS.filter(item=>pending.included.includes(item.id)).map(item=>[item.key,parsed.present[item.id]?JSON.stringify(parsed.data[item.id]):item.id==='profile'?JSON.stringify({...blank.profile,name:priorProfile.name}):null]);
  for(const [key] of writes)before.set(key,window.VEJDANTA_LOCAL.storage.getItem(key));
  for(const [key,val] of writes){if(val===null)window.VEJDANTA_LOCAL.storage.removeItem(key);else window.VEJDANTA_LOCAL.storage.setItem(key,val);}
  window.VEJDANTA_LOCAL.reloadProfile();
 }catch(e){let rollbackError=false;for(const [key,val] of before){try{if(val===null)window.VEJDANTA_LOCAL.storage.removeItem(key);else window.VEJDANTA_LOCAL.storage.setItem(key,val)}catch(_){rollbackError=true}}
  alert('กู้คืนไม่สำเร็จ: '+e.message+(rollbackError?'\\n⚠️ การย้อนข้อมูลบางส่วนไม่สำเร็จ กรุณาอย่าแก้สต๊อกและใช้ไฟล์สำรองกู้คืน':'\\nคืนข้อมูลเดิมแล้ว'));
 }
}
const css=document.createElement('style');css.textContent=`.v100-card{border:1px solid #99cbfa;background:#f5faff}.v100-card h3{margin-top:0;color:#103e73}.v100-row,.v100-thead{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:8px;padding:9px 0;border-bottom:1px solid #d9eaf7;font-size:13px;overflow-wrap:anywhere}.v100-thead{font-size:12px;color:#3974aa}.v100-preview{padding:12px;border:1px solid #b9d6ed;border-radius:12px;margin-top:14px;background:#fff}.v100-preview details{margin:12px 0}.v100-preview summary{cursor:pointer;color:#1769ad}.v100-consent{display:flex;align-items:flex-start;gap:9px;margin:16px 0;font-size:13px;line-height:1.6}.v100-consent input{margin-top:5px}.v100-error{color:#a11b35;background:#fff1f1;padding:12px;border-radius:9px}.v100-info{margin-top:12px;background:#e5f7ed;color:#0d653a;border-radius:9px;padding:11px;font-size:13px}@media(max-width:500px){.v100-row,.v100-thead{grid-template-columns:1fr}.v100-card .actions{flex-wrap:wrap}}`;
document.head.appendChild(css);
const main=document.getElementById('main');const obs=new MutationObserver(()=>{if(document.getElementById('v100-backup-slot')&&!document.getElementById('v100-export'))presentInfo()});if(main)obs.observe(main,{childList:true,subtree:false});presentInfo();
document.addEventListener('click',e=>{const id=e.target.closest('button')?.id;if(id==='v100-export')dl();if(id==='v100-choose')document.getElementById('v100-file')?.click();if(id==='v100-cancel'){selectionToken++;pending=null;document.getElementById('v100-preview').replaceChildren()}if(id==='v100-restore')restore();});
document.addEventListener('change',e=>{if(e.target.id==='v100-file'){chooseFile(e.target.files?.[0]);e.target.value='';}if(e.target.id==='v100-consent'){const b=document.getElementById('v100-restore');if(b)b.disabled=!e.target.checked;}});
})();
