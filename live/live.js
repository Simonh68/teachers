(() => {
  'use strict';
  const root=new URL('../',document.currentScript.src);
  const api='https://teachers-class-live.simonhalevi.chatgpt.site/sync/';
  const $=id=>document.getElementById(id);
  const teacher=!!$('panel');
  const grades={'7':'ז׳','8':'ח׳','9':'ט׳','10':'י׳','11':'י״א','12four':'י״ב · 4 יחידות','12speakers':'י״ב · דוברי אנגלית'};
  const isGrade=r=>Object.hasOwn(grades,r);
  // Direct lesson links carry a stable identifier, never a URL or a teacher invite in the query.
  const query=new URLSearchParams(location.search);
  const demo={room:'9',id:'grade9-football-demo',title:'Israel vs New York · 35',url:'grade9/football-demo/'};
  const cherry={room:'10',id:'the-split-cherry-tree-review',title:'The Split Cherry Tree',url:'grade10/group-a/the-split-cherry-tree/review/'};
  const safeId=id=>typeof id==='string' && /^[-a-zA-Z0-9_.]{1,140}$/.test(id);
  function requestedLesson(){
    const id=query.get('lesson'),room=query.get('class');
    if(!room&&id==='the-split-cherry-tree')return cherry;
    if(!room&&id==='football-35')return demo;
    return isGrade(room)&&safeId(id)?{room,id}:null;
  }
  const lesson=requestedLesson();
  function studentLink(room){
    const id=$('material')?.value;
    const url=new URL('live/',root);
    if(room===demo.room && id===demo.id)url.searchParams.set('lesson','football-35');
    else if(room===cherry.room && id===cherry.id)url.searchParams.set('lesson','the-split-cherry-tree');
    else{
      url.searchParams.set('class',room);
      if(safeId(id))url.searchParams.set('lesson',id);
    }
    return url.href;
  }
  const classLink=r=>new URL(isGrade(r)?'#grade'+r:'',root).href;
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
  // Keep unrelated guides, readers, worksheets and external content out of class playback.
  // Each supported family has a bridge adapter. New matching engines may opt in via live:true.
  const engines=/(?:^|\/)(?:where-is-the-wave|the-fast-player-runs|a-winter-day|a-day-at-school|have-has-there-is-are|can-we-get-out|was-he-ready|the-yellow-tag|the-missing-bag|the-shortest-day|what-happened|simple-or-continuous|the-split-cherry-tree\/review|a-summers-reading\/writing|learning-how-to-think|module-e-skills-[1-3]|module-c-writing-spiral|boost-basic-speaking|rewards-at-home-essay|rewards-at-home-one-sided)\/(?:part-b\.html)?$/;
  async function catalog(room){
    const grade=parseInt(room,10);
    const res=await fetch(new URL('data/grade'+grade+'.json',root),{cache:'no-cache',signal:AbortSignal.timeout(16000)});
    if(!res.ok)throw Error('Catalogue unavailable');
    const data=await res.json();
    if(data.grade!==grade || !Array.isArray(data.materials))throw Error('Wrong class');
    const items=data.materials.filter(item=>{
      if(!item || !safeId(item.id) || typeof item.url!=='string')return false;
      const path=new URL(item.url,root);
      return path.origin===location.origin && path.pathname.startsWith(root.pathname+'grade'+grade+'/') &&
        (grade!==12 || ((item.unit==='speakers')===(room==='12speakers'))) &&
        /^grade(?:[7-9]|1[0-2])\/[A-Za-z0-9._/-]+(?:\/|\.html)$/.test(path.pathname.slice(root.pathname.length)) &&
        (engines.test(path.pathname)||item.live===true);
    });
    // This demo remains off the public class list. An authenticated teacher can still select it.
    if(room===demo.room&&!items.some(item=>item.id===demo.id))items.push(demo);
    return items;
  }
  function viewer(room){
    show('home',false);show('viewer');show('loading');
    label('liveLabel',teacher?'כיתה '+grades[room].split(' · ')[0]:'שידור חי · '+grades[room]);
    stayAwake();
  }
  function close(){
    bridge?.destroy();bridge=null;wake?.release().catch(()=>{});wake=null;
    show('viewer',false);show('home');
  }
  document.addEventListener('visibilitychange',stayAwake);

  async function student(){
    const room=lesson?.room||query.get('class');
    if(!isGrade(room))return location.replace(root.href);
    const viewerId=crypto.randomUUID();
    let current=null, revision=0, loopId=0, sound=false, ready=false, pingTimer, loading=false;
    let failedAt=0, fetchTime=0, studying=false;
    viewer(room);
    if(lesson){
      show('bar',false);
      label('loading','פותחים את המצגת…');
      document.title=(lesson.title||'מצגת')+' · כיתה '+grades[room];
    }
    function replaceFrame(){
      const target=$('frame');
      const next=target.cloneNode(false);
      for(const attr of ['src','style','tabindex','srcdoc'])next.removeAttribute(attr);
      next.onload=null;
      target.replaceWith(next);
      return next;
    }
    async function independent(call){
      if(!lesson)return leave();
      if(!lesson.url){
        try{
          const item=(await catalog(room)).find(row=>row.id===lesson.id);
          if(call!==loopId)return;
          if(!item)return leave();
          lesson.title=item.title;
          lesson.url=item.url;
        }catch{
          if(call===loopId)return leave();
          return;
        }
      }
      if(call===loopId)study();
    }
    function study(){
      if(studying)return;
      studying=true;
      clearInterval(pingTimer);presence(true);current=null;revision=0;ready=false;loading=false;
      bridge?.destroy();bridge=null;
      show('bar',false);show('loading');label('loading','המצגת בטעינה…');
      document.title=(lesson.title||'מצגת')+' · כיתה '+grades[room];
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
      if(current&&bridge)bridge.apply(current.state,current.age+Math.max(0,performance.now()-fetchTime));
    }
    async function open(item){
      const session=item.session;
      loading=true; ready=false; busy('sound',true);show('loading');
      bridge?.destroy(); bridge=null;
      try{
        const deck=lesson?.url && lesson.id===item.deck ? lesson :
          (await catalog(room)).find(x=>x.id===item.deck);
        if(session!==current?.session)return;
        if(!deck)throw Error('Course list changed');
        label('loading','המצגת בטעינה…');
        document.title=deck.title+' · שיעור חי';
        bridge=LiveBridge($('frame'),{
          teacher:false,onSound,
          onReady(){
            ready=true;busy('sound',false);show('loading',false);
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
          if(!snapshot.live){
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
    const key='teachers.live.auth.v2';
    const read=(k,fallback='')=>{try{return sessionStorage.getItem(k)||fallback}catch{return fallback}};
    const remember=(k,v)=>{try{if(v)sessionStorage.setItem(k,v);else sessionStorage.removeItem(k)}catch{}};
    let token=read(key), room, decks=[], turn=0, streaming=false, session='', seq=0, pending, posting=false, last;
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
      show('panel');busy('start',!decks.length);busy('grade',false);busy('material',!decks.length);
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
      const deck=decks.find(d=>d.id===$('material').value);
      if(!deck||starting||streaming)return;
      starting=true;notice('מתחברים לשידור…');
      for(const id of ['grade','material','start'])busy(id,true);
      busy('logout',true);
      const id=crypto.randomUUID();
      let attempt=false;
      try{
        const previous=await request('state',room);
        if(previous.live&&!confirm('כבר מתקיים שיעור חי בכיתה הזו. להחליף אותו במצגת שבחרת?')){
          cleanup();return;
        }
        session=id;last=null;seq=1;pending=null;
        viewer(room);busy('end',true);label('count','מתחבר…');label('loading','פתיחת השידור…');
        bridge=LiveBridge($('frame'),{teacher:true,onChange:change,
          onSound:mode=>{if(mode==='blocked')message('לחצו על השמעה חוזרת כדי להפעיל את השמע') }
        });
        const loaded=await Promise.race([bridge.load(new URL(deck.url,root).href),wait(50000).then(()=>false)]);
        if(!loaded||!last)throw Error('Presentation unavailable');
        const first=last;
        attempt=true;
        await send('start',{deck:deck.id,state:first,replace:previous.session||''});
        streaming=true;starting=false;busy('end',false);show('loading',false);
        document.title=deck.title+' · בשידור חי';label('count','0 מחוברים');
        if(first!==last)change(last);
        pulseTimer=setInterval(pulse,6500);pulse();
      }catch(e){
        if(attempt)send('end',{},true).catch(()=>{});
        cleanup(e.status===409?'נפתח שידור אחר בכיתה. נסו שוב.':'לא ניתן לפתוח את השידור. בדקו את החיבור ונסו שוב.');
        if(e.status===401)logout('פג תוקף הכניסה. פתחו מחדש את הקישור הפרטי של המורה.');
      }finally{busy('logout',false)}
    }
    async function choose(){
      const rev=++turn;
      room=$('grade').value;
      remember(key+'.room',room);
      $('link').value='';busy('copy',true);
      busy('start',true);busy('material',true);
      notice('');decks=[];$('material').replaceChildren(new Option('טעינת מצגות…',''));
      try{
        const list=await catalog(room);
        if(rev!==turn)return;
        if(!list.length)throw Error('No decks');
        decks=list;
        $('material').replaceChildren(...list.map(x=>new Option(x.title,x.id)));
        if(lesson?.room===room){
          if(!list.some(x=>x.id===lesson.id))throw Error('Requested lesson unavailable');
          $('material').value=lesson.id;
        }
        updateLink();
        busy('material',false);busy('start',false);
      }catch{
        if(rev===turn){
          $('material').replaceChildren(new Option('אין כרגע מצגות זמינות',''));
          notice('לא הצלחנו לטעון מצגות לכיתה. בחרו שוב בכיתה או רעננו את הדף.');
        }
      }
    }
    function dashboard(){
      $('retry').onclick=null;show('retry',false);show('classes',false);show('panel');
      const prev=read(key+'.room');
      if(lesson)$('grade').value=lesson.room;
      else if(isGrade(prev))$('grade').value=prev;
      choose();
    }
    function updateLink(){
      $('link').value=studentLink(room);
      busy('copy',false);
      document.title=($('material').selectedOptions[0]?.textContent||'שיעור חי')+' · כניסת מורה';
    }
    async function copy(){
      const text=studentLink(room);
      try{await navigator.clipboard.writeText(text);message('קישור התלמידים הועתק')}
      catch{prompt('קישור התלמידים למצגת',text)}
    }
    async function enter(invite){
      const id=++attemptId;
      $('retry').onclick=null;show('retry',false);show('classes',false);
      if(!invite && !token)return logout();
      if(invite && !/^[A-Za-z0-9_-]{43}$/.test(invite))return logout(privateOnly);
      notice('מתחברים…');
      try{
        const result=invite ? await request('enter','',{invite}) : await send('verify');
        if(id!==attemptId)return;
        if(invite){
          if(!result.token)return logout();
          token=result.token;remember(key,token);
        }
        dashboard();
      }catch(e){
        if(id!==attemptId)return;
        if(e.status===401||e.status===403)return logout('הקישור אינו תקף. פתחו את קישור המורה העדכני.');
        notice(errorText);show('retry');$('retry').onclick=()=>enter(invite);
      }
    }
    function openPrivateLink(){
      // The reusable invite stays out of the request URL, shared links and storage.
      const invite=location.hash.slice(1);
      if(invite)history.replaceState(null,'',location.pathname+location.search);
      if(self!==top)return logout('יש לפתוח את קישור המורה בחלון נפרד.');
      if(!streaming&&!starting)enter(invite);
    }
    for(const [v,g] of Object.entries(grades))$('grade').add(new Option('כיתה '+g,v));
    $('grade').onchange=choose;
    $('material').onchange=updateLink;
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
