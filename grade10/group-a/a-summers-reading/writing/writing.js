(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  if(new URLSearchParams(location.search).has('teacherRemote')){$('lesson').hidden=true;return;}
  const slides=window.WRITING_LESSON, key='teachers.writing-better-sentences.v1';
  const board=$('board'), player=new Audio(), replay=$('play'), guide=$('teacher');
  let i=0, timer, epoch=0, shown=0, toastTimer, busy=false, ready=false, readyCheck=0;
  let primed=false, pointer, refreshTimer;
  const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
  const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const mark=t=>esc(t).replace(/\[([^\]]+)\]/g,'<mark class="learning-highlight">$1</mark>');
  function line(text,good,hidden=false){
    return '<div class="line '+(good?'good':'bad')+(hidden?' hidden-row':'')+'"'+(hidden?' aria-hidden="true"':'')+'>'+icon(good?'right':'wrong')+'<p class="sentence" lang="en" dir="ltr">'+mark(text)+'</p></div>';
  }
  function fit(){
    board.style.fontSize='';
    let size=parseFloat(getComputedStyle(board).fontSize);
    while(size>15 && (board.scrollHeight>$('stage').clientHeight-6 || board.scrollWidth>board.clientWidth+1)){
      board.style.fontSize=(size-=.5)+'px';
    }
  }
  function render(s){
    const praise=s.phase==='praise';
    board.className=praise?'praise':s.phase;
    if(praise){
      board.innerHTML='<div class="kicker">כתבתם היטב</div>'+line(s.good,true)+
        '<p class="gloss">'+esc(s.translation)+'</p><p class="feedback">'+esc(s.feedback)+'</p>';
    }else{
      const en=/^[A-Za-z]/.test(s.cue), label=s.meanings?'מה מתאים להקשר?':'תקנו את המשפט';
      let content='<div class="kicker">'+label+'</div><p class="cue" '+(en?'lang="en" dir="ltr"':'dir="rtl"')+'>'+esc(s.cue)+'</p>';
      content+='<div class="pair">'+line(s.bad,false)+line(s.good,true,s.phase==='try')+'</div>';
      if(s.meanings){
        const visible=s.phase==='translate';
        content+='<div class="translations'+(visible?'':' hidden-row')+'" aria-hidden="'+!visible+'">'+s.meanings.map((he,n)=>'<p class="translation">'+icon(n?'right':'wrong')+esc(he)+'</p>').join('')+'</div>';
      }
      board.innerHTML=content;
    }
    $('teacher-text').textContent=s.notes;
    $('counter').textContent=(i+1)+' / '+slides.length;
    $('meter').firstElementChild.style.width=(i+1)*100/slides.length+'%';
    $('signal').dataset.level=s.level;
    $('signal').setAttribute('aria-label',s.level?'דרגת קושי '+s.level+' מתוך שלוש':'משוב חיובי');
    $('prev').disabled=!i;$('next').disabled=i===slides.length-1;
    fit();
  }
  function toast(msg){clearTimeout(toastTimer);$('notice').textContent=msg;$('notice').hidden=false;toastTimer=setTimeout(()=>$('notice').hidden=true,2200);}
  function audioUI(state){
    const s=slides[i], title=!s.audio?'זמן לתיקון עצמאי':!ready?'ההקלטות בהכנה':state==='playing'?'עצירת הקראה':'השמעה';
    replay.disabled=!s.audio || !ready;
    replay.title=title;
    replay.setAttribute('aria-label',title);
    replay.dataset.status=state;
    $('audio-icon').setAttribute('href',state==='playing'?'#stop':'#start');
  }
  function stop(){
    ++epoch;clearTimeout(timer);player.onended=null;player.onerror=null;
    player.pause();audioUI('idle');
  }
  function overlay(){return document.querySelector('#teachers-qr-remote-host')?.shadowRoot?.getElementById('overlay');}
  function canPlay(){return ready && !!slides[i].audio && !document.hidden && !guide.open && overlay()?.hidden!==false;}
  function play(token){
    if(token!==epoch || !canPlay())return;
    const src=new URL('audio/'+slides[i].audio,location.href).href;
    if(player.src!==src)player.src=src;
    player.muted=false;player.playbackRate=1;player.currentTime=0;
    player.onended=()=>{if(token===epoch)audioUI('idle');};
    player.onerror=()=>{if(token===epoch)audioUI('blocked');};
    player.play().then(()=>{if(token===epoch){audioUI('playing');primed=true;}}).catch(()=>{if(token===epoch)audioUI('blocked');});
  }
  function schedule(){
    clearTimeout(timer);
    if(!canPlay())return;
    const token=epoch;
    timer=setTimeout(()=>play(token),Math.max(0,4000-(performance.now()-shown)));
  }
  // The deck goes live before the media. Only a verified release enables the player.
  async function checkRelease(){
    if(ready||busy||document.hidden)return;
    busy=true;
    try{
      const r=await fetch('audio/status.json',{cache:'no-store'});
      if(!r.ok)return;
      const status=await r.json();
      if(!status.ready || !slides.every(s=>!s.audio||status.files?.includes(s.audio)))return;
      ready=true;clearTimeout(refreshTimer);audioUI('idle');
      if(performance.now()-shown<4000)schedule();
    }catch{}finally{
      busy=false;
      if(!ready && ++readyCheck<=30){clearTimeout(refreshTimer);refreshTimer=setTimeout(checkRelease,30000);}
    }
  }
  function unlock(){
    if(primed||!ready||!canPlay())return;
    const token=epoch;
    player.muted=true;player.src='audio/'+slides[i].audio;
    player.play().then(()=>{
      if(token!==epoch || !player.muted)return;
      player.pause();player.currentTime=0;player.muted=false;primed=true;
    }).catch(()=>{if(token===epoch)player.muted=false;});
  }
  function go(n,user=false){
    if(n<0||n>=slides.length||!Number.isInteger(n))return;
    stop();i=n;$('notice').hidden=true;
    render(slides[i]);audioUI('idle');
    try{localStorage.setItem(key,String(i));}catch{}
    const hash='#slide-'+(i+1);
    if(location.hash!==hash)history.replaceState(null,'',hash);
    shown=performance.now();if(user)unlock();schedule();
  }
  function move(delta){if(!guide.open && overlay()?.hidden!==false)go(i+delta,true);}
  $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
  replay.onclick=()=>{const wasPlaying=!player.paused;stop();if(!wasPlaying)play(epoch);};
  $('guide').onclick=()=>{stop();guide.showModal();};
  $('dismiss').onclick=()=>guide.close();
  guide.addEventListener('click',ev=>{if(ev.target===guide)guide.close();});
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);toast('הקישור לשקף הועתק');}catch{prompt('קישור לשקף',location.href);}};
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||guide.open||overlay()?.hidden===false)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!e.repeat)move(e.key==='ArrowDown'?1:-1);}
  });
  $('stage').addEventListener('touchstart',e=>{pointer=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
  $('stage').addEventListener('touchcancel',()=>pointer=null);
  $('stage').addEventListener('touchend',e=>{
    if(!pointer)return;
    const dx=e.changedTouches[0].clientX-pointer[0],dy=e.changedTouches[0].clientY-pointer[1];
    pointer=null;if(Math.abs(dy)>42 && Math.abs(dy)>Math.abs(dx)*1.3)move(dy<0?1:-1);
  },{passive:true});
  const fromHash=()=>Number(location.hash.match(/^#slide-(\d+)$/)?.[1]||0)-1;
  window.addEventListener('hashchange',()=>go(fromHash()));
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stop();else{shown=performance.now();checkRelease();schedule();}
  });
  window.addEventListener('resize',fit);document.fonts?.ready.then(fit);
  document.addEventListener('DOMContentLoaded',()=>{
    const q=overlay();
    if(q)new MutationObserver(()=>{stop();if(q.hidden){shown=performance.now();schedule();}}).observe(q,{attributes:true,attributeFilter:['hidden']});
  });
  let start=fromHash();
  if(start<0)try{start=Number(localStorage.getItem(key));}catch{}
  go(Number.isInteger(start)&&start>=0&&start<slides.length?start:0);checkRelease();
})();
