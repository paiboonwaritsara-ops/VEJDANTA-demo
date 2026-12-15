(()=>{'use strict';
const config=window.VEJDANTA_AUTH_CONFIG||{};
const configured=config.enabled===true&&/^AIza[\w-]{20,100}$/.test(config.apiKey||'');
let session=null,busy=false,message='',timer;
const root=()=>document.getElementById('v158-auth-slot');
const usable=()=>configured&&navigator.onLine&&window.isSecureContext;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function request(action,body){
 if(!usable())throw new Error('UNAVAILABLE');
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
 try{const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+encodeURIComponent(config.apiKey),{method:'POST',headers:{'Content-Type':'application/json','X-Firebase-Locale':'th'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin',signal:controller.signal});
 const json=await response.json();if(!response.ok)throw new Error(json.error?.message||'REQUEST_FAILED');return json;
 }finally{clearTimeout(timeout);}
}
function clearSession(){clearTimeout(timer);session=null;}
function accept(data){if(typeof data.idToken!=='string'||!data.idToken||typeof data.localId!=='string'||!data.localId)throw new Error('INVALID_RESPONSE');clearSession();const expiry=Math.min(3600,Math.max(1,Number(data.expiresIn)||3600));session={token:data.idToken,uid:data.localId,email:String(data.email||''),verified:false};timer=setTimeout(()=>{clearSession();message='หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่';paint(true);},expiry*1000);}
async function lookup(){const current=session;if(!current)return;const result=await request('lookup',{idToken:current.token});const user=result.users?.[0];if(!user||user.localId!==current.uid){clearSession();throw new Error('INVALID_RESPONSE');}if(session===current){current.verified=user.emailVerified===true;current.email=String(user.email||current.email);}}
function friendly(err){const code=String(err?.message||'');if(/INVALID_PASSWORD|INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_EMAIL|USER_DISABLED/.test(code))return 'เข้าสู่ระบบไม่ได้ กรุณาตรวจอีเมลและรหัสผ่าน';if(/WEAK_PASSWORD|PASSWORD_DOES_NOT_MEET/.test(code))return 'รหัสผ่านไม่ตรงตามนโยบายความปลอดภัย';if(/TOO_MANY_ATTEMPTS|QUOTA/.test(code))return 'มีคำขอมากเกินไป กรุณาลองใหม่ภายหลัง';if(/INVALID_ID_TOKEN|TOKEN_EXPIRED|USER_NOT_FOUND/.test(code)){clearSession();return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';}return 'ดำเนินการไม่สำเร็จ กรุณาตรวจเครือข่ายหรือการตั้งค่าบริการ';}
function paint(force=false){const slot=root();if(!slot)return;if(slot.dataset.authMounted&&!force)return;slot.dataset.authMounted='1';const active=usable();
 const status=!navigator.onLine?'ออฟไลน์ · ใช้ข้อมูลในเครื่องได้':!configured?'ยังไม่ตั้งค่า Firebase หรือยังโหลดการตั้งค่าไม่ได้':!window.isSecureContext?'ต้องเปิดผ่าน HTTPS':session?(session.verified?'ยืนยันอีเมลแล้ว':'เข้าสู่ระบบแล้ว · รอยืนยันอีเมล'):'พร้อมเข้าสู่ระบบออนไลน์';
 const disabled=(!active||busy)?'disabled':'';const notice=message?`<p role="status" class="info">${esc(message)}</p>`:'';
 slot.innerHTML=`<section class="card" style="margin:12px 0"><div class="sectiontitle">👤 บัญชีออนไลน์ · Phase 3</div><p class="subtle">สถานะ: <strong>${esc(status)}</strong></p><p class="subtle">บัญชีออนไลน์เป็นทางเลือก ข้อมูลสารานุกรม รายการโปรด และประวัติยังอยู่ในเบราว์เซอร์เดิม ไม่แยกตามบัญชีและไม่ซิงก์ขึ้นคลาวด์ หลีกเลี่ยงการใช้เครื่องร่วมกันสำหรับข้อมูลส่วนตัว</p>${session?`<p>อีเมล: ${esc(session.email)}</p><div class="actions">${!session.verified?`<button type="button" class="btn" data-auth="verify" ${disabled}>ส่งอีเมลยืนยัน</button><button type="button" class="btn white" data-auth="check" ${disabled}>ตรวจการยืนยัน</button>`:''}<button type="button" class="btn white" data-auth="logout" ${busy?'disabled':''}>ออกจากบัญชีออนไลน์</button></div>`:`<form id="v158-auth-form"><label class="fieldlabel" for="v158-email">อีเมล</label><input id="v158-email" type="email" class="field" maxlength="254" autocomplete="email" required ${disabled}><label class="fieldlabel" for="v158-password">รหัสผ่าน (สมัครใหม่อย่างน้อย 12 ตัวอักษร)</label><input id="v158-password" type="password" class="field" maxlength="128" autocomplete="current-password" required ${disabled}><div class="actions" style="margin-top:12px;flex-wrap:wrap"><button class="btn" type="submit" ${disabled}>เข้าสู่ระบบ</button><button class="btn white" type="button" data-auth="signup" ${disabled}>สมัครสมาชิก</button><button class="btn white" type="button" data-auth="reset" ${disabled}>ลืมรหัสผ่าน</button></div></form>`}${notice}<p class="subtle">${configured?'ส่งอีเมลและรหัสผ่านให้ Firebase Authentication เมื่อกดดำเนินการเท่านั้น ไม่เก็บรหัสผ่านหรือ token ลงเครื่อง และต้องเข้าสู่ระบบใหม่เมื่อรีโหลด':'ยังไม่รับอีเมลหรือรหัสผ่าน หากยังไม่ได้ตั้งค่าบริการหรือโหลดการตั้งค่าไม่สำเร็จ'}</p></section>`;
 slot.querySelector('form')?.addEventListener('submit',e=>{e.preventDefault();run('login');});slot.querySelectorAll('[data-auth]').forEach(b=>b.addEventListener('click',()=>run(b.dataset.auth)));
}
async function run(action){if(busy)return;if(action==='logout'){clearSession();message='ออกจากบัญชีออนไลน์แล้ว ข้อมูลในเครื่องยังคงเดิม';paint(true);return;}if(!usable())return;
 const emailInput=document.getElementById('v158-email'),passwordInput=document.getElementById('v158-password');const email=emailInput?.value.trim()||'',password=passwordInput?.value||'';
 if(['login','signup','reset'].includes(action)&&(!email||!emailInput.checkValidity())){emailInput?.reportValidity();return;}
 if(action==='signup'&&password.length<12){message='กรุณาตั้งรหัสผ่านอย่างน้อย 12 ตัวอักษร';passwordInput.focus();return void alert(message);}
 if(action==='login'&&!password){passwordInput?.reportValidity();return;}
 if(action==='signup'&&!confirm('สมัครบัญชีออนไลน์โดยส่งอีเมลและรหัสผ่านไปยัง Firebase Authentication? ยังไม่ซิงก์ข้อมูลในเครื่อง'))return;
 if(passwordInput)passwordInput.value='';busy=true;message='กำลังดำเนินการ';paint(true);
 try{if(action==='login'||action==='signup'){accept(await request(action==='signup'?'signUp':'signInWithPassword',{email,password,returnSecureToken:true}));try{await lookup();}catch(e){message='เข้าสู่ระบบแล้ว แต่ยังตรวจสถานะอีเมลไม่ได้';}if(!session)throw new Error('INVALID_RESPONSE');message=session.verified?'เข้าสู่ระบบสำเร็จ':'เข้าสู่ระบบแล้ว กรุณายืนยันอีเมล';if(action==='signup'){try{await request('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:session.token});message='สมัครสำเร็จ โปรดตรวจอีเมลยืนยัน';}catch(e){message='สมัครสำเร็จ แต่ส่งอีเมลไม่สำเร็จ กรุณากดส่งอีกครั้ง';}}}
 else if(action==='reset'){try{await request('sendOobCode',{requestType:'PASSWORD_RESET',email});}catch(e){if(!/EMAIL_NOT_FOUND/.test(e.message))throw e;}message='หากมีบัญชีและบริการพร้อมใช้งาน จะได้รับอีเมลตั้งรหัสผ่านใหม่';}
 else if(action==='verify'&&session){await request('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:session.token});message='ส่งคำขอยืนยันอีเมลแล้ว';}
 else if(action==='check'&&session){await lookup();message=session?.verified?'ยืนยันอีเมลสำเร็จ':'ยังไม่พบการยืนยันอีเมล';}
 }catch(e){message=friendly(e);}finally{busy=false;paint(true);}
}
new MutationObserver(()=>paint()).observe(document.getElementById('main'),{childList:true});window.addEventListener('online',()=>paint(true));window.addEventListener('offline',()=>paint(true));paint();
})();
