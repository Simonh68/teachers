/* Optional classroom features for Teachers Deck Standard.
   Navigation, fitting, swipe and progress remain owned by standard.js.
   Local lessons supply only semantic slides, media and recorded-audio data. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root.hasAttribute('data-classroom-lesson')) return;
  const controllerMode = !root.hasAttribute('data-phone-remote-disabled') && new URLSearchParams(location.search).has('teacherRemote');
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch (_) { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (_) {} }
  };
  const DELAY = Math.max(0, Number(root.dataset.audioDelay || 4000));
  const speeds = [.5, .7, .75, 1, 1.25, 1.5];
  const savedSpeed = Number(storage.get('teachers:classroom:audio-speed'));
  let speed = speeds.includes(savedSpeed) ? savedSpeed : .7;
  let active = null, epoch = 0, unlocked = false, muted = false;
  let manifest = null, manifestError = false, phase = 'idle', queue = [], position = 0;
  let timer = 0, countdown = 0, raf = 0, gap = 0, renderedAt = 0, dueAt = 0;
  let currentKey = '', remoteOverlay = null, remoteObserver = null, overlayWasOpen = false;
  let segmentStart = 0, segmentEnd = Infinity, segmentFinished = false, segmentFrame = 0;
  let metadataCancel = null;
  const events = [];
  const player = $('[data-lesson-audio]') || document.createElement('audio');
  if (!player.isConnected) { player.hidden = true; player.dataset.lessonAudio = ''; document.body.append(player); }
  player.preload = 'auto'; player.preservesPitch = true; player.playbackRate = speed;
  const silentWav = 'data:audio/wav;base64,UklGRgQCAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YeABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

  function log(kind, extra = {}) {
    events.push({kind, at: performance.now(), slide: active?.id || '', epoch, ...extra});
    if (events.length > 80) events.shift();
  }
  function tell(value, nextPhase = phase) {
    phase = nextPhase;
    const el = $('[data-lesson-audio-status]');
    if (el) { el.textContent = value; el.dataset.phase = phase; }
    player.dataset.phase = phase; player.dataset.audioKey = currentKey;
    player.dataset.audioDueAt = String(dueAt); player.dataset.audioDelayMs = String(DELAY);
    player.dataset.playbackRate = String(speed);
    const playing = ['waiting', 'loading', 'playing', 'gap'].includes(phase);
    $$('[data-lesson-play]').forEach(button => {
      button.textContent = playing ? 'Pause audio' : phase === 'paused' ? 'Resume audio' : 'Play audio';
      button.setAttribute('aria-pressed', String(playing));
      button.disabled = controllerMode || !audioKeys(active).length || Boolean(active?.dataset.youtubeId);
    });
    $$('[data-lesson-replay]').forEach(button => { button.disabled = controllerMode || !audioKeys(active).length; });
    $$('[data-lesson-mute]').forEach(button => {
      button.textContent = muted ? 'Audio off' : 'Audio on';
      button.setAttribute('aria-pressed', String(!muted));
    });
  }
  function clearMarks() { $$('.lesson-speaking').forEach(el => el.classList.remove('lesson-speaking')); }
  function clearTimers() {
    clearTimeout(timer); clearTimeout(gap); clearInterval(countdown); cancelAnimationFrame(raf); cancelAnimationFrame(segmentFrame);
    timer = gap = countdown = raf = segmentFrame = 0;
  }
  function stopAudio(reason = 'stop') {
    if (['waiting', 'loading', 'playing', 'gap', 'paused'].includes(phase)) log('cancel', {reason, key: currentKey});
    epoch++; clearTimers(); metadataCancel?.(); metadataCancel = null; player.pause();
    player.onended = player.onerror = player.onplaying = null;
    try { player.currentTime = 0; } catch (_) {}
    queue = []; position = 0; currentKey = ''; dueAt = 0; clearMarks();
    tell('', 'idle');
  }
  function blocked() {
    return controllerMode || document.hidden || Boolean($('dialog[open]')) || Boolean(remoteOverlay && !remoteOverlay.hidden);
  }
  function audioKeys(slide) {
    if (!slide) return [];
    if (slide.dataset.audioKeys) {
      try { const result = JSON.parse(slide.dataset.audioKeys); return Array.isArray(result) ? result.filter(x => typeof x === 'string' && x.trim()) : []; }
      catch (_) { return []; }
    }
    return slide.dataset.audioKey ? [slide.dataset.audioKey] : slide.dataset.audioText ? [slide.dataset.audioText] : [];
  }
  function normalize(value) { return String(value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); }
  function prepareWords() {
    $$('[data-narrate]').forEach(el => {
      if (el.querySelector('[data-word-index]')) return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      let index = 0;
      nodes.forEach(node => {
        if (node.parentElement.closest('script,style,[aria-hidden="true"]')) return;
        const fragment = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(word => {
          if (!word || /^\s+$/.test(word)) { fragment.append(document.createTextNode(word)); return; }
          const span = document.createElement('span'); span.dataset.wordIndex = String(index++); span.textContent = word; fragment.append(span);
        });
        node.replaceWith(fragment);
      });
    });
  }
  function highlight(key, clip, token) {
    const regions = [...active.querySelectorAll('[data-narrate]')].filter(el => el.dataset.narrate === key);
    if (!regions.length || !Array.isArray(clip.words)) return;
    const matches = regions.map(region => {
      const words = [...region.querySelectorAll('[data-word-index]')]; let cursor = 0;
      return clip.words.map(boundary => {
        const indices = [];
        String(boundary.text || '').split(/\s+/).forEach(part => {
          const wanted = normalize(part); if (!wanted) return;
          // Spoken "blank" may represent a printed underline. Never shift later words.
          let found = words.findIndex((word, i) => i >= cursor && normalize(word.textContent) === wanted);
          if (found < 0 && wanted === 'blank') found = words.findIndex((word, i) => i >= cursor && /^[_…\.]+$/.test(word.textContent));
          if (found >= 0) { indices.push(words[found]); cursor = found + 1; }
        });
        return {start: Number(boundary.start), end: Number(boundary.end), words: indices};
      });
    });
    let last = -2;
    const tick = () => {
      if (token !== epoch || phase !== 'playing' || player.paused || blocked()) { clearMarks(); return; }
      const time = player.currentTime - segmentStart;
      const index = clip.words.findIndex(word => time >= Number(word.start) && time < Number(word.end));
      if (index !== last) { clearMarks(); matches.forEach(group => group[index]?.words.forEach(word => word.classList.add('lesson-speaking'))); last = index; }
      raf = requestAnimationFrame(tick);
    };
    tick();
  }
  function clipURL(clip) { return new URL(clip.src || ('audio/' + clip.file), location.href).href; }
  function valid(token) { return token === epoch && active && unlocked && !muted && !blocked(); }
  async function prepareMedia(clip, token) {
    const url = clipURL(clip);
    if (player.src !== url) { player.src = url; player.load(); }
    if (player.readyState < 1) await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => finish(Error('Audio metadata timed out')), 15000);
      const success = () => finish();
      const failure = () => finish(Error('Audio could not load'));
      const finish = error => {
        clearTimeout(timeout); player.removeEventListener('loadedmetadata', success); player.removeEventListener('error', failure);
        metadataCancel = null; error ? reject(error) : resolve();
      };
      metadataCancel = () => finish(Error('Cancelled'));
      player.addEventListener('loadedmetadata', success, {once: true}); player.addEventListener('error', failure, {once: true});
    });
    if (!valid(token)) return false;
    player.currentTime = segmentStart;
    return true;
  }
  function finishSegment(token) {
    if (!valid(token) || segmentFinished) return;
    segmentFinished = true; player.pause(); clearMarks(); cancelAnimationFrame(raf); cancelAnimationFrame(segmentFrame);
    if (++position < queue.length) { tell('Next phrase…', 'gap'); gap = setTimeout(() => playClip(token), 200); }
    else { tell('Listen again or continue with ↓.', 'ended'); log('ended', {key: currentKey}); }
  }
  function watchSegment(token) {
    if (!valid(token) || phase !== 'playing' || player.paused) return;
    if (player.currentTime >= segmentEnd) { finishSegment(token); return; }
    segmentFrame = requestAnimationFrame(() => watchSegment(token));
  }
  async function playClip(token) {
    if (!valid(token)) return;
    const key = queue[position], clip = manifest?.clips?.[key];
    if (!clip || !(clip.src || clip.file)) { tell('This recording is unavailable. You can continue with ↓.', 'error'); log('missing', {key}); return; }
    currentKey = key; tell('Loading audio…', 'loading');
    player.pause(); player.playbackRate = speed; player.preservesPitch = true; player.muted = false;
    segmentStart = Math.max(0, Number(clip.start) || 0);
    segmentEnd = Number.isFinite(Number(clip.end)) ? Number(clip.end) : segmentStart + Number(clip.duration || Infinity);
    segmentFinished = false;
    player.onended = () => finishSegment(token);
    player.onerror = () => { if (valid(token)) { clearTimers(); clearMarks(); tell('Audio could not load. Use Play audio to retry.', 'error'); log('error', {key}); } };
    try {
      if (!await prepareMedia(clip, token)) return;
      await player.play();
      if (!valid(token)) { player.pause(); return; }
      tell('Listening', 'playing'); log('playing', {key, playbackRate: player.playbackRate, delay: performance.now() - renderedAt});
      highlight(key, clip, token);
      watchSegment(token);
    } catch (error) {
      if (!valid(token)) return;
      clearMarks(); tell('Press Play audio to allow sound in this browser.', 'blocked'); log('blocked', {key, message: error.name});
    }
  }
  function scheduleAudio(fresh = false) {
    if (!active || active.dataset.youtubeId || controllerMode) { tell('', 'idle'); return; }
    const keys = audioKeys(active);
    if (!keys.length) { tell('Discuss, then continue with ↓.', 'idle'); return; }
    if (muted) { tell('Audio is off.', 'muted'); return; }
    if (blocked()) return;
    if (!unlocked) { tell('Press ↓ to begin with sound.', 'ready'); return; }
    if (!manifest) { tell(manifestError ? 'Recorded audio is unavailable. The lesson still works.' : 'Preparing audio…', manifestError ? 'error' : 'loading'); return; }
    clearTimers(); queue = keys; position = 0; currentKey = '';
    const token = epoch; dueAt = (fresh ? performance.now() : renderedAt) + DELAY;
    const countdownText = () => {
      if (!valid(token)) return;
      const seconds = Math.max(1, Math.ceil((dueAt - performance.now()) / 1000));
      tell('Audio in ' + seconds + (seconds === 1 ? ' second…' : ' seconds…'), 'waiting');
    };
    countdownText(); countdown = setInterval(countdownText, 250);
    log('scheduled', {keys, dueAt});
    timer = setTimeout(() => { clearInterval(countdown); countdown = 0; if (valid(token)) playClip(token); }, Math.max(0, dueAt - performance.now()));
  }
  function unlock() {
    if (unlocked || controllerMode) return;
    unlocked = true;
    // Prime the same media element within the trusted gesture; no spoken content.
    const firstClip = Object.values(manifest?.clips || {})[0];
    const primeURL = firstClip ? clipURL(firstClip) : silentWav;
    if (player.src !== primeURL) player.src = primeURL;
    player.muted = true;
    try { const promise = player.play(); promise?.then(() => { if (!currentKey) player.pause(); player.muted = false; }).catch(() => { player.muted = false; }); }
    catch (_) { player.muted = false; }
    log('unlocked');
  }
  function replay() {
    unlock(); muted = false; stopAudio('replay');
    if (!manifest) { scheduleAudio(true); return; }
    queue = audioKeys(active); position = 0;
    if (queue.length && !blocked()) playClip(epoch);
  }
  async function toggleAudio() {
    unlock();
    if (phase === 'playing') {
      player.pause(); clearTimers(); clearMarks(); tell('Audio paused.', 'paused'); log('paused'); return;
    }
    if (phase === 'waiting' || phase === 'gap' || phase === 'loading') {
      stopAudio('pause'); tell('Audio paused. Play audio starts this slide.', 'paused'); return;
    }
    if (phase === 'paused' && currentKey && queue.length) {
      const token = epoch;
      try { await player.play(); if (valid(token)) { tell('Listening', 'playing'); highlight(currentKey, manifest.clips[currentKey], token); watchSegment(token); } }
      catch (_) { if (valid(token)) tell('Press Play audio to allow sound.', 'blocked'); }
      return;
    }
    replay();
  }

  let ytPromise = null, ytPlayer = null, videoEpoch = 0, videoTimer = 0;
  let videoState = {phase: 'idle', ready: false, retryUsed: false, played: false};
  function videoTell(message, nextPhase) {
    if (nextPhase) videoState.phase = nextPhase;
    active?.querySelectorAll('[data-video-status]').forEach(el => { el.textContent = message; el.dataset.phase = videoState.phase; });
  }
  function youtubeAPI() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (ytPromise) return ytPromise;
    ytPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      const timeout = setTimeout(() => reject(Error('YouTube did not load')), 12000);
      window.onYouTubeIframeAPIReady = () => { clearTimeout(timeout); try { previous?.(); } catch (_) {} resolve(window.YT); };
      if (!document.querySelector('script[data-lesson-youtube]')) {
        const script = document.createElement('script'); script.src = 'https://www.youtube.com/iframe_api'; script.dataset.lessonYoutube = ''; script.async = true;
        script.onerror = () => { clearTimeout(timeout); reject(Error('YouTube is unavailable')); }; document.head.append(script);
      }
    });
    return ytPromise;
  }
  function stopVideo() {
    videoEpoch++; clearTimeout(videoTimer); videoTimer = 0;
    try { ytPlayer?.stopVideo?.(); ytPlayer?.destroy?.(); } catch (_) {}
    ytPlayer = null;
    $$('[data-lesson-video] iframe').forEach(frame => frame.remove());
    videoState = {phase: 'idle', ready: false, retryUsed: false, played: false};
  }
  function playVideo() {
    if (!ytPlayer || !videoState.ready) return;
    try { ytPlayer.playVideo(); videoTell('Starting the video. Keep using ↓ to continue.', 'starting'); }
    catch (_) { videoTell('The video is unavailable here. Use the original video link, or continue with ↓.', 'error'); }
    document.activeElement?.closest?.('[data-lesson-video]')?.blur?.();
  }
  async function startVideo(slide) {
    if (controllerMode || !slide?.dataset.youtubeId || blocked()) return;
    const id = slide.dataset.youtubeId; if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) return;
    const token = videoEpoch, mount = slide.querySelector('[data-lesson-video]');
    if (!mount) return;
    videoTell('Loading the original video…', 'loading');
    slide.querySelectorAll('[data-video-external]').forEach(link => { link.href = 'https://www.youtube.com/watch?v=' + id; link.target = '_blank'; link.rel = 'noopener noreferrer'; });
    try {
      const YT = await youtubeAPI(); if (token !== videoEpoch || active !== slide || blocked()) return;
      const node = document.createElement('div'); node.id = 'lesson-video-' + token; mount.replaceChildren(node);
      ytPlayer = new YT.Player(node, {
        width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com', videoId: id,
        playerVars: {autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, origin: location.origin},
        events: {
          onReady(event) {
            if (token !== videoEpoch || active !== slide) { event.target.destroy(); return; }
            videoState.ready = true;
            const frame = event.target.getIframe(); frame.tabIndex = -1; frame.title = slide.dataset.videoTitle || 'Original lesson video';
            frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture'); frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            frame.style.pointerEvents = 'none'; playVideo();
            videoTimer = setTimeout(() => {
              if (token === videoEpoch && !videoState.played && videoState.phase !== 'error') videoTell('Playback has not started. Press ↓ once to retry; the next ↓ continues. The original video link is also available.', 'blocked');
            }, 6000);
          },
          onStateChange(event) {
            if (token !== videoEpoch || active !== slide) return;
            if (event.data === 1) { clearTimeout(videoTimer); videoState.played = true; videoTell('Watching the original video. Press ↓ when ready to continue.', 'playing'); }
            else if (event.data === 0) videoTell('Video finished. Continue with ↓.', 'ended');
            else if (event.data === 2) videoTell('Video paused. Play video resumes it; ↓ continues.', 'paused');
          },
          onAutoplayBlocked() { if (token === videoEpoch) videoTell('The browser blocked autoplay. Press ↓ once to retry; the next ↓ continues.', 'blocked'); },
          onError(event) { if (token === videoEpoch) videoTell('This video cannot play inside the page (YouTube ' + event.data + '). Open the original video link, or continue with ↓.', 'error'); }
        }
      });
    } catch (_) {
      if (token === videoEpoch && active === slide) videoTell('YouTube did not load here. Open the original video link, or continue with ↓.', 'error');
    }
  }

  function refreshSlide() {
    const next = $('.slide.active:not([hidden])');
    if (next === active) return;
    stopAudio('slide change'); stopVideo(); active = next; renderedAt = performance.now();
    $$('[data-lesson-open-remote]').forEach(button => { button.hidden = !active?.classList.contains('cover'); });
    if (!active) return;
    log('slide'); scheduleAudio();
    if (active.dataset.youtubeId) startVideo(active);
  }
  function overlayChanged() {
    const open = blocked();
    if (open === overlayWasOpen) return;
    overlayWasOpen = open;
    if (open) { stopAudio('dialog or hidden tab'); try { ytPlayer?.pauseVideo?.(); } catch (_) {} }
    else { renderedAt = performance.now(); scheduleAudio(true); }
  }
  function attachRemote() {
    if (root.hasAttribute('data-phone-remote-disabled')) return;
    const remote = $('#teachers-qr-remote-host')?.shadowRoot;
    const overlay = remote?.getElementById('overlay');
    if (!overlay || overlay === remoteOverlay) return;
    remoteObserver?.disconnect(); remoteOverlay = overlay;
    // The shared QR implementation retains pairing/approval and all security checks.
    // Its default floating launcher is redundant with this deck's opening control.
    const launch = remote.getElementById('launch'); if (launch) launch.style.setProperty('display', 'none', 'important');
    remoteObserver = new MutationObserver(overlayChanged); remoteObserver.observe(overlay, {attributes: true, attributeFilter: ['hidden']});
    overlayChanged();
  }
  function resources(open) {
    const dialog = $('[data-lesson-dialog]'); if (!dialog) return;
    if (open) { stopAudio('resources'); dialog.showModal(); overlayChanged(); }
    else { dialog.close(); overlayChanged(); }
  }
  async function copyURL(button) {
    const url = new URL(location.href); url.searchParams.delete('teacherRemote');
    const label = button.textContent;
    try { await navigator.clipboard.writeText(url.href); button.textContent = 'Link copied'; setTimeout(() => { button.textContent = label; }, 2400); }
    catch (_) {
      let field = $('[data-lesson-copy-fallback]');
      if (!field) { field = document.createElement('input'); field.dataset.lessonCopyFallback = ''; field.className = 'lesson-copy-fallback'; field.setAttribute('aria-label', 'Presentation URL to copy'); button.after(field); }
      field.value = url.href; field.readOnly = true; field.focus(); field.select();
    }
  }
  $$('[data-lesson-speed]').forEach(select => {
    if (!select.options.length) speeds.forEach(value => { const option = document.createElement('option'); option.value = String(value); option.textContent = value + '×'; select.append(option); });
    select.value = String(speed);
    select.addEventListener('change', () => {
      const value = Number(select.value); if (!speeds.includes(value)) return;
      speed = value; player.playbackRate = value; player.preservesPitch = true; storage.set('teachers:classroom:audio-speed', String(value));
      $$('[data-lesson-speed]').forEach(other => { other.value = String(value); });
    });
  });
  document.addEventListener('click', event => {
    const el = event.target.closest?.('button,a'); if (!el) return;
    if (el.matches('[data-lesson-play]')) toggleAudio();
    else if (el.matches('[data-lesson-replay]')) replay();
    else if (el.matches('[data-lesson-mute]')) { unlock(); muted = !muted; stopAudio('mute'); scheduleAudio(true); }
    else if (el.matches('[data-lesson-copy]')) copyURL(el);
    else if (el.matches('[data-lesson-open-resources]')) resources(true);
    else if (el.matches('[data-lesson-close]')) resources(false);
    else if (el.closest('[data-lesson-dialog]') && el.matches('a[href^="#slide-"]')) resources(false);
    else if (el.matches('[data-lesson-fullscreen]')) {
      const promise = document.fullscreenElement ? document.exitFullscreen?.() : root.requestFullscreen?.(); promise?.catch(() => {});
    } else if (el.matches('[data-lesson-open-remote]')) { attachRemote(); $('#teachers-qr-remote-host')?.shadowRoot?.getElementById('launch')?.click(); }
    else if (el.matches('[data-lesson-video-play]')) playVideo();
  });
  document.addEventListener('pointerdown', event => {
    if (!event.isTrusted || controllerMode || !event.target.closest?.('[data-step],[data-lesson-play],[data-lesson-replay],[data-lesson-open-remote]')) return;
    unlock();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    const navigation = ['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','PageDown','PageUp','Home','End',' '].includes(event.key);
    if (!navigation) return;
    // Pause navigation behind modal overlays. The standard remains the only navigator.
    if (blocked()) { if (event.key !== ' ' || !event.target.closest?.('button,a')) { event.preventDefault(); event.stopImmediatePropagation(); } return; }
    if (event.isTrusted) unlock();
    if (event.key === 'ArrowDown' && active?.dataset.youtubeId && videoState.phase === 'blocked' && videoState.ready && !videoState.retryUsed) {
      videoState.retryUsed = true; event.preventDefault(); event.stopImmediatePropagation(); playVideo();
    }
  }, true);
  $$('[data-lesson-dialog]').forEach(dialog => {
    dialog.addEventListener('close', overlayChanged);
    dialog.addEventListener('click', event => { if (event.target === dialog) resources(false); });
  });
  new MutationObserver(refreshSlide).observe($('.stage') || document.body, {subtree: true, attributes: true, attributeFilter: ['class','hidden']});
  new MutationObserver(attachRemote).observe(document.body, {childList: true});
  document.addEventListener('visibilitychange', overlayChanged);
  window.addEventListener('pagehide', () => { stopAudio('page exit'); stopVideo(); });
  prepareWords(); attachRemote(); refreshSlide();
  fetch(root.dataset.audioManifest || 'audio/narration.json').then(response => {
    if (!response.ok) throw Error('Audio manifest unavailable'); return response.json();
  }).then(value => {
    if (!value || typeof value.clips !== 'object') throw Error('Invalid manifest'); manifest = value;
    if (!unlocked) { const clip = Object.values(manifest.clips)[0]; if (clip) { player.src = clipURL(clip); player.load(); } }
    if (phase !== 'playing') scheduleAudio();
  })
    .catch(() => { manifestError = true; scheduleAudio(); });
  window.TeacherClassroomLesson = {
    get state() { return {phase, slide: active?.id || '', index: $$('.slide').indexOf(active) + 1, unlocked, muted, speed, delayMs: DELAY, renderedAt, dueAt, currentKey, queue: [...queue], position, audioTime: player.currentTime, paused: player.paused, recordings: Object.keys(manifest?.clips || {}).length, controllerMode, video: {...videoState}, events: events.map(event => ({...event}))}; },
    stop: () => stopAudio('explicit stop'), replay
  };
})();
