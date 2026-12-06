import { firebaseConfig } from './firebase-config.js';
const $=s=>document.querySelector(s);
const ld=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const say=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(say.t);say.t=setTimeout(()=>t.hidden=true,2200)};
let user=ld('cz-user',null),xp=ld('cz-xp',0),mute=ld('cz-mute',false),signup=false,fb=null;

/* ---------- sound effects (synthesized) ---------- */
let ac;
const TONES={tap:[[660,.04]],ok:[[523,.07],[784,.07],[1046,.14]],err:[[180,.2]],like:[[880,.07],[1320,.12]],level:[[523,.1],[659,.1],[784,.1],[1046,.35]]};
function sfx(k,f){if(mute)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();let t=ac.currentTime;
 for(const[fr,d]of(k==='key'?[[f,.04]]:TONES[k])){const o=ac.createOscillator(),g=ac.createGain();o.type=k==='err'?'sawtooth':'triangle';o.frequency.value=fr;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.12,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02);t+=d*.9}}catch{}}
const sndUi=()=>$('#sndBtn .material-symbols-outlined').textContent=mute?'volume_off':'volume_up';
$('#sndBtn').onclick=()=>{mute=!mute;sv('cz-mute',mute);sndUi();sfx('tap')};sndUi();

/* ---------- XP and levels (50 XP per level) ---------- */
const lv=()=>Math.floor(xp/50)+1;
function xpUi(){$('#lvlChip').textContent='Lv '+lv();$('#xpBar').style.width=(xp%50)*2+'%'}
function addXp(n){const b=lv();xp+=n;sv('cz-xp',xp);xpUi();cloudSave();if(lv()>b)levelUp()}
function levelUp(){sfx('level');burst(innerWidth/2,innerHeight/2);navigator.vibrate?.([40,40,80]);
 const d=document.createElement('div');d.className='lvlup';d.innerHTML=`<small>Level up</small><b>${lv()}</b>`;document.body.append(d);setTimeout(()=>d.remove(),2600)}

/* ---------- hook into the calculator ---------- */
let energy=0;
const pulse=()=>{const d=$('#mainDisplay');d.classList.remove('flash');void d.offsetWidth;d.classList.add('flash')};
const shake=()=>{const d=document.querySelector('#page-calculator .display-well');d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake')};
document.addEventListener('click',e=>{const k=e.target.closest('.calc-key');
 if(k){const eq=k.dataset.action==='equals',lab=$('#exprHistoryLabel').textContent;
  if(eq)setTimeout(()=>{if(!$('#errorBanner').hidden){sfx('err');shake()}else if($('#exprHistoryLabel').textContent!==lab){sfx('ok');pulse();addXp(3);energy=8}});
  else{const d=k.textContent.trim();sfx('key',/^\d$/.test(d)?420+d*45:k.classList.contains('key-op')?700:300);energy=Math.min(energy+1,6)}
  navigator.vibrate?.(8)}
 else if(e.target.closest('.star-btn'))sfx('like');
 else if(e.target.closest('.nav-pill,.mobile-tab,.tab-btn,.cat-btn,.chip,.btn-secondary,.mem-key,.btn-shift,.quick-mod,.matrix-row'))sfx('tap')},true);
$('#fromValue').addEventListener('change',()=>addXp(1));

/* ---------- auth: Firebase when configured, otherwise on-device demo ---------- */
const G='https://www.gstatic.com/firebasejs/10.12.2/';
if(firebaseConfig.apiKey!=='YOUR_API_KEY'){try{const[a,au,fs]=await Promise.all([import(G+'firebase-app.js'),import(G+'firebase-auth.js'),import(G+'firebase-firestore.js')]);const app=a.initializeApp(firebaseConfig);fb={au,fs,auth:au.getAuth(app),db:fs.getFirestore(app)}}catch{}}
const EM={'auth/email-already-in-use':'That email already has an account. Sign in instead.','auth/invalid-credential':'Email or password is incorrect.','auth/wrong-password':'Email or password is incorrect.','auth/user-not-found':'No account found for that email.','auth/weak-password':'Password must be at least 6 characters.','auth/network-request-failed':'No connection. Check your internet and try again.','auth/too-many-requests':'Too many attempts. Wait a minute and try again.'};
const hash=async s=>{try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch{return btoa(s)}};
function authMode(on){signup=on;$('#nameWrap').hidden=!on;$('#authTitle').textContent=on?'Create your account':'Welcome back';
 $('#authSub').textContent=on?'Save your level and settings.':'Sign in to keep your level and settings.';
 $('#authBtn').textContent=on?'Create account':'Sign in';$('#authSwitchText').textContent=on?'Already have an account?':'New to CALIZ?';
 $('#authSwitch').textContent=on?'Sign in':'Create an account';$('#authErr').textContent=''}
$('#authSwitch').onclick=()=>authMode(!signup);
$('#authForm').onsubmit=async e=>{e.preventDefault();
 const f=$('#authForm'),email=$('#aEmail').value.trim().toLowerCase(),pass=$('#aPass').value,name=$('#aName').value.trim();
 const err=m=>{$('#authErr').textContent=m;sfx('err');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake')};
 if(!/^\S+@\S+\.\S+$/.test(email))return err('Enter a valid email address.');
 if(pass.length<6)return err('Password must be at least 6 characters.');
 $('#authBtn').disabled=true;
 try{
  if(fb){
   if(signup){const c=await fb.au.createUserWithEmailAndPassword(fb.auth,email,pass);
    await fb.au.updateProfile(c.user,{displayName:name||email.split('@')[0]});fb.au.sendEmailVerification(c.user).catch(()=>{});say('Check your email to verify your account')}
   else await fb.au.signInWithEmailAndPassword(fb.auth,email,pass)}
  else{const users=ld('cz-users',{}),h=await hash(pass);
   if(signup){if(users[email])throw{code:'auth/email-already-in-use'};users[email]={name:name||email.split('@')[0],h};sv('cz-users',users)}
   else if(!users[email]||users[email].h!==h)throw{code:'auth/invalid-credential'};
   user={name:users[email].name,email};sv('cz-user',user);enter()}
 }catch(x){err(EM[x.code]||'Something went wrong. Try again.')}
 $('#authBtn').disabled=false};
$('#guestBtn').onclick=()=>{user={name:'Guest',email:''};sv('cz-user',user);enter()};
$('#forgot').onclick=async()=>{const email=$('#aEmail').value.trim();
 if(!email)return $('#authErr').textContent='Enter your email above, then tap Forgot password.';
 if(!fb)return say('Password reset needs Firebase. See BUILD_APK.md');
 try{await fb.au.sendPasswordResetEmail(fb.auth,email)}catch{}say('If that email has an account, a reset link is on its way')};
$('#googleBtn').onclick=async()=>{if(!fb)return say('Add your Firebase config to turn this on');
 try{await fb.au.signInWithPopup(fb.auth,new fb.au.GoogleAuthProvider())}catch{say('Google sign-in was cancelled')}};
if(window.Capacitor)$('#googleBtn').hidden=true;
function leave(){user=null;localStorage.removeItem('cz-user');$('#app').hidden=true;$('#auth').hidden=false;$('#aPass').value=''}
$('#signOut').onclick=()=>{if(fb&&fb.auth.currentUser)fb.au.signOut(fb.auth);leave()};
function enter(){$('#auth').hidden=true;$('#app').hidden=false;sfx('ok');say('Welcome, '+user.name.split(' ')[0]);xpUi()}
async function cloudSave(){if(!fb||!user?.uid)return;try{await fb.fs.setDoc(fb.fs.doc(fb.db,'users',user.uid),{xp},{merge:true})}catch{}}
async function cloudLoad(){if(!fb||!user?.uid)return;try{const d=await fb.fs.getDoc(fb.fs.doc(fb.db,'users',user.uid));if(d.exists())xp=Math.max(xp,d.data().xp??0)}catch{}}

/* ---------- 3D tilt + particle background ---------- */
const tiltTo=(el,x,y)=>{el.style.setProperty('--ry',x*10+'deg');el.style.setProperty('--rx',-y*10+'deg')};
document.querySelectorAll('.display-well').forEach(w=>{
 w.addEventListener('pointermove',e=>{const r=w.getBoundingClientRect();tiltTo(w,(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)});
 w.addEventListener('pointerleave',()=>tiltTo(w,0,0));
 addEventListener('deviceorientation',e=>{if(e.gamma==null)return;tiltTo(w,Math.max(-1,Math.min(1,e.gamma/40)),Math.max(-1,Math.min(1,(e.beta-45)/40)))})});
const cv=$('#fx'),cx=cv.getContext('2d');let W,H,mx=0,my=0;const P=[],B=[];
const rs=()=>{W=cv.width=innerWidth;H=cv.height=innerHeight};rs();addEventListener('resize',rs);
for(let i=0;i<46;i++)P.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,z:Math.random()*.8+.2,h:Math.random()<.7?265:28});
addEventListener('pointermove',e=>{mx=e.clientX/W-.5;my=e.clientY/H-.5});
function burst(x,y){for(let i=0;i<70;i++){const a=Math.random()*6.28,v=3+Math.random()*7;B.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,h:Math.random()*360,l:1})}}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)(function loop(){
 cx.clearRect(0,0,W,H);energy*=.96;
 for(const p of P){p.y-=p.z*(.25+energy*.35);if(p.y<-10){p.y=H+10;p.x=Math.random()*W}
  cx.fillStyle=`hsl(${p.h} 80% 70%/${.15+p.z*.3})`;cx.beginPath();cx.arc(p.x+mx*p.z*50,p.y+my*p.z*50,p.z*4*(1+energy*.08),0,6.3);cx.fill()}
 for(let i=B.length-1;i>=0;i--){const c=B[i];c.x+=c.vx;c.y+=c.vy;c.vy+=.25;c.l-=.012;if(c.l<=0){B.splice(i,1);continue}
  cx.fillStyle=`hsl(${c.h} 90% 60%/${c.l})`;cx.fillRect(c.x,c.y,7,7)}
 requestAnimationFrame(loop)})();

/* ---------- boot ---------- */
if(fb)fb.au.onAuthStateChanged(fb.auth,async u=>{if(u){user={name:u.displayName||u.email.split('@')[0],email:u.email,uid:u.uid};await cloudLoad();enter()}else if(!user)leave()});
else if(user)enter();
