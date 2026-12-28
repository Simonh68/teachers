(() => {
  'use strict';
  const root=new URL('../../../../',document.currentScript.src);
  const api='https://teachers-class-live.simonhalevi.chatgpt.site/sync/';
  const $=id=>document.getElementById(id);
  const teacher=!!$('panel');
  // Only the public room ID is common to both links. This endpoint has
  // no access to the shared classroom's presenter or lesson selector.
  const pair=new URLSearchParams(location.search).get('pair');
  if(!/^[a-f0-9]{32}$/.test(pair||'')){
    location.replace(new URL('grade12/#c-think-20',root).href);return;
  }
  const room='pair12-'+pair;
  const roomName='חדר '+pair.slice(-6).toUpperCase();
  const grades={[room]:'י״ב'};
  const lesson={room,id:'c-think-20',url:'grade12/four-units/c-think-20/',title:'Learning How to Think | י״ב | 4 יחידות'};
  const studentLink=()=>new URL('grade12/four-units/c-think-20/live/?pair='+pair,root).href;
  const classLink=()=>new URL('grade12/#c-think-20',root).href;
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  const busy=(id,v)=>$(id).disabled=v;
  const show=(id,v=true)=>$(id).hidden=!v;
  const label=(id,s)=>$(id).textContent=s;
  const errorText='אין כרגע קשר לשירות השידור. בדקו את החיבור ונסו שוב.';
  let toastTimer, bridge, wake;
  function message(s,duration=3200){
    clearTimeout(toastTimer); label('toast',s); show('toast');
    toastTimer=setTimeout(()=>show('toast',false),duration);
  }
  async function stayAwake(){
    if(document.hidden || $('viewer').hidden || !navigator.wakeLock || (wake&&!wake.released))return;
    try{wake=await navigator.wakeLock.request('screen')}catch{}
  }
  async function request(op,room,body,query={},keepalive=false){
    const url=new URL(op,api);
    if(room)url.searchParams.set('room',room);
    for(const [k,v] of Object.entries(query))url.searchParams.set(k,v);
    const res=await fetch(url,{
      credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',keepalive,
      signal:AbortSignal.timeout(op==='state'?16000:13000),
      ...(body?{method:'POST',body:JSON.stringify(body)}:{})
    });
    if(!res.ok)throw Object.assign(new Error('Request rejected'),{status:res.status});
    return res.json();
  }
  function viewer(room){
    show('home',false);show('viewer');show('loading');
    label('liveLabel',(teacher?'י״ב':'שידור חי')+' · '+roomName);
    stayAwake();
  }
  function close(){
    bridge?.destroy();bridge=null;wake?.release().catch(()=>{});wake=null;
    show('viewer',false);show('home');
  }
  document.addEventListener('visibilitychange',stayAwake);

  async function student(){

    const viewerId=crypto.randomUUID();
    let current=null, revision=0, loopId=0, sound=false, ready=false, pingTimer, loading=false;
    let failedAt=0, fetchTime=0, studying=false;
    viewer(room);
    if(lesson){
      show('bar',false);
      label('loading','פותחים את המצגת…');
      document.title=lesson.title+' · '+roomName;
    }
    function replaceFrame(){
      const target=$('frame');
      const next=target.cloneNode(false);
      for(const attr of ['src','style','tabindex','srcdoc'])next.removeAttribute(attr);
      next.onload=null;
      target.replaceWith(next);
      return next;
    }
    function independent(call){
      if(call===loopId)study();
    }
    function study(){
      if(studying)return;
      studying=true;
      clearInterval(pingTimer);presence(true);current=null;revision=0;ready=false;loading=false;
      bridge?.destroy();bridge=null;
      show('bar',false);show('loading');label('loading','המצגת בטעינה…');
      document.title=lesson.title+' · '+roomName;
      const frame=replaceFrame();
      frame.onload=()=>{
        if(!studying||frame!==$('frame'))return;
        const doc=frame.contentDocument;
        for(const a of doc?.querySelectorAll('a[href]:not([target])')||[])a.target='_top';
        show('loading',false);
      };
      frame.src=new URL(lesson.url,root).href;
    }
    function liveView(){
      if(studying){
        studying=false;replaceFrame();
      }
      show('bar');show('loading');label('loading','מצטרפים לשידור החי…');
    }
    show('sound');busy('sound',true);
    function onSound(mode){
      sound=mode==='on';
      label('sound',sound?'השתקה':'הפעלת שמע');
      $('sound').setAttribute('aria-pressed',String(sound));
      if(mode==='blocked')message('לחצו על הפעלת שמע כדי לשמוע את ההקראה');
    }
    $('sound').onclick=()=>bridge?.sound(!sound);
    function presence(gone=false){
      if(!current || (!gone&&(!ready||document.hidden)))return;
      request('presence',room,{viewer:viewerId,session:current.session,gone},{},gone).catch(()=>{});
    }
    function leave(){
      ++loopId; clearInterval(pingTimer); presence(true); current=null;
      bridge?.destroy();location.replace(classLink(room));
    }
    function apply(){
      if(current&&bridge){
        bridge.apply(current.state,current.age+Math.max(0,performance.now()-fetchTime));
        if(ready)syncLanguage();
      }
    }
    function syncLanguage(){
      const lang=current?.state?.value;
      const b=$('frame').contentDocument?.getElementById('language');
      if(b && ['he','en'].includes(lang) && (b.getAttribute('aria-pressed')==='true')!==(lang==='he'))b.click();
    }
    async function open(item){
      const session=item.session;
      loading=true; ready=false; busy('sound',true);show('loading');
      bridge?.destroy(); bridge=null;
      try{
        const deck=lesson.id===item.deck?lesson:null;
        if(session!==current?.session)return;
        if(!deck)throw Error('Course list changed');
        label('loading','המצגת בטעינה…');
        document.title=deck.title+' · שיעור חי';
        bridge=LiveBridge($('frame'),{
          teacher:false,onSound,
          onReady(){
            ready=true;syncLanguage();busy('sound',false);show('loading',false);
            if(sound)bridge.sound(true);
            presence();clearInterval(pingTimer);pingTimer=setInterval(()=>presence(),9000);
          }
        });
        const task=bridge.load(new URL(deck.url,root).href); apply();
        if(!await task)throw Error('Load failed');
      }catch{
        if(session===current?.session){
          label('loading','החיבור למצגת נקטע. מנסים שוב…');
          setTimeout(()=>{if(current?.session===session&&!ready&&!loading)open(current)},3600);
        }
      }finally{if(session===current?.session)loading=false}
    }
    async function watch(){
      const call=++loopId;
      while(call===loopId && !document.hidden){
        try{
          const start=performance.now();
          const snapshot=await request('state',room,null,current?{session:current.session,after:revision}:{});
          if(call!==loopId)return;
          if(!snapshot.live||snapshot.deck!==lesson.id){
            if(!lesson)return leave();
            failedAt=0;await independent(call);await wait(3500);continue;
          }
          if(failedAt){message('החיבור חודש');failedAt=0}
          const fresh=current?.session!==snapshot.session;
          if(fresh||snapshot.seq>revision){
            fetchTime=performance.now(); current=snapshot;revision=snapshot.seq;
            if(fresh){liveView();open(snapshot)}else apply();
          }else if(performance.now()-start<500)await wait(350);
        }catch{
          if(call!==loopId)return;
          if(lesson&&!current){await independent(call);await wait(5000);continue}
          if(!failedAt){failedAt=Date.now();message('מנסים להתחבר לשידור…')}
          if(!current||Date.now()-failedAt>45000){
            if(!lesson)return leave();
            await independent(call);await wait(5000);continue;
          }
          await wait(1500);
        }
      }
    }
    function reconnect(){if(!document.hidden){presence();watch()}else{++loopId;presence(true)}}
    document.addEventListener('visibilitychange',reconnect);
    addEventListener('online',reconnect);
    addEventListener('pageshow',e=>{if(e.persisted)reconnect()});
    addEventListener('pagehide',()=>{++loopId;presence(true)});
    watch();
  }

  function presenter(){
    const key='teachers.c20.pair.'+pair;
    const read=(k,fallback='')=>{try{return sessionStorage.getItem(k)||fallback}catch{return fallback}};
    const remember=(k,v)=>{try{if(v)sessionStorage.setItem(k,v);else sessionStorage.removeItem(k)}catch{}};
    let token=read(key), streaming=false, session='', seq=0, pending, posting=false, last;
    let pulseTimer,retryTimer,starting=false,stopRequested=false,stalled=false;
    const send=(name,payload={},keepalive=false)=>request(name,room,{token,session,...payload},{},keepalive);
    const notice=s=>label('notice',s);
    const controls=['end','count','pause','replay','share'];
    for(const id of controls)show(id);
    const privateOnly='לניהול השיעור יש לפתוח את הקישור הפרטי של המורה.';
    let attemptId=0;
    function logout(text=privateOnly){
      ++attemptId;token='';remember(key,'');show('panel',false);
      $('retry').onclick=null;show('retry',false);show('classes');notice(text);
    }
    function cleanup(text=''){
      clearInterval(pulseTimer);clearTimeout(retryTimer);
      streaming=false;stopRequested=false;session='';pending=null;posting=false;last=null;
      starting=false;stalled=false;close();busy('end',false);
      show('panel');busy('start',false);
      notice(text);document.title='שיעור חי · כניסת מורה';
    }
    function issue(e){
      if(e.status===401){cleanup();logout('פג תוקף הכניסה. פתחו מחדש את הקישור הפרטי של המורה.');return true}
      if(e.status===409){cleanup('השידור הסתיים או הוחלף ממכשיר אחר.');return true}
      if(!stalled){message('הקשר לשידור נקטע. מנסים להתחבר שוב…',5000);stalled=true}
      return false;
    }
    function recovered(){if(stalled){message('החיבור חודש');stalled=false}}
    async function pulse(){
      if(!streaming||stopRequested)return;
      const id=session;
      try{
        const data=await send('pulse');
        if(id===session){label('count',data.count===1?'מחובר אחד':data.count+' מחוברים');recovered()}
      }catch(e){if(id===session)issue(e)}
    }
    async function flush(){
      if(!streaming || posting || !pending || stopRequested)return;
      const data=pending, id=session;
      posting=true;pending=null;
      let delay=0;
      try{await send('step',data);if(id===session)recovered()}
      catch(e){
        if(id!==session || issue(e))return;
        pending??=data;delay=800;
      }finally{
        if(id===session){
          posting=false;
          if(pending)retryTimer=setTimeout(flush,delay);
        }
      }
    }
    function change(state){
      const button=$('frame').contentDocument?.getElementById('language');
      state={...state,value:button?.getAttribute('aria-pressed')==='true'?'he':'en'};
      last=state;
      if(!streaming)return;
      pending={seq:++seq,state};flush();
    }
    async function end(){
      if(!streaming||stopRequested)return;
      stopRequested=true;busy('end',true);
      try{await send('end',{},true);cleanup('השידור הסתיים. אפשר להמשיך לתרגל באופן עצמאי.')}
      catch(e){
        if(issue(e))return;
        // Stop extending the room on a lost connection; it expires automatically.
        clearInterval(pulseTimer);streaming=false;
        cleanup('אישור הסיום לא התקבל. השידור ייסגר אוטומטית תוך פחות משתי דקות.');
      }
    }
    async function begin(){
      const deck=lesson;
      if(!deck||starting||streaming)return;
      starting=true;notice('מתחברים לשידור…');
      for(const id of ['grade','material','start'])busy(id,true);
      busy('logout',true);
      const id=crypto.randomUUID();
      let attempt=false;
      try{
        const previous=await request('state',room);
        if(previous.live&&!confirm('כבר מתקיים שידור בחדר הזה. להחליף אותו בשידור מהמכשיר הנוכחי?')){
          cleanup();return;
        }
        session=id;last=null;seq=1;pending=null;
        viewer(room);busy('end',true);label('count','מתחבר…');label('loading','פתיחת השידור…');
        bridge=LiveBridge($('frame'),{teacher:true,onChange:change,
          onSound:mode=>{if(mode==='blocked')message('לחצו על השמעה חוזרת כדי להפעיל את השמע') }
        });
        const loaded=await Promise.race([bridge.load(new URL(deck.url,root).href),wait(50000).then(()=>false)]);
        if(!loaded||!last)throw Error('Presentation unavailable');
        $('frame').contentDocument.getElementById('language')?.addEventListener('click',()=>{
          if(streaming && last) change({...last,action:'page'});
        });
        const first=last;
        attempt=true;
        await send('start',{deck:deck.id,state:first,replace:previous.session||''});
        streaming=true;starting=false;busy('end',false);show('loading',false);
        document.title=deck.title+' · בשידור חי';label('count','0 מחוברים');
        if(first!==last)change(last);
        pulseTimer=setInterval(pulse,6500);pulse();
      }catch(e){
        if(attempt)send('end',{},true).catch(()=>{});
        cleanup(e.status===409?'נפתח שידור אחר בחדר הזה. נסו שוב.':'לא ניתן לפתוח את השידור. בדקו את החיבור ונסו שוב.');
        if(e.status===401)logout('פג תוקף הכניסה. פתחו מחדש את הקישור הפרטי של המורה.');
      }finally{busy('logout',false)}
    }
    function dashboard(){
      $('retry').onclick=null;show('retry',false);show('classes',false);
      $('grade').replaceChildren(new Option('כיתה י״ב · 4 יחידות',room));
      $('material').replaceChildren(new Option(lesson.title,lesson.id));
      busy('material',true);busy('grade',true);
      $('link').value=studentLink();
      label('roomName',roomName);
      document.title='לוח המורה · '+roomName;
      notice('שתפו רק את הקישור לתלמידים של החדר הזה.');
      busy('start',false);show('panel');
    }
    async function copy(){
      const text=studentLink();
      try{await navigator.clipboard.writeText(text);message('קישור התלמידים הועתק')}
      catch{prompt('קישור התלמידים למצגת',text)}
    }
    async function enter(invite){
      const id=++attemptId;
      $('retry').onclick=null;show('retry',false);show('classes',false);
      const access=invite||token;
      if(!/^[a-f0-9]{64}$/.test(access))return logout(privateOnly);
      notice('מתחברים…');
      try{
        await request('verify',room,{token:access});
        if(id!==attemptId)return;
        token=access;remember(key,token);
        dashboard();
      }catch(e){
        if(id!==attemptId)return;
        if(e.status===401||e.status===403)return logout('הקישור אינו תקף. פתחו את קישור המורה העדכני.');
        notice(errorText);show('retry');$('retry').onclick=()=>enter(invite);
      }
    }
    function openPrivateLink(){
      // Remove the teacher fragment immediately. Only this tab can resume its presenter session.
      const invite=location.hash.slice(1);
      if(invite)history.replaceState(null,'',location.pathname+location.search);
      if(self!==top)return logout('יש לפתוח את קישור המורה בחלון נפרד.');
      if(!streaming&&!starting)enter(invite);
    }
    $('logout').onclick=()=>logout('יצאת מלוח המורה. לכניסה חוזרת יש לפתוח את הקישור הפרטי.');
    $('copy').onclick=$('share').onclick=copy;
    $('start').onclick=begin;
    $('end').onclick=end;
    $('replay').onclick=()=>{if(streaming)bridge?.replay()};
    $('pause').onclick=()=>{if(streaming)bridge?.pause()};
    addEventListener('keydown',e=>{
      if(streaming&&['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();bridge.step(e.key==='ArrowDown'?1:-1);
      }
    });
    addEventListener('online',()=>{pulse();flush()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)pulse()});
    addEventListener('pagehide',()=>{if(streaming){send('end',{},true).catch(()=>{});cleanup()}});
    addEventListener('hashchange',openPrivateLink);
    openPrivateLink();
  }
  if(teacher)presenter();else student();
})();

