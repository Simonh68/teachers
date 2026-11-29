(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const DELAY_MS = 4000;
  const PLAYBACK_RATE = 0.7;
  const ASSET_VERSION = '20261129-120';
  const controllerMode = new URLSearchParams(location.search).has('teacherRemote');
  const player = $('narration');
  let data, manifest = {clips:{}}, index = 0, ready = false, started = false, muted = false;
  let audioEpoch = 0, narrationTimer, countdownTimer, gapTimer, animationFrame, activeResolve;
  let toastTimer, remotePromise, touchStart, activePlaybackToken = null, audioState = {};
  let preloaders = [];
  let renderedAt = null, lastRenderedSlide = 1, pendingQueue = [];
  const audioEvents = [];
  const slide = () => data?.slides[index];
  const current = token => token === audioEpoch && started && !muted && !controllerMode;
  const sections = () => data?.sections || [];

  if (controllerMode) document.body.classList.add('controller-mode');

  function recordAudioEvent(kind, details = {}) {
    audioEvents.push({kind,at:performance.now(),slide:lastRenderedSlide,generation:audioEpoch,...details});
    if(audioEvents.length > 20)audioEvents.splice(0,audioEvents.length - 20);
    syncAudioTelemetry();
  }
  // Read-only QA metadata on the existing hidden media element. No UI or state changes.
  function syncAudioTelemetry() {
    const firstStart = audioEvents.find(event => event.kind === 'start' && event.generation === audioEpoch);
    const values = {
      audioSlide:lastRenderedSlide, audioEpoch, audioPhase:audioState.phase || 'idle',
      audioRenderedAt:renderedAt, audioScheduledAt:audioState.scheduledAt,
      audioDueAt:audioState.dueAt, audioStartAt:audioState.startedAt,
      audioFirstStartAt:firstStart?.at, audioEngine:audioState.engine,
      audioText:audioState.text, audioDelayMs:DELAY_MS, audioPlaybackRate:player.playbackRate,
      audioEvents:JSON.stringify(audioEvents)
    };
    for (const [key,value] of Object.entries(values)) player.dataset[key] = value == null ? '' : String(value);
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3000);
  }
  function setAudioState(phase, label, details = {}) {
    audioState = {...audioState, phase, ...details};
    if(phase === 'playing')recordAudioEvent('start',{text:audioState.text,engine:audioState.engine,playbackRate:PLAYBACK_RATE});
    $('audio-status').textContent = label;
    $('audio-status').dataset.phase = phase;
    $('audio-status').dataset.engine = audioState.engine || '';
    $('audio-status').dataset.dueAt = audioState.dueAt == null ? '' : String(audioState.dueAt);
    $('audio-status').closest('.audio-line').classList.toggle('playing', phase === 'playing');
    $('audio-icon').textContent = phase === 'playing' ? '◉' : phase === 'muted' ? '○' : '◉';
    syncAudioTelemetry();
  }
  function clearHighlight() {
    document.querySelectorAll('.reading-now').forEach(el => el.classList.remove('reading-now'));
  }
  function stopAudio() {
    if(['waiting','loading','playing'].includes(audioState.phase))recordAudioEvent('cancel',{text:audioState.text,phase:audioState.phase});
    audioEpoch++;
    clearTimeout(narrationTimer);
    clearTimeout(gapTimer);
    clearInterval(countdownTimer);
    cancelAnimationFrame(animationFrame);
    narrationTimer = gapTimer = countdownTimer = animationFrame = undefined;
    player.onended = player.onerror = player.onplaying = null;
    player.pause();
    try { player.currentTime = 0; } catch (_) {}
    if (activeResolve) { const resolve = activeResolve; activeResolve = null; resolve(false); }
    activePlaybackToken = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    clearHighlight();
    pendingQueue = [];
    audioState = {phase:'idle', engine:null, text:null, dueAt:null, scheduledAt:null, startedAt:null, delayMs:DELAY_MS, playbackRate:PLAYBACK_RATE};
    syncAudioTelemetry();
  }
  function language(el, lang) {
    el.lang = lang;
    el.dir = lang === 'he' ? 'rtl' : 'ltr';
  }
  function text(el, value, lang) {
    el.replaceChildren();
    delete el.dataset.speech;
    if (!value) return;
    if (lang) language(el, lang);
    if (lang !== 'en') { el.textContent = value; return; }
    el.dataset.speech = value;
    let wordIndex = 0;
    for (const part of value.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) el.append(document.createTextNode(part));
      else {
        const span = document.createElement('span');
        span.className = 'word'; span.dataset.wordIndex = String(wordIndex++); span.textContent = part;
        el.append(span);
      }
    }
  }
  function sentence(el, value, lang) {
    text(el, value, lang);
    el.classList.toggle('long', (value?.length || 0) > 62);
    el.classList.toggle('very-long', (value?.length || 0) > 94);
  }
  function normalized(value) { return String(value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}']/gu, ''); }
  function highlightWords(value, words, token) {
    const targets = [...document.querySelectorAll('[data-speech]')].filter(el => el.dataset.speech === value && !el.closest('[hidden]'));
    if (!targets.length || !words?.length) return;
    const domWords = [...targets[0].querySelectorAll('.word')];
    let cursor = 0;
    const boundaries = words.map(word => {
      const wanted = String(word.text).split(/\s+/).map(normalized).filter(Boolean);
      const indices = [];
      for (const part of wanted) {
        let match = domWords.findIndex((el, i) => i >= cursor && normalized(el.textContent) === part);
        if (match < 0) match = cursor < domWords.length ? cursor : -1;
        if (match >= 0) { indices.push(match); cursor = match + 1; }
      }
      return {start:Number(word.start), end:Number(word.end), indices};
    });
    let previous = -1;
    const tick = () => {
      if (!current(token) || player.paused) { clearHighlight(); return; }
      const found = boundaries.findIndex(w => player.currentTime >= w.start && player.currentTime < w.end);
      if (found !== previous) {
        clearHighlight();
        if (found >= 0) for (const target of targets) for (const n of boundaries[found].indices) target.querySelector('[data-word-index="' + n + '"]')?.classList.add('reading-now');
        previous = found;
      }
      animationFrame = requestAnimationFrame(tick);
    };
    tick();
  }
  function clipFor(value) { return manifest?.clips?.[value]; }
  function clipUrl(clip) { return new URL(clip.src || ('audio/' + clip.file), location.href).href; }

  // One persistent media element is primed by the teacher's first key press or tap.
  // The priming audio is muted; the actual words still wait a full four seconds.
  function primeAudio() {
    if (!ready || controllerMode) return;
    const value = slide()?.englishToSpeak?.[0] || 'wake up';
    const clip = clipFor(value);
    if (!clip) return;
    const token = audioEpoch;
    player.src = clipUrl(clip);
    player.playbackRate = PLAYBACK_RATE;
    player.preservesPitch = true;
    player.muted = true;
    const priming = player.play();
    if (priming && typeof priming.then === 'function') priming.then(() => {
      if (token !== audioEpoch || activePlaybackToken != null) return;
      player.pause();
      try { player.currentTime = 0; } catch (_) {}
      player.muted = false;
    }).catch(() => { if (token === audioEpoch && activePlaybackToken == null) player.muted = false; });
    else { player.pause(); player.muted = false; }
  }
  function preloadEnglish(values) {
    preloaders = values.slice(0, 3).map(value => {
      const clip = clipFor(value);
      if (!clip) return null;
      const media = new Audio(); media.preload = 'auto'; media.src = clipUrl(clip); return media;
    }).filter(Boolean);
  }
  function playRecorded(value, token) {
    const clip = clipFor(value);
    if (!clip || !current(token)) return Promise.resolve(false);
    return new Promise(resolve => {
      activeResolve = resolve;
      activePlaybackToken = token;
      const done = success => {
        if (activeResolve === resolve) activeResolve = null;
        if (activePlaybackToken === token) activePlaybackToken = null;
        if (token === audioEpoch) {
          player.onended = player.onerror = player.onplaying = null;
          cancelAnimationFrame(animationFrame);
          clearHighlight();
        }
        resolve(success);
      };
      player.src = clipUrl(clip);
      player.preload = 'auto';
      player.playbackRate = PLAYBACK_RATE;
      player.defaultPlaybackRate = PLAYBACK_RATE;
      player.preservesPitch = true;
      player.muted = false;
      player.volume = 1;
      player.onplaying = () => {
        if (!current(token)) return;
        setAudioState('playing', 'מקריא באנגלית…', {engine:'recorded', text:value, startedAt:performance.now()});
        highlightWords(value, clip.words, token);
      };
      player.onended = () => done(current(token));
      player.onerror = () => done(false);
      const playing = player.play();
      if (playing && typeof playing.catch === 'function') playing.catch(() => done(false));
    });
  }
  function playFallback(value, token) {
    if (!current(token) || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return Promise.resolve(false);
    return new Promise(resolve => {
      activeResolve = resolve;
      const utterance = new SpeechSynthesisUtterance(value);
      utterance.lang = 'en-US'; utterance.rate = PLAYBACK_RATE; utterance.pitch = 1;
      const voices = speechSynthesis.getVoices().filter(voice => /^en(?:-|_)/i.test(voice.lang));
      utterance.voice = voices.find(voice => /natural|neural|google|samantha|aria|jenny|brian/i.test(voice.name)) || voices[0] || null;
      const done = success => { if (activeResolve === resolve) activeResolve = null; resolve(success); };
      utterance.onstart = () => { if (current(token)) setAudioState('playing', 'מקריא באנגלית בקול הדפדפן…', {engine:'browser', text:value, startedAt:performance.now()}); };
      utterance.onend = () => done(current(token));
      utterance.onerror = () => done(false);
      try { speechSynthesis.speak(utterance); } catch (_) { done(false); }
    });
  }
  function shortGap(token) {
    return new Promise(resolve => {
      activeResolve = resolve;
      gapTimer = setTimeout(() => { if (activeResolve === resolve) activeResolve = null; resolve(current(token)); }, 350);
    });
  }
  async function narrate(values, token) {
    if (!current(token)) return;
    for (let n = 0; n < values.length; n++) {
      if (!current(token)) return;
      pendingQueue = values.slice(n);
      setAudioState('loading', 'מכין הקראה…', {text:values[n]});
      let played = await playRecorded(values[n], token);
      if (!current(token)) return;
      if (!played) played = await playFallback(values[n], token);
      if (!current(token)) return;
      if (!played) { setAudioState('error', 'השמע לא התחיל. לחצו על הקראה שוב בתפריט.', {engine:null}); return; }
      if (n < values.length - 1 && !await shortGap(token)) return;
    }
    if (current(token)) { pendingQueue=[];clearHighlight();recordAudioEvent('complete');setAudioState('done', 'ההקראה הושלמה. ממשיכים בחץ למטה.', {text:null}); }
  }
  function scheduleAudio() {
    const values = slide()?.englishToSpeak || [];
    if (controllerMode) return;
    if (!started) { setAudioState('ready', 'לחצו על חץ למטה כדי להתחיל עם הקראה.'); return; }
    if (muted) { setAudioState('muted', 'ההקראה מושתקת.'); return; }
    if (!values.length) { setAudioState('silent', 'זמן לחשוב ולתרגם בעצמכם.'); return; }
    const token = audioEpoch;
    const scheduledAt = performance.now(), dueAt = scheduledAt + DELAY_MS;
    pendingQueue = [...values];
    setAudioState('waiting', 'הקראה בעוד 4 שניות…', {scheduledAt,dueAt,text:null,engine:null});
    recordAudioEvent('schedule',{scheduledAt,dueAt,delayMs:DELAY_MS,texts:[...values]});
    preloadEnglish(values);
    countdownTimer = setInterval(() => {
      if (!current(token)) return;
      const remaining = Math.max(1, Math.ceil((dueAt - performance.now()) / 1000));
      $('audio-status').textContent = 'הקראה בעוד ' + remaining + (remaining === 1 ? ' שנייה…' : ' שניות…');
    }, 150);
    narrationTimer = setTimeout(() => {
      clearInterval(countdownTimer); countdownTimer = undefined;
      if (current(token)) narrate(values, token);
    }, DELAY_MS);
  }
  function row(en, he, emphasis, className) {
    const element = document.createElement('div'); element.className = className + (emphasis ? ' emphasis' : '');
    const english = document.createElement('p'); english.className = 'en'; text(english, en, 'en');
    const hebrew = document.createElement('p'); hebrew.className = 'he'; text(hebrew, he || '', 'he');
    element.append(english, hebrew); return element;
  }
  function readHash() {
    const parsed = Number(new URLSearchParams(location.hash.replace(/^#/, '')).get('slide'));
    index = Number.isFinite(parsed) && parsed >= 1 ? Math.min(data.slides.length - 1, Math.floor(parsed) - 1) : 0;
  }
  function writeHash() { history.replaceState(null, '', '#slide=' + (index + 1)); }
  function updateMenu() {
    $('menu-description').textContent = data.slides.length + ' שקפים · ' + data.tasks.length + ' משפטים · ' + data.metadata.durationMinutes + ' דקות';
    $('play').textContent = muted ? 'הפעלת ההקראה' : 'השתקת ההקראה';
    $('play').setAttribute('aria-pressed', String(muted));
    $('audio-icon').setAttribute('aria-label',muted ? 'הפעלת ההקראה' : 'השתקת ההקראה');
    $('audio-icon').setAttribute('aria-pressed',String(muted));
    $('section-picker').replaceChildren(...sections().map(section => {
      const button = document.createElement('button'); button.type = 'button';
      button.className = slide()?.section === section.id ? 'active' : '';
      const name = document.createElement('span'); name.textContent = section.titleHe;
      const number = document.createElement('small'); number.textContent = section.minutes + ' דקות';
      button.append(name,number);
      button.addEventListener('click', () => { closeMenu(false); goTo(section.slideStart - 1); });
      return button;
    }));
  }
  function render() {
    if (!ready) return;
    stopAudio();
    const s = slide(), section = sections().find(value => value.id === s.section);
    $('lesson').dataset.slide = String(s.number);
    $('slide-card').dataset.stage = s.stage;
    $('slide-card').dataset.task = s.taskId == null ? '' : String(s.taskId);
    $('section-label').textContent = section?.titleHe || s.titleHe;
    $('section-time').textContent = section ? section.minutes + ' דקות לחלק זה' : '';
    $('stage-label').textContent = {intro:'פתיחה',vocab:'ביטויים',prompt:'משפט',hint:'רמז',answer:'משפט ותרגום',closing:'סיום'}[s.stage] || '';
    $('level').hidden = !s.level;
    $('level').textContent = s.levelLabelHe || '';
    $('level').className = 'level-badge ' + (s.level || '');
    $('instruction').textContent = s.taskId ? (s.direction === 'he-en' ? 'מעברית לאנגלית' : 'מאנגלית לעברית') : s.titleHe;
    $('task-count').textContent = s.taskId ? 'משפט ' + s.taskId + ' מתוך ' + data.tasks.length : '';
    for (const id of ['task-panel','intro-panel','vocab-panel','closing-panel']) $(id).hidden = true;
    if (s.taskId) {
      $('task-panel').hidden = false;
      sentence($('source-text'), s.sourceText, s.sourceLang);
      $('think-panel').hidden = s.stage !== 'prompt';
      $('think-text').textContent = s.section === 'application' ? 'נסו לבד. קחו זמן לכתוב ולבדוק.' : 'נסו בעצמכם לפני החשיפה.';
      $('hint-panel').hidden = s.stage !== 'hint';
      $('answer-panel').hidden = s.stage !== 'answer';
      text($('hint-en'), s.hintEn, 'en'); text($('hint-he'), s.hintHe, 'he');
      $('hint-he').hidden = !s.hintHe; $('hint-separator').hidden = !s.hintHe;
      sentence($('answer-text'), s.answerText, s.answerLang);
    } else if (s.stage === 'intro') {
      $('intro-panel').hidden = false;
      $('intro-rows').replaceChildren(...s.rows.map(value => row(value.en,value.he,value.emphasis,'expression-row')));
      $('intro-note').textContent = s.noteHe;
      $('intro-instruction').textContent = s.instructionHe;
    } else if (s.stage === 'vocab') {
      $('vocab-panel').hidden = false;
      $('vocab-rows').replaceChildren(...s.rows.map(value => row(value.en,value.he,false,'vocab-row')));
      $('vocab-instruction').textContent = s.instructionHe;
    } else if (s.stage === 'closing') {
      $('closing-panel').hidden = false;
      $('closing-instruction').textContent = s.instructionHe;
      $('closing-note').textContent = s.noteHe;
      $('checklist').replaceChildren(...s.checklistHe.map(value => { const li = document.createElement('li'); li.textContent = value; return li; }));
    }
    const nextSlide = data.slides[index + 1];
    $('next-label').textContent = !started ? 'תחילת השיעור' : !nextSlide ? 'סיימנו את השיעור' : nextSlide.stage === 'hint' ? 'חשיפת הרמז' : nextSlide.stage === 'answer' ? 'חשיפת התרגום' : 'המשך';
    $('next').disabled = started && !nextSlide;
    $('prev').disabled = index === 0;
    $('counter').textContent = s.number + ' / ' + data.slides.length;
    $('progress-fill').style.width = (s.number / data.slides.length * 100) + '%';
    $('progress').setAttribute('aria-valuenow',String(s.number));
    $('progress').setAttribute('aria-valuemax',String(data.slides.length));
    $('keyboard-help').lastChild.textContent = started ? ' כל לחיצה חושפת את השלב הבא' : ' מתחילים וממשיכים באותו מקש';
    $('lesson').setAttribute('aria-busy','false');
    renderedAt=performance.now();lastRenderedSlide=s.number;
    writeHash(); updateMenu(); scheduleAudio();
    document.dispatchEvent(new CustomEvent('grade7-lesson-step',{detail:{slide:s.number,task:s.taskId,stage:s.stage,total:data.slides.length}}));
  }
  function startLesson() {
    if (!ready || controllerMode) return;
    started = true; render(); primeAudio();
  }
  function goTo(nextIndex) {
    if (!ready || controllerMode) return;
    index = Math.max(0,Math.min(data.slides.length - 1,nextIndex));
    render(); window.scrollTo({top:0,behavior:'instant'});
  }
  function next() {
    if (!ready || controllerMode) return;
    if ($('menu').open) closeMenu(false);
    if (!started) { startLesson(); return; }
    if (index < data.slides.length - 1) goTo(index + 1);
  }
  function previous() {
    if (!ready || controllerMode) return;
    if ($('menu').open) closeMenu(false);
    if (index > 0) goTo(index - 1);
  }
  function repeatAudio() {
    if (!ready || controllerMode) return;
    closeMenu(false); muted = false;
    if (!started) startLesson();
    else { render(); primeAudio(); }
  }
  function toggleAudio() {
    if (!ready || controllerMode) return;
    muted = !muted; closeMenu(false);
    if (!started && !muted) startLesson();
    else { render(); if(!muted)primeAudio(); }
  }
  function closeMenu(reschedule = true) {
    if ($('menu').open) $('menu').close();
    $('lesson').focus({preventScroll:true});
    if (reschedule && ready) { stopAudio(); scheduleAudio(); }
  }
  function openMenu() {
    if (!ready) return;
    stopAudio(); setAudioState('paused','ההקראה תמשיך לאחר סגירת התפריט.');
    updateMenu(); $('menu').showModal();
  }
  window.next = next; window.prev = previous; window.toggleAudio = toggleAudio;
  window.grade7Lesson = Object.freeze({
    get state() { return {ready,slide:index+1,total:data?.slides.length || 120,taskId:slide()?.taskId,stage:slide()?.stage,started,muted,controllerMode,renderedAt,scheduledAt:audioState.scheduledAt,actualAudioStartAt:audioState.startedAt,delayMs:DELAY_MS,playbackRate:PLAYBACK_RATE,currentText:audioState.text,pendingQueue:[...pendingQueue],events:audioEvents.map(event=>({...event,texts:event.texts?[...event.texts]:undefined})),englishToSpeak:[...(slide()?.englishToSpeak || [])],audio:{...audioState,mediaPlaybackRate:player.playbackRate,mediaCurrentTime:player.currentTime},recordingsAvailable:Object.keys(manifest?.clips || {}).length}; }
  });
  $('next').addEventListener('click',next);
  $('prev').addEventListener('click',previous);
  $('menu-open').addEventListener('click',openMenu);
  $('menu-close').addEventListener('click',() => closeMenu());
  $('menu').addEventListener('cancel', event => { event.preventDefault(); closeMenu(); });
  $('menu').addEventListener('click',event => { if(event.target === $('menu')) { const r=$('menu').getBoundingClientRect(); if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeMenu(); } });
  $('repeat-audio').addEventListener('click',repeatAudio);
  $('play').addEventListener('click',toggleAudio);
  $('audio-icon').addEventListener('click',toggleAudio);
  $('restart').addEventListener('click',() => { closeMenu(false); index=0; render(); if(started)primeAudio(); });
  $('copy-link').addEventListener('click',async () => { try { await navigator.clipboard.writeText(location.href); showToast('הקישור הועתק.'); } catch (_) { showToast('אפשר להעתיק את כתובת העמוד משורת הכתובת.'); } });
  $('fullscreen').addEventListener('click',async () => { closeMenu(); try { if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen(); } catch (_) {showToast('אפשר להפעיל מסך מלא מתפריט הדפדפן.');} });
  document.addEventListener('keydown',event => {
    if(controllerMode||event.ctrlKey||event.altKey||event.metaKey||!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault(); event.stopImmediatePropagation();
    if(event.repeat)return;
    const shadow = document.getElementById('teachers-qr-remote-host')?.shadowRoot;
    if(shadow&&!shadow.getElementById('overlay')?.hidden)shadow.getElementById('close')?.click();
    if(event.key==='ArrowDown')next();else previous();
  },true);
  window.addEventListener('hashchange',() => { if(ready){readHash();render();window.scrollTo({top:0,behavior:'instant'});} });
  window.addEventListener('pagehide',stopAudio);
  document.addEventListener('visibilitychange',() => {
    if(!ready||controllerMode)return;
    if(document.hidden){stopAudio();setAudioState('paused','ההקראה מושהית.');}
    else if(!$('menu').open){stopAudio();scheduleAudio();}
  });
  $('lesson').addEventListener('touchstart',event => {touchStart=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;},{passive:true});
  $('lesson').addEventListener('touchend',event => {
    if(!touchStart||event.changedTouches.length!==1)return;
    const dx=event.changedTouches[0].clientX-touchStart.x,dy=event.changedTouches[0].clientY-touchStart.y;touchStart=null;
    if(Math.abs(dy)>=65&&Math.abs(dy)>Math.abs(dx)*1.3){if(dy<0)next();else previous();}
  },{passive:true});
  $('lesson').addEventListener('touchcancel',()=>{touchStart=null;},{passive:true});

  // The optional shared QR remote is loaded only on request; it retains the
  // established explicit approval on the computer and never interrupts the deck.
  function loadPhoneRemote() {
    if(remotePromise)return remotePromise;
    remotePromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='../../shared/phone-remote/remote.js';script.dataset.teacherPhoneRemote='shared';
      script.onload=()=>{
        const shadow=document.getElementById('teachers-qr-remote-host')?.shadowRoot;
        if(!shadow){reject(new Error('Phone remote did not initialize'));return;}
        if(!controllerMode){const style=document.createElement('style');style.textContent='#launch{display:none!important}';shadow.append(style);}
        resolve(shadow);
      };
      script.onerror=()=>{remotePromise=null;reject(new Error('Phone remote could not load'));};
      document.body.append(script);
    });
    return remotePromise;
  }
  $('phone-remote').addEventListener('click',async ()=>{
    closeMenu(false);primeAudio();
    try{const shadow=await loadPhoneRemote();shadow.getElementById('launch').click();}
    catch(_){showToast('שלט הטלפון אינו זמין כרגע. אפשר להמשיך בחץ למטה.');}
  });
  if(controllerMode)loadPhoneRemote().catch(()=>{document.body.classList.remove('controller-mode');showToast('לא ניתן לטעון את שלט הטלפון. נסו לרענן.');});

  Promise.all([
    fetch('lesson.json?v=' + ASSET_VERSION).then(response=>{if(!response.ok)throw new Error('Lesson data unavailable');return response.json();}),
    fetch('audio/narration.json?v=' + ASSET_VERSION).then(response=>{if(!response.ok)throw new Error('Recorded audio unavailable');return response.json();}).catch(()=>({clips:{}}))
  ]).then(([lesson,audio])=>{
    if(!Array.isArray(lesson.slides)||lesson.slides.length!==120||lesson.metadata.slideCount!==lesson.slides.length||lesson.slides.some((s,n)=>s.number!==n+1))throw new Error('Incomplete slide sequence');
    if(!Array.isArray(lesson.tasks)||lesson.tasks.length!==44||lesson.metadata.taskCount!==lesson.tasks.length)throw new Error('Incomplete task sequence');
    data=lesson;manifest=audio;ready=true;readHash();render();
    if(!controllerMode)$('lesson').focus({preventScroll:true});
  }).catch(error=>{
    console.error(error);$('load-error').hidden=false;$('instruction').textContent='השיעור לא נטען';
    $('next').disabled=true;$('lesson').setAttribute('aria-busy','false');
    setAudioState('error','רעננו את העמוד כדי לנסות שוב.');
  });
})();
