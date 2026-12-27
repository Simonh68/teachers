/* Teachers live classroom. Share deck position and transport commands, never HTML,
   entered text, slide content, browser history or a learner's stored progress. */
(() => {
  'use strict';
  const stageURL = new URL('stage.html', document.currentScript.src);
  const siteRoot = new URL('../', stageURL);
  const noop = () => {};
  const clock = () => performance.now();

  window.LiveBridge = function LiveBridge(frame, options = {}) {
    const { teacher=false, onReady=noop, onChange=noop, onError=noop, onSound=noop } = options;
    let w, d, path, address, current, seq=0, generation=0, ready=false, wanted=null;
    let timer, fetcher, soundEnabled=teacher, hold=false, epoch=0, delayCredit=0;
    let lastCue='', visibleIntro=false, activeState, abortSetup;
    const media = new Set(), sources = new Set(), contexts = new Set();
    const byId = id => d?.getElementById(id);
    const is = fragment => path?.includes('/'+fragment+'/');
    const cherry = () => is('the-split-cherry-tree') && is('review');
    const football = () => path?.endsWith('/grade9/football-demo/');
    let previousFootball='', footballObserver;
    // In this deck each answer is a second step on the same slide number.
    function footballState(){
      const exercise=d.querySelector('.slide.active[data-exercise]');
      const answer=exercise ? (exercise.classList.contains('show') ? 'answer' : 'question') : '';
      return answer+(byId('sound').getAttribute('aria-pressed')==='true'?':quiet':'');
    }
    function syncFootball(value){
      // The shared pager updates the DOM before the deck's MutationObserver runs.
      // Use the deck's own transitions so the visible step gets the matching recording.
      w.sync();
      const exercise=d.querySelector('.slide.active[data-exercise]');
      const reveal=value.split(':')[0]==='answer';
      if(exercise && exercise.classList.contains('show')!==reveal) w.changeAnswer(exercise,reveal);
      const crowd=byId('crowd');
      const quiet=value.endsWith(':quiet');
      if(crowd.muted && !quiet && soundEnabled && !hold && previousFootball.endsWith(':quiet') && crowd.paused)w.roar();
      crowd.muted=!soundEnabled || quiet;
      previousFootball=value;
    }
    function muted(audio) {
      return !soundEnabled || (!teacher && football() && audio.id==='crowd' && activeState?.value?.endsWith(':quiet')===true);
    }
    const grade8Have = () => path?.includes('/grade8/have-has-there-is-are/');
    const haveState = () => JSON.parse(w.localStorage.getItem('teachers-grade8-have-has-v4') || '{}');
    const film = () => byId('introFilm');
    const intro = () => !!(film() && !byId('opening').hidden);
    const video = () => intro() ? film() : d?.querySelector('.slide.active video,video:not(#introFilm)');
    const noProgress = () => {
      const values = new Map();
      return {
        getItem(key){return values.get(String(key)) ?? null},
        setItem(key,value){values.set(String(key),String(value))},
        removeItem(key){values.delete(String(key))},
        clear(){values.clear()},
        key(i){return Array.from(values.keys())[i]??null},
        get length(){return values.size}
      };
    };
    function page() {
      const loc = w.location;
      if (cherry()) return Number(new URLSearchParams(loc.search).get('slide')) || 1;
      if (grade8Have()) return 1+(haveState().pos || 0);
      const match = loc.hash.match(/^#(?:slide-|s=)(\d+)$/);
      if (match) return Number(match[1]) || 1;
      if (is('the-missing-bag')) return 1 + Number(w.localStorage.getItem('missing-bag-grade8-v3-index') || 0);
      if (is('boost-basic-speaking')) return 1 + Number(w.localStorage.getItem('boost-fixed-progress-v3') || 0);
      if (is('module-c-writing-spiral')) {
        const k = 'grade12-module-c-writing-compact-v4:'+(address.searchParams.get('lesson') || 1)+':page';
        return 1 + Number(w.localStorage.getItem(k) || 0);
      }
      const active = d.querySelector('.slide.active');
      return Number(active?.id.match(/^slide-(\d+)$/)?.[1]) || 1;
    }
    function key(delta) {
      d.body.dispatchEvent(new w.KeyboardEvent('keydown', {
        key:delta > 0 ? 'ArrowDown' : 'ArrowUp', bubbles:true, cancelable:true
      }));
    }
    function jump(n) {
      if (intro()) { w.finishIntro(n - 1); return; }
      if (page() === n) return;
      if (cherry()) w.go(n);
      else if (is('can-we-get-out')) w.show(n - 1);
      else if (is('the-missing-bag')) w.render(n - 1);
      else if (is('boost-basic-speaking') || grade8Have()) w.move(n - page());
      else if (is('learning-how-to-think')) {
        for(let i=0; i<100 && page()!==n; i++) {
          const prev=page(); key(n-prev); if(page()===prev) break;
        }
      }
      else if (typeof w.deckShow === 'function') w.deckShow(n - 1);
      else if (typeof w.go === 'function' && !d.querySelector('.slide.active')) w.go(n - 1);
      else {
        w.history.replaceState(null, '', '#slide-'+n);
        w.dispatchEvent(new w.HashChangeEvent('hashchange'));
      }
    }
    function hasAuto() {
      const ctl=byId('autoplay') || byId('autoRead');
      if (ctl) return ctl.getAttribute('aria-pressed') !== 'false';
      if (is('module-c-writing-spiral')) return !byId('audio')?.textContent.includes('🔇');
      return true;
    }
    function emit(action='page', value='') {
      if (!ready || !teacher) return;
      if(current!==page() || action==='unmute') hold=false;
      current=page();
      visibleIntro=intro();
      if (visibleIntro) {
        action=film().paused ? 'pause' : 'intro';
        value='film'+Math.floor(film().currentTime*1000);
      } else if (!hasAuto() && action==='page') action='mute';
      if (grade8Have()) value=haveState().he?'he':'en';
      if (football()) {
        previousFootball=value=footballState();
        if(action==='page')hold=false;
      }
      onChange({slide:current, action, seq:++seq, value});
    }
    function poll() {
      if (!ready || !teacher) return;
      if (current!==page() || visibleIntro!==intro() || (football() && previousFootball!==footballState())) emit();
    }
    function pauseMedia() {
      for (const a of media) if (!a.paused) a.pause();
      for (const src of sources) {
        try {src.stop()} catch{}
      }
      sources.clear();
    }
    function pause() {
      if (!ready) return;
      if (intro()) {w.pauseIntro();return}
      hold=true;
      if (cherry()) {
        w.stopLine(); w.stopLocation(); w.stopVoice();
      } else if (is('where-is-the-wave')) w.stopVoice();
      else if (is('can-we-get-out')) w.silence();
      else if (football()) w.cancelVoice();
      else if (typeof w.stopAudio==='function') w.stopAudio();
      else if (typeof w.cancel==='function') w.cancel();
      pauseMedia();
      if (teacher) emit('pause');
    }
    function replay() {
      if (!ready) return;
      hold=false;
      unlock();
      if (intro()) {film().currentTime=0; w.playIntro(); return;}
      if (cherry()) {
        if (byId('voiceBar').hidden) w.startLine(true);
        else w.playAt(0);
      } else if (is('where-is-the-wave')) w.playVoice();
      else if (is('can-we-get-out')) w.play();
      else if (football()) w.narrate();
      else {
        const b=byId('play')||byId('audioBtn');
        if (!b || b.disabled || b.hidden) return;
        if (is('a-winter-day') && page()===1) return;
        if (playing()) b.click();
        b.click();
        return;
      }
      if (teacher) emit('replay');
    }
    function playing() {
      return sources.size>0 || Array.from(media).some(a=>!a.paused&&!a.ended && a.id!=='crowd');
    }
    function unlock() {
      if (!d) return;
      if (is('where-is-the-wave')) w.unlockVoice?.();
      if (is('can-we-get-out')) w.unlock?.();
      for (const ctx of contexts) if (ctx.state==='suspended') ctx.resume().catch(noop);
    }
    function sound(enabled=true) {
      soundEnabled=!!enabled;
      if (soundEnabled) unlock();
      for(const a of media) a.muted=muted(a);
      if (!soundEnabled) {
        for (const src of sources) try {src.disconnect()} catch{}
      }
      if (soundEnabled && ready && !teacher && !hold && !intro() &&
          (is('where-is-the-wave') || is('can-we-get-out')) &&
          (sources.size || byId('voice')?.dataset?.status==='blocked' || byId('speak')?.classList.contains('attention'))) replay();
      onSound(soundEnabled?'on':'off');
    }
    function attachAudio() {
      const marker=generation;
      const prototype=w.HTMLMediaElement.prototype;
      const originalPlay=prototype.play;
      prototype.play=function(...args) {
        if (marker!==generation) return Promise.reject(new DOMException('Closed','AbortError'));
        media.add(this);
        if (!teacher && this.id==='introFilm' && activeState?.action!=='intro') {
          return Promise.reject(new DOMException('Waiting for teacher','AbortError'));
        }
        // A goal cue starts synchronously before the navigation observer can clear pause.
        if (teacher && football() && current!==page()) hold=false;
        if (hold && this.tagName!=='VIDEO') return Promise.reject(new DOMException('Paused','AbortError'));
        this.muted=muted(this);
        const p=originalPlay.apply(this,args);
        p?.catch(err=>{
          if (marker===generation && err.name==='NotAllowedError' && soundEnabled) onSound('blocked');
        });
        return p;
      };
      const AudioClass=w.AudioContext || w.webkitAudioContext;
      if (AudioClass) {
        class LiveContext extends AudioClass {
          constructor(...args) {
            super(...args);contexts.add(this);
          }
          createBufferSource() {
            const source=super.createBufferSource();
            const start=source.start.bind(source);
            source.start=(...args)=>{
              if (!soundEnabled || hold || marker!==generation) source.disconnect();
              sources.add(source);
              source.addEventListener('ended',()=>sources.delete(source),{once:true});
              return start(...args);
            };
            return source;
          }
        }
        if (w.AudioContext) w.AudioContext=LiveContext;
        if (w.webkitAudioContext) w.webkitAudioContext=LiveContext;
      }
      // Existing decks schedule recorded English at these delays. Account for
      // time in transit rather than adding another whole delay on each phone.
      const schedule=w.setTimeout.bind(w);
      w.setTimeout=(fn,ms,...args)=>{
        if (typeof fn==='function' && [2000,2500,4000].includes(ms)) {
          const old=epoch;
          return schedule(()=>{
            if (marker===generation && (teacher || old===epoch)) fn.apply(w,args);
          }, Math.max(0,ms-delayCredit));
        }
        return schedule(fn,ms,...args);
      };
    }
    function teacherControls() {
      const deck=d;
      // Only the room link should be shared. Ordinary links bypass the live room.
      const style=d.createElement('style');
      style.textContent='button#link,button#share,button#copy,button#copySmall,a[data-grade]{display:none!important}';
      if(football()){
        style.textContent+='#qrLaunch,.tools a{display:none!important}';
        footballObserver=new w.MutationObserver(poll);
        footballObserver.observe(d.querySelector('.stage'),{subtree:true,attributes:true,attributeFilter:['class']});
        footballObserver.observe(byId('sound'),{attributes:true,attributeFilter:['aria-pressed']});
      }
      d.head.appendChild(style);
      // Each part of these courses is a separate item in the live picker.
      // Keep a swipe at the boundary from navigating this frame out of the room.
      if (is('module-c-writing-spiral') || is('simple-or-continuous')) {
        const bounds=d.createElement('script');
        bounds.textContent='if(typeof slides!=="undefined")window.liveLength=slides.length';
        d.body.appendChild(bounds);
        if (w.liveLength && is('module-c-writing-spiral')) {
          const go=w.go;
          w.go=n=>{if(n>=0 && n<w.liveLength) go(n)};
          byId('lessonPick').disabled=true;
        }
        if (w.liveLength && is('simple-or-continuous')) {
          const move=w.move;
          w.move=n=>{if(page()+n<=w.liveLength) move(n)};
        }
      }
      d.addEventListener('click',e=>{
        const button=e.target.closest('button,[data-place],a');
        if (!button) return;
        if (button.matches('a[href]') && !button.hash && button.target!=='_blank') {
          e.preventDefault(); return;
        }
        const id=button.id;
        if(football() && (id==='again'||id==='jump'))return;
        if (id==='he' && grade8Have()) {
          queueMicrotask(()=>emit());
        } else if (button.hasAttribute('data-place')) {
          const place=button.dataset.place;
          if (/^[a-z]{1,8}$/.test(place)) emit('place',place);
        } else if (['play','voice','speak','playPa','sayAgain','again','paNow','audioBtn'].includes(id)) {
          const stopping=playing() && !['again','sayAgain','paNow'].includes(id);
          const at=page();
          hold=false;
          setTimeout(()=>{if (ready && (at===page()||id==='paNow')) emit(stopping?'pause':'replay')},0);
        } else if (['autoRead','autoplay','audio'].includes(id)) {
          hold=false;
          setTimeout(()=>{if (ready) emit(hasAuto()?'unmute':'mute')},0);
        } else if (['chapter','jump','menu','cycleBox','where','count','zoom'].includes(id) && playing()) {
          emit('pause');
        }
      }, true);
      for (const event of ['play','pause','seeked']) d.addEventListener(event,e=>{
        if (e.target.id==='introFilm') emit();
        else if (e.target.tagName==='VIDEO' && e.target===video()) {
          emit(e.target.paused?'pause':'play','video'+Math.floor(e.target.currentTime*1000));
        }
      },true);
      d.addEventListener('visibilitychange',()=>{if (d===deck && deck.hidden) emit('pause')});
      const replace=w.history.replaceState.bind(w.history);
      w.history.replaceState=(...args)=>{
        const result=replace(...args);
        queueMicrotask(poll);
        return result;
      };
      timer=setInterval(poll,90);
    }
    function studentControls() {
      frame.style.pointerEvents='none';
      frame.tabIndex=-1;
      for(const evt of ['click','keydown','keyup','wheel','pointerdown','touchstart','touchend','submit']) {
        w.addEventListener(evt,e=>{
          if (!e.isTrusted) return;
          e.stopImmediatePropagation();
          if (e.cancelable) e.preventDefault();
        },{capture:true,passive:false});
      }
      const style=d.createElement('style');
      style.textContent='button:not(.art,#chapter,#count,#cycleBox,#where,#jump):not(:has(img)),a[data-grade],select,input[type=range],#swipe,#demo,#hint.show,#filmPrompt,#teachers-qr-remote-host,[data-play-clip],#qrLaunch{visibility:hidden!important} #introFilm{pointer-events:none}';
      if(football()) style.textContent+='.swipe-guide,.tools{visibility:hidden!important}';
      d.head.appendChild(style);
      if (film()) film().addEventListener('ended',e=>e.stopImmediatePropagation(),true);
    }
    function apply(state,ageMs=0) {
      if (teacher || !state || !Number.isInteger(state.slide) || state.slide<1 || state.slide>10000) return;
      if (!ready) { wanted={state,ageMs,received:clock()};return; }
      const {slide, action, value=''}=state;
      const id=JSON.stringify([state.seq,slide,action,value]);
      if (lastCue===id) return;
      lastCue=id; activeState=state;
      const age=Math.max(0, Number(ageMs)||0);
      const isOpening=/^film\d+$/.test(value) && !!film();
      if (isOpening || /^video\d+$/.test(value)) {
        if (isOpening && !intro()) w.openIntro(true);
        if (!isOpening) jump(slide);
        const v=video();
        if (v) {
          const seconds=(parseInt(value.replace(/^\D+/,''))+(action==='pause'?0:age))/1000;
          if (action==='pause') v.pause();
          else if (v.paused) isOpening?w.playIntro():v.play().catch(noop);
          if (Number.isFinite(seconds) && Math.abs(v.currentTime-seconds)>.3) v.currentTime=seconds;
          v.controls=false;
        }
        return;
      }
      const changed=page()!==slide || intro();
      const sameLine=cherry() && Math.floor((page()-1)/2)===Math.floor((slide-1)/2);
      if ((changed && !sameLine) || ['pause','mute','replay','place'].includes(action)) epoch++;
      hold=action==='mute' || action==='pause' || age>4800;
      delayCredit=age;
      if (changed) jump(slide);
      if (football()) syncFootball(value);
      if (grade8Have() && ['he','en'].includes(value) && haveState().he!==(value==='he')) byId('he').click();
      queueMicrotask(()=>{delayCredit=0});
      if (hold) pause();
      else if ((action==='play'||action==='replay') && age<2500) {
        queueMicrotask(()=>{ if(lastCue===id) replay() });
      } else if (action==='place' && cherry() && /^[a-z]{1,8}$/.test(value)) w.hearPlace(value);
      else if (action==='unmute') {
        if (is('can-we-get-out')) w.schedule();
        else replay();
      }
      frame.style.visibility='';
    }
    function step(delta=1) {
      if (!ready || !teacher || !delta) return;
      hold=false;
      unlock();
      if (intro()) w.finishIntro();
      else key(delta);
      poll();
    }
    function reset() {
      ready=false; generation++; epoch++;
      clearInterval(timer);
      footballObserver?.disconnect();footballObserver=null;previousFootball='';
      abortSetup?.(); abortSetup=null;
      fetcher?.abort();
      pauseMedia();media.clear();
      for (const context of contexts) if (context.state!=='closed') context.close().catch(noop);
      contexts.clear();
      d=w=undefined;lastCue='';activeState=null;wanted=null;hold=false;delayCredit=0;
      frame.style.visibility='hidden';
    }
    async function load(url) {
      reset();
      const marker=generation;
      fetcher=new AbortController();
      try {
        address=new URL(url,location.href);
        if (address.origin!==location.origin || !address.pathname.startsWith(siteRoot.pathname) ||
            !/^grade(?:[7-9]|1[0-2])\/[A-Za-z0-9._/-]+(?:\/|\.html)$/.test(address.pathname.slice(siteRoot.pathname.length))) {
          throw Error('Unsupported classroom address');
        }
        path=address.pathname;
        if (cherry()) { address.searchParams.set('slide','1'); address.searchParams.set('v','10'); }
        const stage=new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>{frame.removeEventListener('load',loaded);reject(Error('Stage timeout'))},20000);
          const loaded=()=>{
            if (frame.contentWindow.location.pathname!==stageURL.pathname) return;
            clearTimeout(timeout);frame.removeEventListener('load',loaded);resolve();
          };
          frame.addEventListener('load',loaded);
          abortSetup=()=>{clearTimeout(timeout);frame.removeEventListener('load',loaded);reject(new Error('Closed'))};
          frame.src=stageURL.href;
        });
        const [response]=await Promise.all([fetch(address,{signal:fetcher.signal,redirect:'error'}),stage]);
        if (!response.ok) throw Error('HTTP '+response.status);
        const html=await response.text();
        if (marker!==generation) return false;
        w=frame.contentWindow; d=w.document;
        d.open();
        w.history.replaceState(null,'',address.href);
        Object.defineProperty(w,'localStorage',{value:noProgress(),configurable:true});
        attachAudio();
        const written=new Promise((resolve,reject)=>{
          d.addEventListener('DOMContentLoaded',resolve,{once:true});
          abortSetup=()=>reject(new Error('Closed'));
        });
        let source=html.replace(/<script\b[^>]*src=["'][^"']*\/teacher-visits\.js[^"']*["'][^>]*>\s*<\/script>/gi,'');
        if (!teacher) source=source.replace(/<script\b[^>]*src=["'][^"']*\/phone-remote\/remote\.js[^"']*["'][^>]*>\s*<\/script>/gi,'');
        d.write(source);
        d.close();
        await written;
        if (marker!==generation) return false;
        ready=true;
        if (soundEnabled) unlock();
        if (teacher) {teacherControls();emit();}
        else studentControls();
        if (wanted) apply(wanted.state, wanted.ageMs+clock()-wanted.received);
        frame.style.visibility='';
        onReady();
        return true;
      } catch(err) {
        if (marker===generation) {
          console.warn('Live presentation',err);
          onError('טעינת המצגת נכשלה. בדקו את החיבור ונסו שוב.');
        }
        return false;
      }
    }
    function destroy() {reset();frame.removeAttribute('src')}
    return {load, apply, sound, destroy, step, replay:()=>{if(teacher)replay()}, pause:()=>{if(teacher)pause()}};
  };
})();
