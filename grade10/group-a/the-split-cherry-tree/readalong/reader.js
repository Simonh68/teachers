(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = window.CHERRY, query = new URLSearchParams(location.search);
  const prefix = 'split-cherry-v1-';
  function get(key) { try { return localStorage.getItem(prefix+key); } catch { return null; } }
  function put(key,value) { try { localStorage.setItem(prefix+key,value); } catch {} }
  const part = Math.min(3,Math.max(1,parseInt(query.get('part') || get('part'),10)||1));
  const chapter = data.parts[part-1], segs = chapter.segments;
  const key = 'place-'+part, local = $('voice'), backup = window.CHERRY_AUDIO?.[part-1];
  const first = chapter.from, last = chapter.to;
  const fmt = ms => Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
  const resume = Number(get(key));
  const requested = segs[Number(query.get('line'))-1];
  let position = requested ? requested.ms[0] : resume>first && resume<last-450 ? resume : first;
  let index=-1, wi=-1, phrase=-1, frame=0, pic=0, lastSave=0;
  let running=false, waiting=false, dragging=false, wasPlaying=false, finished=false;
  let player=null, ready=false, waitTimer=0, noticeTimer=0, pending=null;
  let offline=!!backup && (query.get('audio')==='local' || (!query.has('audio') && get('audio')==='local'));
  let promptAt=null, seen=new Set(), startAt=position, sourceStarted=false;
  const rate=()=>Number($('speed').value);
  const checks=chapter.questions.map(q=>({...q,ms:segs[q.after+1]?.ms[0]??last}));
  const baseTimes=segs.flatMap(s=>s.ms).concat(last);
  // Every recording uses its own word clock. Store and share positions in the original timeline.
  const timings=backup?.ms;
  const floorIndex=(arr,x)=>{
    let lo=0,hi=arr.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(arr[mid]<=x)lo=mid+1;else hi=mid;}
    return Math.max(0,lo-1);
  };
  function interpolate(ms,from,to) {
    if(ms<=from[0])return to[0];
    if(ms>=from.at(-1))return to.at(-1);
    const n=floorIndex(from,ms);
    return to[n]+(ms-from[n])*(to[n+1]-to[n])/(from[n+1]-from[n]);
  }
  const clock=ms=>offline?(ms===first?0:interpolate(ms,baseTimes,timings)):ms;
  const logical=ms=>offline?(ms<timings[0]?first:interpolate(ms,timings,baseTimes)):ms;
  const starts=segs.map(s=>s.ms[0]);
  const firstMs=i=>i===0?first:starts[i];
  const limit=t=>Math.min(last-1,Math.max(first,t));
  function remember(){
    put('part',part);
    put(key,Math.round(finished?first:position));
    lastSave=performance.now();
  }
  function message(t='',delay=0){
    clearTimeout(noticeTimer);$('status').textContent=t;
    if(delay)noticeTimer=setTimeout(()=>message(),delay);
  }
  function setPlaying(playing,busy=false){
    running=playing;waiting=busy;
    const pause=running||waiting;
    $('playIcon').setAttribute('d',pause?'M5 4H10V20H5ZM14 4H19V20H14Z':'M6 3L21 12L6 21Z');
    $('play').title=pause?'השהיה':'הפעלה';
    $('play').setAttribute('aria-label',$('play').title);
    cancelAnimationFrame(frame);
    if(running){clearTimeout(waitTimer);frame=requestAnimationFrame(tick);}
  }
  function showWords(s){
    const en=$('en'),he=$('he');
    en.replaceChildren();he.replaceChildren();
    const groups=s.en.split('|'), heb=s.he.split('|');
    let n=0;
    for(let k=0;k<groups.length;k++){
      const h=document.createElement('span');
      h.className='hw';h.dataset.word=n;h.textContent=heb[k];
      if(k)he.append(' ');he.append(h);
      for(const token of groups[k].split(' ')){
        const w=document.createElement('span');
        w.textContent=token;w.dataset.group=k;w.dataset.word=n;w.className='w';
        if(n++)en.append(' ');en.append(w);
      }
    }
    $('reading').classList.toggle('long',s.en.length>102||s.he.length>104||n>20);
    $('counter').textContent=(index+1)+' / '+segs.length;
    $('next').textContent=index===segs.length-1?(part===3?'סיום':'לחלק הבא'):'מקטע הבא';
    $('previous').disabled=index===0&&part===1;
    if(s.pic!==pic){
      pic=s.pic;$('photo').src='images/'+pic+'.webp';$('photo').alt=data.scenes[pic-1];
    }
    $('original').href='https://www.youtube.com/watch?v='+data.video+'&t='+Math.floor(firstMs(index)/1000)+'s';
  }
  function paint(ms) {
    const t=limit(ms),i=floorIndex(starts,t),s=segs[i];
    if(i!==index){index=i;wi=phrase=-1;showWords(s);}
    const w=t<s.ms[0]?-1:floorIndex(s.ms,t);
    if(w!==wi){
      const words=$('en').children;
      words[wi]?.classList.remove('active');
      words[w]?.classList.add('active');
      wi=w;
      const k=w<0?-1:Number(words[w].dataset.group);
      if(k!==phrase){
        const spans=$('he').children;
        spans[phrase]?.classList.remove('active');spans[k]?.classList.add('active');phrase=k;
      }
    }
    if(!dragging)$('timeline').value=(clock(t)-clock(first))/1000;
    $('elapsed').textContent=fmt(clock(t)-clock(first));
  }
  function refreshTrack(){
    const span=clock(last)-clock(first);
    $('timeline').max=span/1000;
    $('total').textContent=fmt(span);
    $('marks').replaceChildren();
    for(const q of checks.slice(0,-1)){
      const m=document.createElement('i');m.style.left=(100*(clock(q.ms)-clock(first))/span)+'%';$('marks').append(m);
    }
    $('marks').hidden=!$('questions').checked;
    $('alternate').hidden=!backup;
    $('localLabel').hidden=!offline;
    $('original').hidden=offline;
    $('alternate').setAttribute('aria-pressed',String(offline));
    $('alternate').textContent=offline?'חזרה להקראה המקורית ב־YouTube':'הקראה חלופית מהאתר';
    $('embed').hidden=offline||!sourceStarted;
    $('visual').classList.toggle('streaming',!$('embed').hidden);
    if(offline&&!local.hasAttribute('src')){local.src=backup.url;local.preload='metadata';}
    paint(position);
  }
  function pause(){
    clearTimeout(waitTimer);
    setPlaying(false);
    if(offline)local.pause();else if(ready)player.pauseVideo();
    remember();
  }
  function closePrompt(){
    $('prompt').hidden=true;$('passage').hidden=false;promptAt=null;
  }
  function showPrompt(q) {
    pause();pending=null;
    finished=q.ms===last;
    seen.add(q.ms);
    position=q.ms;
    paint(position-1);remember();
    const ask=$('questions').checked;
    $('promptTitle').textContent=ask?'QUICK CHECK · שאלה קצרה בעל פה':(part<3?'END OF PART '+part:'THE END');
    $('question').textContent=ask?q.q:(part<3?'Ready for Part '+(part+1)+'?':'You’ve finished the story.');
    $('continue').textContent=finished?(part<3?'לחלק הבא':'סיום'):'המשך לקרוא';
    $('skip').hidden=finished;
    $('prompt').hidden=false;$('passage').hidden=true;promptAt=q;
    $('question').focus({preventScroll:true});message();
  }
  function proceed(){
    closePrompt();
    if(finished){
      if(part<3)location.href='?part='+(part+1)+'&line=1';
      else message('סיימתם את הסיפור. לחיצה על ▶ תפעיל שוב את החלק האחרון.');
      return;
    }
    seek(position,true);
  }
  function seek(ms,autoplay=false){
    const t=limit(ms);finished=false;closePrompt();position=t;
    seen=new Set(checks.filter(q=>q.ms<=t).map(q=>q.ms));
    paint(t);remember();message();pending=null;
    if(autoplay){play(true);return;}
    if(offline&&local.readyState) {
      if(!local.paused)local.pause();
      local.currentTime=clock(t)/1000;
    }
    if(!offline&&ready){
      player.pauseVideo();player.cueVideoById({videoId:data.video,startSeconds:t/1000});
    }
  }
  function monitor(){
    clearTimeout(waitTimer);
    waitTimer=setTimeout(()=>{
      if(!waiting)return;
      message(offline?'ההקלטה עדיין נטענת. אפשר ללחוץ שוב על הפעלה.':
        'אם ההקראה לא התחילה, לחצו על ▶ בנגן YouTube.'+(backup?' אפשר גם לעבור להקראה מהאתר.':''));
      setPlaying(false);
    },11000);
  }
  function failed(){
    clearTimeout(waitTimer);setPlaying(false);
    message(offline?'ההקלטה לא נטענה. אפשר לבחור בהקראה המקורית ב־YouTube.':
      'לא ניתן להפעיל כאן את YouTube. '+(backup?'בחרו בהקראה החלופית מהאתר.':'אפשר להמשיך לקרוא או לפתוח את הקישור להקראה.'));
  }
  function launchVideo(){
    if(offline||!ready||!waiting)return;
    message();
    const t=position/1000;pending={ms:position,at:performance.now()};
    const state=player.getPlayerState();
    if(state===-1||state===5||state===0) player.loadVideoById({videoId:data.video,startSeconds:t});
    else {player.seekTo(t,true);player.playVideo();}
    player.setPlaybackRate(rate());monitor();
  }
  function loadPlayer(){
    if(player||offline)return;
    player=new YT.Player('player',{
      videoId:data.video,width:'100%',height:'100%',
      playerVars:{playsinline:1,rel:0,origin:location.origin,start:Math.floor(position/1000)},
      events:{
        onReady:e=>{
          ready=true;e.target.getIframe().title='The Split Cherry Tree · English Story';
          e.target.setPlaybackRate(rate());
          if(!offline&&waiting)launchVideo();
        },
        onError:()=>{if(!offline)failed();},
        onAutoplayBlocked:()=>{if(!offline){setPlaying(false);message('לחצו על ▶ בתוך נגן YouTube כדי להתחיל.');}},
        onStateChange:e=>{
          if(offline){if(e.data===1)e.target.pauseVideo();return;}
          if(e.data===1){
            if(document.hidden){pause();return;}
            if(promptAt){e.target.pauseVideo();return;}
            if(finished){seek(first,true);return;}
            e.target.setPlaybackRate(rate());
            message();setPlaying(true);
          } else if(e.data===2&&!waiting){setPlaying(false);remember();}
          else if(e.data===3){setPlaying(false,true);monitor();}
          else if(e.data===0&&!finished&&!promptAt){showPrompt(checks.at(-1));}
        },
        onPlaybackRateChange:e=>{
          if(offline||!running)return;
          if([...$('speed').options].some(o=>Number(o.value)===e.data)){
            $('speed').value=String(e.data);put('speed',e.data);
          }
        }
      }
    });
  }
  function play(force=false){
    if(promptAt){proceed();return;}
    if(finished){seek(first,true);return;}
    message();setPlaying(false,true);monitor();
    if(offline){
      local.playbackRate=rate();
      const at=position===first?0:clock(position)/1000;
      if(force||Math.abs(local.currentTime-at)>.085)local.currentTime=at;
      local.play().then(()=>{
        if(offline&&!local.paused&&waiting){message();setPlaying(true);}
      }).catch(e=>{if(e.name!=='AbortError'&&offline)failed();});
      return;
    }
    sourceStarted=true;$('embed').hidden=false;$('visual').classList.add('streaming');
    if(ready){
      if(!force&&player.getPlayerState()===2&&Math.abs(player.getCurrentTime()*1000-position)<350){
        player.setPlaybackRate(rate());player.playVideo();
      }else launchVideo();
    } else {
      message('טוען את ההקראה מ־YouTube…');
      if(window.YT?.Player)loadPlayer();
      else if(!$('yt-api')){
        window.onYouTubeIframeAPIReady=loadPlayer;
        const s=document.createElement('script');s.id='yt-api';s.src='https://www.youtube.com/iframe_api';
        s.onerror=()=>{s.remove();if(!offline)failed();};document.head.append(s);
      }
    }
  }
  function tick(){
    if(!running)return;
    const t=offline?logical(local.currentTime*1000):player.getCurrentTime()*1000;
    if(pending){
      if(Math.abs(t-pending.ms)>1100&&performance.now()-pending.at<2500){
        frame=requestAnimationFrame(tick);return;
      }
      pending=null;
    }
    if(t<first-800){seek(first,true);return;}
    if(t>=last){showPrompt(checks.at(-1));return;}
    if(t<position-500)seen=new Set(checks.filter(q=>q.ms<=t).map(q=>q.ms));
    if($('questions').checked&&t-position<1800){
      for(const q of checks.slice(0,-1)){
        if(!seen.has(q.ms)&&position<q.ms&&t>=q.ms){showPrompt(q);return;}
      }
    }
    position=limit(t);paint(position);
    if(performance.now()-lastSave>1000)remember();
    frame=requestAnimationFrame(tick);
  }
  function step(d){
    if(promptAt&&d>0){proceed();return;}
    if(index+d<0){if(part>1)location.href='?part='+(part-1)+'&line='+data.parts[part-2].segments.length;return;}
    if(index+d>=segs.length){if(part<3)location.href='?part='+(part+1)+'&line=1';else showPrompt(checks.at(-1));return;}
    seek(firstMs(index+d),running||waiting);
  }
  // Keep a direct link to the chosen source useful when continuing in the next chapter.
  if(query.get('audio')==='local'&&backup)put('audio','local');
  if(query.get('audio')==='youtube')put('audio','youtube');
  $('play').onclick=()=>running||waiting?pause():play();
  $('repeat').onclick=()=>seek(firstMs(index),true);
  $('previous').onclick=()=>step(-1);$('next').onclick=()=>step(1);
  $('continue').onclick=proceed;
  $('skip').onclick=()=>{$('questions').checked=false;put('questions','no');$('marks').hidden=true;proceed();};
  $('questions').onchange=e=>{
    put('questions',e.target.checked?'yes':'no');$('marks').hidden=!e.target.checked;
    if(!e.target.checked&&promptAt&&!finished)proceed();
  };
  $('hebrew').onchange=e=>{$('he').hidden=!e.target.checked;put('hebrew',e.target.checked?'yes':'no');};
  $('speed').onchange=()=>{
    put('speed',rate());local.playbackRate=rate();if(ready)player.setPlaybackRate(rate());
  };
  $('alternate').onclick=()=>{
    if(!backup)return;
    pause();closePrompt();pending=null;
    offline=!offline;put('audio',offline?'local':'youtube');
    if(finished){position=first;finished=false;}
    refreshTrack();play(true);
  };
  local.onplaying=()=>{if(offline){message();setPlaying(true);}};
  local.onpause=()=>{if(offline&&!waiting){setPlaying(false);remember();}};
  local.onended=()=>{if(offline&&!finished)showPrompt(checks.at(-1));};
  local.onerror=()=>{if(offline)failed();};
  function rangeValue(){return logical(Number($('timeline').value)*1000+clock(first));}
  $('timeline').oninput=()=>{
    if(!dragging){wasPlaying=running||waiting;dragging=true;pause();closePrompt();}
    paint(rangeValue());
  };
  $('timeline').onchange=()=>{
    const t=rangeValue();dragging=false;seek(t,wasPlaying);wasPlaying=false;
  };
  function selectWord(e){
    const w=e.target.closest('[data-word]');if(!w||window.getSelection()?.toString())return;
    seek(segs[index].ms[Number(w.dataset.word)],running||waiting);
  }
  $('passage').onclick=selectWord;
  $('copy').onclick=async()=>{
    const url=new URL(location.href);url.search='?part='+part+'&line='+(index+1)+(offline?'&audio=local':'');url.hash='';
    try{await navigator.clipboard.writeText(url.href);message('הקישור למקטע הועתק.',2500);}
    catch{window.prompt('קישור למקטע',url.href);}
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
    if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();$('play').click();}
    if(['ArrowDown','PageDown','ArrowLeft'].includes(e.key)){e.preventDefault();step(1);}
    if(['ArrowUp','PageUp','ArrowRight'].includes(e.key)){e.preventDefault();step(-1);}
  });
  let touch=null;
  $('reading').addEventListener('touchstart',e=>{
    touch=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null;
  },{passive:true});
  $('reading').addEventListener('touchcancel',()=>touch=null);
  $('reading').addEventListener('touchend',e=>{
    if(!touch)return;
    const dy=e.changedTouches[0].clientY-touch.clientY,dx=e.changedTouches[0].clientX-touch.clientX;
    touch=null;
    if(Math.abs(dy)<12&&Math.abs(dx)<12&&e.target.closest('[data-word]')&&e.cancelable){
      e.preventDefault();selectWord(e);return;
    }
    if(Math.abs(dy)>55&&Math.abs(dy)>Math.abs(dx)*1.2){if(e.cancelable)e.preventDefault();step(dy<0?1:-1);}
  },{passive:false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  $('tabs').children[part-1].setAttribute('aria-current','page');
  $('kicker').textContent='PART '+part+' · '+chapter.name;
  $('questions').checked=get('questions')!=='no';
  $('hebrew').checked=get('hebrew')!=='no';$('he').hidden=!$('hebrew').checked;
  if(['0.5','0.75','1','1.25'].includes(get('speed')))$('speed').value=get('speed');
  seen=new Set(checks.filter(q=>q.ms<=position).map(q=>q.ms));
  refreshTrack();$('play').disabled=false;
  if(!requested&&startAt>first)message('חזרתם למקום שבו עצרתם.',3500);
})();
