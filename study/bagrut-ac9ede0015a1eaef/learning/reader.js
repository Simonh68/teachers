/* Course labels and a device-local bookmark. shared/deck owns navigation. */
(() => {
  'use strict';
  const root = document.documentElement;
  const course = root.dataset.studyCourse;
  const stage = document.querySelector('.stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const topic = document.querySelector('#learning-topic');
  const kind = document.querySelector('#learning-kind');
  const next = document.querySelector('#learning-next');
  const nextLabel = document.querySelector('#learning-next-label');
  const saveNote = document.querySelector('#learning-save-note');
  const key = 'teachers:bagrut-ac9ede0015a1eaef:learning:' + course + ':v1:last-step';
  let observer, lastActive = null, storageAvailable = true;

  function initialSlide() {
    const explicit = location.hash.match(/^#slide-(\d+)$/);
    if (explicit && Number(explicit[1]) >= 1 && Number(explicit[1]) <= slides.length) return Number(explicit[1]);
    try {
      const saved = localStorage.getItem(key);
      const index = slides.findIndex(slide => slide.dataset.studyStep === saved);
      if (index >= 0) return index + 1;
      if (saved !== null) localStorage.removeItem(key);
    } catch (_) { storageAvailable = false; }
    return 1;
  }

  function update() {
    const active = stage.querySelector('.slide.active:not([hidden])');
    if (!active || active === lastActive) return;
    lastActive = active;
    const first = active === slides[0], finished = active === slides[slides.length - 1];
    const type = active.dataset.learningKind;
    topic.textContent = finished ? 'סיום המסלול' : type === 'summary' ? 'סיכום וחזרה' : active.dataset.learningTopic;
    kind.textContent = finished ? 'סיום המסלול' : ({intro:'מתחילים',lesson:'לומדים',example:'דוגמה מוסברת',question:'מנסים לבד',answer:'תשובה לדוגמה',summary:'מסכמים'}[type] || 'לומדים');
    const label = finished ? 'המסלול הושלם' : type === 'question' ? 'לתשובה לדוגמה' : 'המשך';
    nextLabel.textContent = label;
    next.setAttribute('aria-label', label);
    document.body.classList.toggle('is-first-step', first);
    document.body.classList.toggle('is-finished', finished);
    try { localStorage.setItem(key, active.dataset.studyStep); }
    catch (_) { storageAvailable = false; }
    saveNote.textContent = storageAvailable ? 'המקום נשמר אוטומטית בדפדפן הזה. בפעם הבאה ממשיכים מכאן.' : 'הדפדפן אינו מאפשר כרגע שמירת מקום. אפשר לשמור את כתובת השקף כדי לחזור אליו.';
    saveNote.hidden = !first && storageAvailable;
  }

  function loadError() {
    if (observer) observer.disconnect();
    stage.setAttribute('aria-busy', 'false');
    topic.textContent = 'אפשר להמשיך לקרוא בגרסה המלאה';
    kind.textContent = '';
    document.querySelector('#counter').textContent = '—';
    document.querySelectorAll('[data-step]').forEach(button => { button.disabled = true; });
    const message = document.createElement('div');
    message.className = 'civics-loading';
    message.setAttribute('role', 'alert');
    const heading = document.createElement('h1');
    heading.textContent = 'הדפדוף לא נטען כרגע';
    const text = document.createElement('p');
    text.textContent = 'כל המקורות, ההסברים והתרגילים זמינים גם בעמוד קריאה אחד בתוך האתר.';
    const link = document.createElement('a');
    link.href = './notes.html';
    link.textContent = 'פתיחת חומר הלימוד המלא';
    message.append(heading, text, link);
    stage.replaceChildren(message);
  }

  if (!/^(thought|bible|torah|literature)$/.test(course || '') || !slides.length) { loadError(); return; }
  const number = initialSlide();
  try { history.replaceState(history.state, '', '#slide-' + number); }
  catch (_) { location.hash = '#slide-' + number; }
  observer = new MutationObserver(update);
  slides.forEach(slide => observer.observe(slide, {attributes:true,attributeFilter:['class','hidden']}));
  const script = document.createElement('script');
  script.src = '/teachers/shared/deck/standard.js?v=20261130-local-learning';
  script.onload = () => {
    if (!stage.querySelector('.slide.active:not([hidden])')) { loadError(); return; }
    document.querySelector('#reader-loading')?.remove();
    update();
    stage.setAttribute('aria-busy', 'false');
  };
  script.onerror = loadError;
  document.body.append(script);
})();
