'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const secret=location.hash.slice(1);
 const host='https://teachers-class-live.simonhalevi.chatgpt.site/print/v1/';
 const enc=new TextEncoder(), dec=new TextDecoder();
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const longKey=/^[a-zA-Z0-9_-]{43}$/;
 const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
 const rand=n=>crypto.getRandomValues(new Uint8Array(n));
 const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)));
 const tag=async s=>b64(await digest(s));
 const aes=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
 async function unwrap(key,box,aad){
   const data=bytes(box);
   return crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:enc.encode(aad)},await aes(key),data.slice(12));
 }
 async function seal(key,text,aad){
   const iv=rand(12);
   const body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(aad)},await aes(key),enc.encode(text));
   return b64([...iv,...new Uint8Array(body)]);
 }
 async function request(action,object,ms=10500){
   const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),ms);
   try {
     const resp=await fetch(host+action,{method:'POST',credentials:'omit',cache:'no-store',
      referrerPolicy:'no-referrer',redirect:'error',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(object)});
     if(!resp.ok)throw Object.assign(Error('request'),{status:resp.status});
     return await resp.json();
   } finally {clearTimeout(timeout)}
 }
 function closeRoom(pair){
   if(pair)fetch(host+'close',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pair),
    cache:'no-store',credentials:'omit',keepalive:true,referrerPolicy:'no-referrer'}).catch(()=>{});
 }
 async function readPacket(token){
   if(!longKey.test(token))throw Object.assign(Error('invalid'),{status:404});
   const file=await tag('file:'+token);
   const {box}=await request('packet',{file},24000);
   const payload=await unwrap(bytes(token),box,'print-v1');
   const stream=new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'));
   const data=await new Response(stream).json();
   if(!data.pages?.length||data.pages.length>40||!data.pages.every(s=>s.startsWith('<svg ')))throw Error('invalid');
   return data;
 }
 function view(id){
   for(const key of ['mobile','station','notice'])$(key).hidden=key!==id;
 }
 function show(title,detail='',buttons=[],style='busy'){
   $('sign').className=style;
   $('sign').textContent=style==='busy'?'':style==='alert'?'!':'✓';
   $('heading').textContent=title;
   $('message').textContent=detail;
   $('controls').replaceChildren();
   for(const [i,[label,callback]] of buttons.entries()){
     const b=document.createElement('button');
     b.textContent=label;b.onclick=callback;if(i)b.className='plain';
     $('controls').append(b);
   }
   view('notice');
 }
 const loadAgain=()=>location.reload();
 let epoch=0,room=null,ticker,eraseTimer,files=[],paperActive=false,renewals=0;
 function clearPC(){
   epoch++;
   clearInterval(ticker);clearTimeout(eraseTimer);paperActive=false;
   if(room)closeRoom(room);
   room=null;
   $('qr').width=328;$('letters').textContent='';$('alternative').open=false;
   $('paper').replaceChildren();
   files.forEach(u=>URL.revokeObjectURL(u));files=[];
   $('message').textContent='';
 }
 function done(){
   clearPC();
   show('המסמך הוסר מהעמדה','להדפסת עותקים נוספים אפשר לסרוק קוד חדש מאותו קישור בטלפון.',[['הצגת קוד חדש',()=>startPC()]],'ok');
 }
 function printNow(){
   if(!paperActive)return;
   try{window.print()}catch{}
 }
 window.addEventListener('afterprint',()=>{if(paperActive)done()});
 async function receive(secretCode,credentials,envelope,cycle){
   const current=()=>cycle===epoch;
   let ready=false;
   try {
     const token=dec.decode(await unwrap(await digest('wrap:'+secretCode),envelope,credentials.id));
     const packet=await readPacket(token);
     if(!current())return;
     const imgs=packet.pages.map(source=>{
       const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));
       files.push(url);
       const img=new Image();img.alt='';img.src=url;return img;
     });
     await Promise.all(imgs.map(img=>img.decode()));
     if(!current())return;
     $('paper').replaceChildren(...imgs);
     try{await request('ready',credentials,6500)}catch{await request('ready',credentials,6500)}
     if(!current())return;
     ready=true;room=null;paperActive=true;
     show('המסמך מוכן להדפסה',packet.title+' · '+packet.detail,[['פתיחת חלון ההדפסה',printNow],['סיום וניקוי',done]],'ok');
     eraseTimer=setTimeout(done,120000);
     setTimeout(()=>{if(current())printNow()},90);
   } catch {
     if(!current())return;
     if(!ready)await request('failed',credentials,3500).catch(()=>{});
     if(!current())return;
     clearPC();
     show('לא ניתן לפתוח את המסמך','פתחו קוד חדש וסרקו שוב. מומלץ להשתמש בגרסה עדכנית של Chrome או Edge.',[['קוד חדש',()=>startPC()]],'alert');
   }
 }
 function draw(code){
   const matrix=qrcode(0,'M');matrix.addData('ENP1:'+code);matrix.make();
   const n=matrix.getModuleCount(),c=$('qr'),p=16;
   c.width=c.height=(n+8)*p;
   const ctx=c.getContext('2d');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#030916';
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(matrix.isDark(y,x))ctx.fillRect((x+4)*p,(y+4)*p,p,p);
   $('letters').textContent=code.match(/.{5}/g).join(' ');
 }
 async function startPC(auto=false){
   clearPC();
   if(!auto)renewals=0;
   const cycle=epoch;
   if(++renewals>6){
     show('העמדה בהמתנה','אפשר לחדש את הקוד כשתרצו להדפיס.',[['הצגת קוד',()=>startPC()]],'ok');return;
   }
   show('מכין קוד לסריקה');
   try{
     const code=Array.from(rand(20),n=>alphabet[n%32]).join('');
     const pair={id:await tag('room:'+code),reader:b64(rand(32))};
     const data=await request('open',pair);
     if(cycle!==epoch){closeRoom(pair);return}
     room=pair;
     let end=performance.now()+data.ttl,failures=0;
     function tick(){
       const t=Math.max(0,Math.ceil((end-performance.now())/1000));
       $('timer').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
     }
     draw(code);tick();ticker=setInterval(tick,500);
     $('wait').textContent='ממתין לסריקה';
     view('station');
     while(cycle===epoch){
       await wait(document.hidden?3500:1350);
       if(cycle!==epoch)return;
       try {
         const res=await request('poll',pair,7000);
         if(cycle!==epoch)return;
         failures=0;
         if(res.state===1){
           clearInterval(ticker);$('qr').width=328;$('letters').textContent='';
           show('מכין את המסמך להדפסה','חלון ההדפסה ייפתח במחשב.');
           return receive(code,pair,res.envelope,cycle);
         }
         if(res.state!==0)return startPC(true);
         end=performance.now()+res.ttl;
         $('wait').textContent='ממתין לסריקה';
       } catch(e) {
         if(cycle!==epoch)return;
         if(e.status===410)return startPC(true);
         if(++failures>=3)throw e;
         $('wait').textContent='מחדש חיבור…';
       }
     }
   }catch{
     if(cycle!==epoch)return;
     clearPC();
     show('החיבור לעמדה לא הצליח','בדקו את החיבור לאינטרנט ונסו שוב.',[['ניסיון נוסף',()=>startPC()]],'alert');
   }
 }
 $('renew').onclick=()=>startPC();
 // The phone chooses the document via its link. Only the QR identifies the desk.
 let camera,scanID=0,sending=false;
 const video=$('camera'),snap=document.createElement('canvas');
 const ctx=snap.getContext('2d',{willReadFrequently:true});
 function stopScan(){
   scanID++;
   if(camera)camera.getTracks().forEach(t=>t.stop());
   camera=null;video.srcObject=null;$('cameraArea').hidden=true;
 }
 function failCamera(text){
   stopScan();$('hint').textContent=text;$('retryCam').hidden=false;
 }
 async function startScan(){
   if(sending)return;
   stopScan();const run=scanID;
   $('manual').open=false;$('retryCam').hidden=true;
   $('hint').textContent='אפשרו גישה למצלמה וסרקו את הקוד במחשב.';
   try{
     const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
     if(run!==scanID){stream.getTracks().forEach(t=>t.stop());return}
     camera=stream;video.srcObject=camera;video.muted=true;
     $('cameraArea').hidden=false;
     await video.play();if(run!==scanID)return;
     $('hint').textContent='כוונו את המצלמה לקוד שעל מסך המחשב.';
     let retry=0;
     const loop=()=>{
       if(run!==scanID)return;
       if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
         const w=video.videoWidth,h=video.videoHeight,size=Math.min(w,h);
         const side=Math.min(size,690);
         snap.width=snap.height=side;
         ctx.drawImage(video,(w-size)/2,(h-size)/2,size,size,0,0,side,side);
         const result=jsQR(ctx.getImageData(0,0,side,side).data,side,side,{inversionAttempts:'dontInvert'});
         if(result){
           const m=/^ENP1:([A-HJ-NP-Z2-9]{20})$/.exec(result.data);
           if(m){sendToPC(m[1]);return}
           $('hint').textContent='זהו קוד אחר. סרקו את הקוד שמופיע בעמדת ההדפסה.';
         } else if(++retry===80)$('hint').textContent='מקמו את כל הקוד בתוך המסגרת, כולל השוליים הלבנים.';
       }
       setTimeout(loop,145);
     };
     loop();
   }catch{
     if(run===scanID)failCamera('פתחו את הקישור ב־Chrome או ב־Safari ואפשרו שימוש במצלמה. אפשר גם להזין את הקוד ידנית.');
   }
 }
 function phoneError(title,detail){
   show(title,detail,[['סריקה נוספת',reopen]],'alert');
 }
 function reopen(){
   sending=false;$('code').value='';view('mobile');startScan();
 }
 async function sendToPC(code){
   if(sending)return;
   sending=true;stopScan();
   show('שולח לעמדה','השאירו את המסך פתוח עד שהמסמך יהיה מוכן.');
   let sent=false;
   try{
     const id=await tag('room:'+code);
     const envelope=await seal(await digest('wrap:'+code),secret,id);
     const job={id,file:await tag('file:'+secret),envelope};
     await request('send',job);
     sent=true;
     const end=performance.now()+55000;
     while(performance.now()<end){
       await wait(1150);
       let s;
       try{s=await request('status',{id},6000)}catch(e){if(e.status===410)break;continue}
       if(s.state===2){
         show('המסמך מוכן במחשב','בחרו את מספר העותקים ואשרו הדפסה במחשב. אפשר לסגור את העמוד בטלפון.',[['סריקה נוספת',reopen]],'ok');return;
       }
       if(s.state===3)break;
     }
   }catch(e){
     if(e.status===410){phoneError('הקוד כבר אינו פעיל','צרו קוד חדש במחשב וסרקו אותו.');return}
   }
   phoneError(sent?'לא התקבל אישור מהעמדה':'החיבור לעמדה לא הושלם','בדקו אם חלון ההדפסה נפתח במחשב לפני שתסרקו קוד חדש.');
 }
 $('retryCam').onclick=startScan;
 $('manual').ontoggle=()=>{if($('manual').open){stopScan();$('retryCam').hidden=false;$('hint').textContent='אפשר להזין את הקוד שמופיע בעמדה.'}};
 $('codeForm').onsubmit=e=>{
   e.preventDefault();
   const val=$('code').value.toUpperCase().replace(/[\s-]/g,'');
   if(val.length!==20||![...val].every(c=>alphabet.includes(c))){
     $('hint').textContent='בדקו שהעתקתם את כל 20 התווים המופיעים במחשב.';return;
   }
   sendToPC(val);
 };
 async function phone(){
   $('privacy').textContent='הקישור הזה אישי. כל מי שמחזיק בו יכול להדפיס את המסמך.';
   show('מכין את המסמך לסריקה');
   try{
     const {title,detail}=await readPacket(secret);
     $('docname').textContent=title;$('docdetails').textContent=detail;
     view('mobile');startScan();
   }catch(e){
     if(e.status===404)show('קישור ההדפסה לא תקין','פתחו את הקישור המלא שקיבלתם עם המסמך.',[],'alert');
     else show('לא ניתן להכין את המסמך','בדקו את החיבור לאינטרנט ופתחו את הקישור בדפדפן מעודכן.',[['ניסיון נוסף',loadAgain]],'alert');
   }
 }
 window.addEventListener('pagehide',()=>{stopScan();clearPC();$('code').value='';view('notice')});
 window.addEventListener('pageshow',e=>{if(e.persisted)loadAgain()});
 window.addEventListener('hashchange',loadAgain);
 document.addEventListener('visibilitychange',()=>{
   if(!secret||$('mobile').hidden||sending)return;
   if(document.hidden&&camera)failCamera('המצלמה נעצרה. לחצו לפתיחה מחדש.');
   else if(!document.hidden&&!camera&&!$('manual').open&&!$('retryCam').hidden)startScan();
 });
 if(window.top!==window.self){
   show('יש לפתוח בדפדפן','פתחו את הקישור בחלון נפרד ב־Chrome או ב־Safari.',[],'alert');
 }else if(!window.isSecureContext||!window.crypto?.subtle||!window.DecompressionStream){
   show('נדרש דפדפן מעודכן','פתחו את הכתובת בחיבור HTTPS ב־Chrome או ב־Edge מעודכן.',[],'alert');
 }else if(secret)phone();
 else startPC();
})();