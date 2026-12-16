/* Local profile namespaces. The original profile retains all historical keys. */
(()=>{'use strict';
const REG='vejdanta-local-identities-v159', SESSION='vejdanta-active-profile-v159', PROFILE='vejdanta-demo-merged-v04';
const uuid=()=>{if(window.crypto?.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return h.replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');};
const validId=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const validAvatar=x=>typeof x==='string'&&(x===''||(x.length<=90000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x)));
let raw,reg,id,error='';
function load(){const x=JSON.parse(raw.getItem(REG)||'null');if(!x||!Array.isArray(x.ids)||!x.ids.length||x.ids.length>30||!x.ids.every(validId)||new Set(x.ids).size!==x.ids.length||!x.ids.includes(x.legacy)||!x.ids.includes(x.active))throw Error('ทะเบียนโปรไฟล์ไม่ถูกต้อง');return x;}
function keyFor(k,target,registry=reg){return target===registry.legacy?String(k):'vejdanta-person-'+target+':'+String(k);}
function profile(target,registry=reg){for(const k of [PROFILE,'vejdanta-demo-v01','vejdanta_v02_local']){const v=raw.getItem(keyFor(k,target,registry));if(v!==null){const x=JSON.parse(v);if(x&&typeof x==='object')return x;}}return {name:'Userdemo',favorites:[],aliases:{},clinicAliases:{}};}
const norm=s=>String(s??'').trim().normalize('NFKC').toLocaleLowerCase('th');
function checkName(name,target,registry=load()){if(typeof name!=='string'||!name.trim()||name.trim().length>40)throw Error('กรุณาตั้งชื่อ 1–40 ตัวอักษร');if(registry.ids.some(other=>other!==target&&norm(profile(other,registry).name||'Userdemo')===norm(name)))throw Error('ชื่อนี้มีอยู่ในเครื่องแล้ว');}
try{raw=window.localStorage;if(raw.getItem(REG)===null){const first=uuid();raw.setItem(REG,JSON.stringify({legacy:first,active:first,ids:[first]}));}reg=load();let tab;try{tab=sessionStorage.getItem(SESSION);}catch(_){}id=reg.ids.includes(tab)?tab:reg.active;try{sessionStorage.setItem(SESSION,id);}catch(_){} }catch(e){error='เปิดพื้นที่โปรไฟล์ไม่ได้: '+e.message;}
const ensure=()=>{if(error||!id)throw Error(error||'ไม่พบโปรไฟล์');};
const storage=Object.freeze({getItem(k){ensure();return raw.getItem(keyFor(k,id));},setItem(k,v){ensure();if(k===PROFILE){const x=JSON.parse(String(v));const prev=profile(id);if(norm(prev.name)!==norm(x.name))checkName(x.name,id);}raw.setItem(keyFor(k,id),String(v));},removeItem(k){ensure();raw.removeItem(keyFor(k,id));}});
function list(){ensure();const r=load();return r.ids.map(i=>({id:i,name:String(profile(i,r).name||'Userdemo'),current:i===id}));}
function activate(target){ensure();const r=load();if(!r.ids.includes(target))throw Error('ไม่พบโปรไฟล์');raw.setItem(REG,JSON.stringify({...r,active:target}));try{sessionStorage.setItem(SESSION,target);}catch(e){throw Error('เบราว์เซอร์ไม่อนุญาตให้สลับโปรไฟล์');}window.location.reload();}
function create(name){ensure();name=String(name).trim();const r=load();if(r.ids.length>=30)throw Error('สูงสุด 30 โปรไฟล์');const target=uuid();checkName(name,target,r);const k=keyFor(PROFILE,target,r);raw.setItem(k,JSON.stringify({name,clinic:'',avatar:'',favorites:[],aliases:{},clinicAliases:{}}));try{raw.setItem(REG,JSON.stringify({...r,ids:[...r.ids,target]}));}catch(e){raw.removeItem(k);throw e;}activate(target);}
function update(fields){ensure();if(typeof window.VEJDANTA_PROFILE_APPLY!=='function')throw Error('ระบบโปรไฟล์ยังไม่พร้อม');const p=typeof window.VEJDANTA_PROFILE_SNAPSHOT==='function'?window.VEJDANTA_PROFILE_SNAPSHOT():profile(id);const next={...p,...fields};checkName(next.name,id);if(!validAvatar(next.avatar||''))throw Error('รูปโปรไฟล์ไม่ถูกต้อง');storage.setItem(PROFILE,JSON.stringify(next));window.VEJDANTA_PROFILE_APPLY(next,fields);return next;}
window.VEJDANTA_LOCAL=Object.freeze({id,error,storage,list,create,activate,update,validAvatar,current:()=>{ensure();return profile(id);}});
})();
