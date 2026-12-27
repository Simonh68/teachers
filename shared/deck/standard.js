/* English UI is opt-in; existing presentations keep their current labels. */
const teacherDeckText = (he, en) => document.documentElement.dataset.essayLanguage === "en" ? en : he;

(() => {
  'use strict';
  const slides = [...document.querySelectorAll('.slide')];
  const counter = document.querySelector('#counter');
  const progress = document.querySelector('.progress-fill');
  const navButtons = [...document.querySelectorAll('[data-step]')];
  const sectionButtons = [...document.querySelectorAll('[data-jump]')];
  const naturalLayout = document.documentElement.dataset.deckLayout === 'natural';
  let suppressTouchClickUntil = 0;
  let current = -1, wheelTime = 0, wheelSum = 0, touchStart = null;
  const seekBar = document.querySelector('.with-slide-seek > #slideSeek');
  const updateSeek = seekBar && typeof bindSlideSeek === 'function'
    ? bindSlideSeek(seekBar, slides.length, () => current + 1, n => show(n - 1)) : null;
  function fit() {
    const slide = slides[current];
    if (!slide) return;
    const frame = slide.querySelector('.frame');
    if (naturalLayout) {
      frame.style.zoom = '1';
      slide.style.alignItems = 'flex-start';
      return;
    }
    const pair = slide.dataset.pair;
    const candidates = pair ? slides.filter(s => s.dataset.pair === pair) : [slide];
    const available = slide.clientHeight - parseFloat(getComputedStyle(slide).paddingTop) - parseFloat(getComputedStyle(slide).paddingBottom);
    let scale = 1;
    // Reserve the answer's complete height in both members of the pair.
    if (pair) {
      let slotHeight = 0;
      for (const candidate of candidates) {
        const active = candidate === slide;
        if (!active) { candidate.hidden = false; candidate.style.display = 'flex'; candidate.style.visibility = 'hidden'; }
        candidate.querySelector('.frame').style.zoom = '1';
        const slot = candidate.querySelector('.translation-slot, .answer-slot');
        slot.style.height = 'auto';
        slotHeight = Math.max(slotHeight, slot.getBoundingClientRect().height);
        if (!active) { candidate.hidden = true; candidate.style.removeProperty('display'); candidate.style.removeProperty('visibility'); }
      }
      candidates.forEach(candidate => { candidate.querySelector('.translation-slot, .answer-slot').style.height = slotHeight + 'px'; });
    }
    // Measure both members of a pair so the question never jumps on reveal.
    for (const candidate of candidates) {
      const f = candidate.querySelector('.frame');
      const active = candidate === slide;
      if (!active) { candidate.hidden = false; candidate.style.display = 'flex'; candidate.style.visibility = 'hidden'; }
      f.style.zoom = '1';
      scale = Math.min(scale, available / Math.max(f.scrollHeight, 1), f.clientWidth / Math.max(f.scrollWidth, 1));
      if (!active) { candidate.hidden = true; candidate.style.removeProperty('display'); candidate.style.removeProperty('visibility'); }
    }
    const fittingScale = Math.min(1, Math.max(.68, scale));
    for (const candidate of candidates) candidate.querySelector('.frame').style.zoom = String(fittingScale);
    // Ordinary vertical scrolling remains available for browser text enlargement.
    slide.style.alignItems = frame.getBoundingClientRect().height > available + 1 ? 'flex-start' : 'center';
  }
  function show(index, updateHash = true) {
    index = Math.max(0, Math.min(slides.length - 1, index));
    if (current >= 0) { slides[current].querySelectorAll('video').forEach(v => { v.pause(); v.currentTime = 0; }); slides[current].classList.remove('active'); slides[current].hidden = true; }
    current = index;
    const slide = slides[current];
    slide.hidden = false; slide.classList.add('active'); slide.scrollTop = 0;
    counter.textContent = `${current + 1} / ${slides.length}`;
    if (updateSeek) updateSeek(current + 1);
    else progress.style.width = `${100 * (current + 1) / slides.length}%`;
    navButtons.forEach(b => { b.disabled = Number(b.dataset.step) < 0 ? current === 0 : current === slides.length - 1; });
    sectionButtons.forEach(b => b.setAttribute('aria-current', String(b.dataset.jump === slide.dataset.section)));
    if (updateHash) history.replaceState(null, '', '#slide-' + (current + 1));
    fit();
  }
  navButtons.forEach(b => b.addEventListener('click', () => show(current + Number(b.dataset.step))));
  sectionButtons.forEach(b => b.addEventListener('click', () => show(slides.findIndex(s => s.dataset.section === b.dataset.jump && s.classList.contains('transition')))));
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('video,input,textarea,select,[contenteditable="true"]')) return;
    const forward = ['ArrowRight','ArrowDown','PageDown'];
    const back = ['ArrowLeft','ArrowUp','PageUp'];
    if (forward.includes(e.key) || back.includes(e.key)) { e.preventDefault(); show(current + (forward.includes(e.key) ? 1 : -1)); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); }
    else if (e.key === 'End') { e.preventDefault(); show(slides.length - 1); }
    else if (e.key === ' ' && !e.target.closest('a,button')) { e.preventDefault(); show(current + (e.shiftKey ? -1 : 1)); }
  });
  const stage = document.querySelector('.stage');
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    const slide = slides[current];
    if (slide.scrollHeight > slide.clientHeight + 2) return;
    e.preventDefault();
    const now = Date.now();
    if (now - wheelTime < 400) return;
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.sign(wheelSum) !== Math.sign(delta)) wheelSum = 0;
    wheelSum += delta * (e.deltaMode === 1 ? 16 : 1);
    if (Math.abs(wheelSum) >= 35) { show(current + (wheelSum > 0 ? 1 : -1)); wheelTime = now; wheelSum = 0; }
  }, {passive:false});
  stage.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      const slide=slides[current];
      touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY,
        atTop:slide.scrollTop<=2,atBottom:slide.scrollTop+slide.clientHeight>=slide.scrollHeight-2};
    } else touchStart=null;
  }, {passive:true});
  stage.addEventListener('touchmove', e => {
    if (naturalLayout && e.touches.length!==1) touchStart=null;
  }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!touchStart || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    const start=touchStart;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 55) return;
    if (naturalLayout) suppressTouchClickUntil=Date.now()+500;
    if (Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
    else if (naturalLayout) {
      if ((dy<0&&start.atBottom)||(dy>0&&start.atTop)) show(current+(dy<0?1:-1));
    }
    else if (slides[current].scrollHeight <= slides[current].clientHeight + 2) show(current + (dy < 0 ? 1 : -1));
  }, {passive:true});
  stage.addEventListener('click',e=>{
    if(naturalLayout&&Date.now()<suppressTouchClickUntil){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  stage.addEventListener('touchcancel', () => {touchStart=null;}, {passive:true});
  document.querySelectorAll('[data-play-clip]').forEach(button => {
    const video = button.parentElement.querySelector('video');
    function label() { const playing = !video.paused && !video.ended; button.textContent = playing ? 'Ⅱ' : '▶'; button.setAttribute('aria-label', playing ? teacherDeckText('השהיית הסרטון','Pause video') : teacherDeckText('הפעלת הסרטון השקט','Play silent video')); }
    button.addEventListener('click', async () => { if (video.paused) { try { await video.play(); } catch { button.setAttribute('aria-label',teacherDeckText('לא ניתן להפעיל כרגע — נסו שוב','Unable to play. Try again.')); } } else video.pause(); label(); });
    video.addEventListener('play',label); video.addEventListener('pause',label); video.addEventListener('ended',label);
  });
  function fromHash() { const match = location.hash.match(/^#slide-(\d+)$/); show(match ? Number(match[1])-1 : 0, false); }
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('resize', fit);
  document.fonts.ready.then(fit);
  fromHash();
})();

/* Gentle independent variation, without changing fixed linking phrases. */
(() => {
  const fixed=/^\s*(on the one hand|on the other hand)[,.:;!?\s]*$/i;
  const states=new Map(),stopped=new WeakSet();
  let slideNow=null, speed='verySlow', paused=false;
  const speedTimes={verySlow:6000,medium:3000};
  const speedBar=document.createElement('div');
  speedBar.className='essay-speed-control';
  speedBar.setAttribute('role','group');
  speedBar.setAttribute('aria-label',teacherDeckText('קצב החלפת ניסוחים','Phrase-change speed'));
  speedBar.innerHTML='<span class="essay-speed-label">'+teacherDeckText('קצב','Speed')+'</span>'+[
    ['verySlow','×1'],['medium','×2']
  ].map(([id,label])=>'<button type="button" data-essay-speed="'+id+'" aria-pressed="'+(id==='verySlow')+'">'+label+'</button>').join('');
  speedBar.insertAdjacentHTML('beforeend','<button type="button" class="essay-play-pause" aria-label="'+teacherDeckText('השהה אנימציה','Pause animation')+'" aria-pressed="true" title="'+teacherDeckText('השהה אנימציה','Pause animation')+'">⏸</button>');
  const toggle=speedBar.querySelector('.essay-play-pause');
  function syncToggle(){
    toggle.textContent=paused?'▶':'⏸';
    toggle.title=paused?teacherDeckText('הפעל אנימציה','Play animation'):teacherDeckText('השהה אנימציה','Pause animation');
    toggle.setAttribute('aria-label',toggle.title);
    toggle.setAttribute('aria-pressed',String(!paused));
  }
  document.body.append(speedBar);
  speedBar.addEventListener('click',e=>{
    if(e.target.closest('.essay-play-pause')){
      paused=!paused;
      syncToggle();
      if(paused){
        states.forEach(state=>{clearTimeout(state.timer);state.timer=null;});
      }else{
        [...states.values()].forEach(stop);
        refresh();
      }
      return;
    }
    const button=e.target.closest('[data-essay-speed]');
    if(!button)return;
    speed=button.dataset.essaySpeed;
    speedBar.querySelectorAll('[data-essay-speed]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    [...states.values()].forEach(stop);
    if(!paused)refresh();
  });
  const current=()=>document.querySelector('.slide.active:not([hidden])');
  const style=document.createElement('style');
  style.textContent=`
    .word-switch.essay-soft-focus{transition:color .15s ease}.word-switch.essay-old-yellow{color:#ffe26b!important;text-shadow:0 0 5px rgba(255,226,107,.18)}.word-switch.essay-new-orange{color:#ff9d38!important;text-shadow:none!important;font-weight:800}
    .essay-speed-control{position:fixed;left:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:9500;display:none;align-items:center;gap:2px;padding:3px;border-radius:9px;background:rgba(16,30,47,.94);color:#f6f7fa;box-shadow:0 3px 12px #0005;direction:rtl;font:600 12px system-ui,sans-serif}
    .essay-speed-control.is-visible{display:flex}
    .essay-speed-label{padding:0 3px;font-size:10px}
    .essay-speed-control button{border:0;border-radius:7px;padding:6px 8px;background:transparent;color:#e8eaf0;font:inherit;cursor:pointer;white-space:nowrap}
    .essay-speed-control .essay-play-pause{font-size:19px;min-width:38px;border-inline-start:1px solid #ffffff4d;border-radius:0 7px 7px 0}
    .essay-speed-control button[aria-pressed="true"]{background:#ffe26b;color:#172232}
    .essay-speed-control button:focus-visible{outline:2px solid #ffe26b;outline-offset:2px}
    @media(max-width:540px){.essay-speed-control{left:6px;top:9px;font-size:11px}.essay-speed-control button{padding:7px 5px}}
    @media(prefers-reduced-motion:reduce){.word-switch.essay-soft-focus{transition:none}}
  `;
  document.head.append(style);
  function visible(el){
    const s=current();if(!s||!s.contains(el))return false;
    const r=el.getBoundingClientRect(),v=s.getBoundingClientRect();
    return Math.min(r.bottom,v.bottom,innerHeight)-Math.max(r.top,v.top,0)>Math.min(15,r.height*.5)
      && Math.min(r.right,v.right,innerWidth)-Math.max(r.left,v.left,0)>Math.min(20,r.width*.35);
  }
  function optionsFor(el){
    try {
      const all=JSON.parse(el.dataset.options);
      if(!Array.isArray(all)||all.length<2||all.some(x=>fixed.test(x)))return null;
      return all;
    }catch{return null;}
  }
  function stop(state){
    clearTimeout(state.timer);
    state.animation?.cancel();
    state.el?.classList.remove('essay-soft-focus','essay-old-yellow','essay-new-orange');
    state.el?.style.removeProperty('color');
    state.el?.style.removeProperty('text-shadow');
    states.delete(state.region);
  }
  function tick(state){
    const region=state.region;
    if(paused||document.hidden||!visible(region)||stopped.has(region)){stop(state);return;}
    const els=[...region.querySelectorAll('.word-switch[data-options]')].filter(el=>visible(el)&&optionsFor(el));
    if(!els.length){state.timer=setTimeout(()=>tick(state),900);return;}
    const pool=els.length>1?els.filter(e=>e!==state.el):els;
    const el=pool[Math.floor(Math.random()*pool.length)];
    const opts=optionsFor(el);
    const i=Number(el.dataset.choice||0);
    const next=(i+1+Math.floor(Math.random()*(opts.length-1)))%opts.length;
    state.el=el;
    el.classList.add('essay-soft-focus');
    // No animation: constant yellow followed by constant orange.
    const duration=t=>{
      if(speed==='verySlow')return 6000;
      const base=Math.max(1500,Math.min(3200,1250+t.trim().length*32));
      return Math.round(Math.min(speed==='slow'?5500:speed==='medium'?4800:2900,base*({slow:2.25,medium:1.5,fast:0.9}[speed]||1.5)));
    };
    el.classList.add('essay-old-yellow');
    el.style.setProperty('color','#ffe26b','important');
    state.timer=setTimeout(()=>{
      if(paused||!visible(el)||stopped.has(region)){stop(state);return;}
      el.classList.remove('essay-old-yellow');
      el.dataset.choice=String(next);
      el.textContent=opts[next]+(el.dataset.punctuation||'');
      el.setAttribute('aria-label',opts[next]+teacherDeckText(' — לחצו לניסוח אחר',' — click for another wording'));
      el.classList.add('essay-new-orange');
      el.style.setProperty('color','#ff9d38','important');
      const slide=current(),count=slide?.querySelector('.count');
      if(count){
        const ps=[...slide.querySelectorAll('.essay.en p,.main-copy.en')];
        count.textContent=ps.reduce((n,p)=>n+(p.textContent.match(/[A-Za-z0-9]+(?:[’'-][A-Za-z0-9]+)*/g)||[]).length,0)+' words';
      }
      window.dispatchEvent(new Event('resize'));
      state.timer=setTimeout(()=>{
        el.classList.remove('essay-soft-focus','essay-new-orange');
        el.style.removeProperty('color');
        document.dispatchEvent(new CustomEvent('essay-word-cycle-complete',{detail:{slide:current(),region}}));
        tick(state);
      },duration(opts[next]));
    },duration(opts[i]));
  }
  function refresh(){
    const s=current();
    if(s!==slideNow){[...states.values()].forEach(stop);slideNow=s;}
    speedBar.classList.toggle('is-visible',!!s?.querySelector('.essay.en .word-switch[data-options],.main-copy.en .word-switch[data-options]'));
    if(!s||document.hidden||paused)return;
    [...s.querySelectorAll('.essay.en > p,.main-copy.en')].forEach(region=>{
      if(!visible(region)){if(states.has(region))stop(states.get(region));return;}
      if(stopped.has(region)||states.has(region))return;
      if(![...region.querySelectorAll('.word-switch[data-options]')].some(optionsFor))return;
      const state={region,timer:null,animation:null,el:null};
      states.set(region,state);tick(state);
    });
  }
  const observer=new MutationObserver(refresh);
  document.querySelectorAll('.slide').forEach(s=>observer.observe(s,{attributes:true,attributeFilter:['class','hidden']}));
  document.addEventListener('scroll',refresh,true);
  window.addEventListener('resize',refresh);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)[...states.values()].forEach(stop);else refresh();});
  const halt=e=>{
    if(!e.isTrusted)return;
    const el=e.target instanceof Element?e.target.closest('.word-switch[data-options]'):null;
    const region=el?.closest('.essay.en > p,.main-copy.en');
    if(!region)return;
    stopped.add(region);
    if(states.has(region))stop(states.get(region));
  };
  document.addEventListener('pointerdown',halt,true);
  document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')halt(e);},true);
  refresh();
})();
/* Persistent Final Draft shortcut for essay-writing decks. */
(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const destination = [...slides].reverse().find(slide =>
    slide.classList.contains('essay') &&
    /החיבור המלא|final draft|full essay/i.test(slide.querySelector('.eyebrow')?.textContent || '')
  );
  if (!destination || document.querySelector('.final-draft-shortcut, .final-draft-top-link')) return;
  const link = document.createElement('a');
  link.className = 'final-draft-shortcut';
  link.href = '#' + destination.id;
  link.textContent = 'Final Draft';
  link.title = teacherDeckText('מעבר לחיבור הסופי','Go to the final draft');
  link.setAttribute('aria-label', teacherDeckText('Final Draft — מעבר לחיבור הסופי','Go to the final draft'));
  document.body.append(link);
  const style = document.createElement('style');
  style.textContent = `
    .final-draft-shortcut {
      position:fixed; top:max(12px,env(safe-area-inset-top));
      right:max(16px,env(safe-area-inset-right)); z-index:200;
      display:inline-flex; align-items:center; justify-content:center;
      min-height:36px; padding:7px 15px;
      border:1px solid rgba(255,230,142,.5); border-radius:999px;
      background:rgba(28,34,46,.94); color:#ffebaa;
      font:700 13px/1.2 system-ui,sans-serif; letter-spacing:.025em;
      text-decoration:none; box-shadow:0 3px 14px rgba(0,0,0,.18);
      transition:background .2s ease,transform .2s ease;
    }
    .final-draft-shortcut:hover,.final-draft-shortcut:focus-visible {
      background:#43402b; color:#fff4cc; transform:translateY(-1px);
      outline-offset:3px;
    }
    @media(max-width:600px) {
      .final-draft-shortcut {top:max(8px,env(safe-area-inset-top));right:10px;padding:7px 11px;font-size:12px}
    }
  `;
  document.head.append(style);
})();

/* Final Draft is replaced by Home only while viewing the final essay slide. */
(() => {
  const finalSlide=[...document.querySelectorAll('.slide.essay')].find(s=>
    /החיבור המלא|final draft|full essay/i.test(s.querySelector('.eyebrow')?.textContent||''));
  if(!finalSlide)return;
  const update=()=>{
    const isFinal=finalSlide.classList.contains('active')&&!finalSlide.hidden;
    document.querySelectorAll('.final-draft-top-link,.final-draft-shortcut').forEach(link=>{
      link.href=isFinal?'#slide-1':'#'+finalSlide.id;
      link.textContent=isFinal?'⌂':'Final Draft ↗';
      link.title=isFinal?teacherDeckText('חזרה לתחילת המצגת','Back to the first slide'):teacherDeckText('מעבר לחיבור הסופי','Go to the final draft');
      link.setAttribute('aria-label',link.title);
    });
  };
  const observer=new MutationObserver(update);
  document.querySelectorAll('.slide').forEach(s=>observer.observe(s,{attributes:true,attributeFilter:['class','hidden']}));
  update();
})();

/* Compact essay reading layout: small title and topic, more room for writing. */
(() => {
  const style=document.createElement('style');
  style.textContent=`
    .slide.essay .slide-meta{margin-bottom:6px!important;padding-top:0!important}
    .slide.essay .eyebrow{font-size:clamp(10px,1.3vw,13px)!important;line-height:1.15!important;margin:0!important}
    .slide.essay .paragraph-tracker{margin:0 0 8px!important;gap:4px!important}
    .slide.essay .frame{padding-top:10px!important;padding-bottom:12px!important}
    .slide.essay .essay.en p{margin:0 0 .85em!important}
    .slide.essay .essay.en p:last-child{margin-bottom:0!important}
    .slide.essay .support,.slide.essay .short{margin-top:5px!important}
    .final-draft-top-link[href="#slide-1"],.final-draft-shortcut[href="#slide-1"]{font-size:22px!important;min-width:38px!important;min-height:36px!important;padding:5px 10px!important}
  `;
  document.head.append(style);
})();

/* Compact topic line on the final composition slide. */
(() => {
  const topicByDeck={
    'for-and-against-ai':'Should AI Be Used in Schools?',
    'for-and-against-parks':'Parks and Playgrounds',
    'smartphone-age-essay':'Smartphones at a Young Age',
    'school-volunteering-essay':'Volunteering in the Community'
  };
  const topic=Object.entries(topicByDeck).find(([path])=>location.pathname.includes('/'+path+'/'))?.[1];
  const slide=[...document.querySelectorAll('.slide.essay')].find(s=>/החיבור המלא|final draft|full essay/i.test(s.querySelector('.eyebrow')?.textContent||''));
  if(!slide||!topic)return;
  const header=slide.querySelector('.slide-meta');
  if(!header||header.querySelector('.essay-topic-compact'))return;
  const small=document.createElement('div');
  small.className='essay-topic-compact';small.textContent=topic;
  small.style.cssText='font:500 12px/1.25 system-ui,sans-serif;opacity:.75;margin:3px 0 0;text-align:center;direction:ltr';
  header.append(small);
})();

/* Hand guide on every essay paragraph and full draft: two entry clicks per slide,
   then one demonstration after each five automatic cycles on that slide. */
(() => {
 const slides=[...document.querySelectorAll('.slide.essay')].filter(s=>s.querySelector('.essay.en .word-switch[data-options]'));
 if(!slides.length)return;
 const states=new Map(slides.map(s=>[s,{cycles:0,entryClicks:0}]));
 let slide=null,busy=false,sequenceTimers=[],lastTarget=null;
 const hand=document.createElement('div');
 hand.className='essay-hand-guide';
 hand.setAttribute('aria-hidden','true');
 hand.innerHTML='<svg width="52" height="64" viewBox="0 0 55 65"><path d="M19 56 9 39c-4-8 2-12 7-7l5 5V9c0-8 10-8 10 0v22-8c0-7 9-7 9 0v11-6c0-6 8-6 8 0v13c0 11-6 19-16 19H25z" fill="#f4cfac" stroke="#5e4335" stroke-width="2" stroke-linejoin="round"/></svg><span class="essay-hand-guide-ring"></span>';
 document.body.append(hand);
 const style=document.createElement('style');
 style.textContent=`
 .essay-hand-guide{position:fixed;z-index:99999;pointer-events:none;opacity:0;transform:translate(22px,28px);will-change:transform,opacity}
 .essay-hand-guide.go{animation:essay-hand-guide-motion 2.3s ease-in-out forwards}
 .essay-hand-guide-ring{position:absolute;top:0;left:4px;width:24px;height:24px;border:2px solid #ffe26b;border-radius:50%;opacity:0}
 .essay-hand-guide-ring.go{animation:essay-hand-guide-ring .7s ease-out forwards}
 @keyframes essay-hand-guide-motion{0%{opacity:0;transform:translate(22px,28px)}20%{opacity:1}55%{opacity:1;transform:translate(0,0) scale(1)}70%{opacity:1;transform:translate(0,-5px) scale(.9)}90%{opacity:1}100%{opacity:0;transform:translate(0,-10px)}}
 @keyframes essay-hand-guide-ring{0%{opacity:.9;transform:scale(.3)}100%{opacity:0;transform:scale(2.8)}}
 `;
 document.head.append(style);
 const onSlide=()=>slide&&slide.classList.contains('active')&&!slide.hidden&&!document.hidden;
 function stop(){sequenceTimers.forEach(clearTimeout);sequenceTimers=[];busy=false;lastTarget=null;hand.classList.remove('go');hand.querySelector('.essay-hand-guide-ring').classList.remove('go');hand.style.opacity='0';}
 function delay(fn,ms){sequenceTimers.push(setTimeout(fn,ms));}
 function visibleRect(el){
  const v=slide.getBoundingClientRect();
  return [...el.getClientRects()].find(r=>r.width>20&&r.bottom>v.top+15&&r.top<Math.min(v.bottom,innerHeight)-60&&r.left<innerWidth-40&&r.right>10);
 }
 function target(){
  const candidates=[...slide.querySelectorAll('.essay.en .word-switch[data-options]')].filter(el=>{
   try{return JSON.parse(el.dataset.options).length>1&&visibleRect(el)}catch{return false}
  });
  return candidates.find(el=>el!==lastTarget)||candidates[0];
 }
 function showOne(next,entry){
  if(!onSlide()){stop();return;}
  const el=target();if(!el){stop();return;}
  const owner=slide,r=visibleRect(el);lastTarget=el;
  hand.style.left=Math.max(5,Math.min(innerWidth-58,r.left+r.width*.5-12))+'px';
  hand.style.top=Math.max(5,Math.min(innerHeight-70,r.top+8))+'px';
  hand.classList.remove('go');void hand.offsetWidth;hand.classList.add('go');
  delay(()=>{
   if(slide!==owner||!onSlide()||!visibleRect(el))return;
   const ring=hand.querySelector('.essay-hand-guide-ring');
   ring.classList.remove('go');void ring.offsetWidth;ring.classList.add('go');
   el.click();
   if(entry)states.get(owner).entryClicks++;
  },1400);
  delay(()=>{hand.classList.remove('go');hand.style.opacity='0';if(next)next();else{busy=false;sequenceTimers=[];}},2500);
 }
 function show(count,entry=false){
  if(busy||!onSlide())return;
  busy=true;
  if(count===2)showOne(()=>delay(()=>showOne(null,entry),450),entry);
  else showOne(null,entry);
 }
 function refresh(){
  const active=slides.find(s=>s.classList.contains('active')&&!s.hidden)||null;
  if(active!==slide){stop();slide=active;}
  if(!onSlide())return;
  const remaining=2-states.get(slide).entryClicks;
  if(remaining>0)show(remaining,true);
 }
 const watcher=new MutationObserver(refresh);
 slides.forEach(s=>watcher.observe(s,{attributes:true,attributeFilter:['class','hidden']}));
 refresh();
 document.addEventListener('essay-word-cycle-complete',event=>{
   if(event.detail?.slide!==slide||!onSlide())return;
   const state=states.get(slide);state.cycles++;
   if(state.cycles%5===0)show(1);
 });
 document.addEventListener('scroll',refresh,true);
 window.addEventListener('resize',refresh);
 document.fonts.ready.then(refresh);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else refresh();});
})();
