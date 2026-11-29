/* Local loading and labels only. Shared/deck owns every navigation action. */
(() => {
  'use strict';
  const version = '20261129-linear';
  const stage = document.querySelector('.stage');
  const topic = document.querySelector('#learning-topic');
  const kindLabel = document.querySelector('#learning-kind');
  const saveNote = document.querySelector('#learning-save-note');
  const next = document.querySelector('#learning-next');
  const nextLabel = document.querySelector('#learning-next-label');
  let observer = null, lastSlide = null;

  function loadSharedEngine() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/teachers/shared/deck/standard.js?v=' + version;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Shared deck unavailable'));
      document.body.append(script);
    });
  }

  function updateLabels(slides) {
    const active = stage.querySelector('.slide.active:not([hidden])');
    if (!active || active === lastSlide) return;
    lastSlide = active;
    const first = active === slides[0];
    const finished = active === slides[slides.length - 1];
    const kind = active.dataset.learningKind || 'lesson';
    topic.textContent = active.dataset.learningTopic || 'לומדים אזרחות';
    topic.title = topic.textContent;
    kindLabel.textContent = finished ? 'סיימת את המסלול' : ({
      beginner: 'לומדים מהבסיס', lesson: 'לימוד', question: 'מנסים לבד', answer: 'תשובה לדוגמה'
    }[kind] || 'לימוד');
    nextLabel.textContent = finished ? 'המסלול הושלם' : kind === 'question' ? 'לתשובה לדוגמה' : 'המשך';
    next.setAttribute('aria-label', finished ? 'המסלול הושלם' : kind === 'question' ? 'לתשובה לדוגמה' : 'המשך לצעד הבא');
    document.body.classList.toggle('is-first-step', first);
    document.body.classList.toggle('is-finished', finished);
    saveNote.hidden = !first;
  }

  function showLoadError() {
    if (observer) observer.disconnect();
    document.body.classList.remove('is-first-step', 'is-finished');
    saveNote.hidden = true;
    topic.textContent = 'המסלול לא נטען';
    kindLabel.textContent = '';
    document.querySelector('#counter').textContent = '—';
    document.querySelectorAll('[data-step]').forEach(button => { button.disabled = true; });
    stage.setAttribute('aria-busy', 'false');
    const message = document.createElement('div');
    message.className = 'civics-loading learning-error';
    message.setAttribute('role', 'alert');
    const title = document.createElement('h1');
    title.textContent = 'לא ניתן לטעון את המסלול כרגע';
    const explanation = document.createElement('p');
    explanation.textContent = 'אפשר לרענן את העמוד ולנסות שוב. המיקום שכבר נשמר יישמר גם בניסיון הבא.';
    const retry = document.createElement('button');
    retry.type = 'button'; retry.textContent = 'רענון המצגת';
    retry.addEventListener('click', () => window.location.reload());
    const back = document.createElement('a');
    back.href = '../#module/civics/external-confirmation'; back.textContent = 'חזרה לאזרחות';
    message.append(title, explanation, retry, back);
    stage.replaceChildren(message);
  }

  fetch('./learn-slides.html?v=' + version, { cache: 'no-cache' }).then(response => {
    if (!response.ok) throw new Error('Learning content unavailable');
    return response.text();
  }).then(async source => {
    const template = document.createElement('template');
    template.innerHTML = source;
    const slides = [...template.content.querySelectorAll('section.slide')];
    if (!slides.length || template.content.querySelector('script,iframe') || slides.some((slide, index) =>
      !slide.querySelector('.frame') || slide.id !== 'slide-' + (index + 1)
    )) throw new Error('Invalid learning content');
    slides.forEach(slide => { slide.hidden = true; slide.classList.remove('active'); });
    stage.replaceChildren(template.content);
    // Restore before the shared engine reads #slide-N. A direct link wins.
    window.CivicsResume?.prepare(slides.length);
    window.CivicsResume?.observe(stage);
    observer = new MutationObserver(() => updateLabels(slides));
    slides.forEach(slide => observer.observe(slide, {
      attributes: true,
      attributeFilter: ['class', 'hidden']
    }));
    await loadSharedEngine();
    updateLabels(slides);
    stage.setAttribute('aria-busy', 'false');
  }).catch(showLoadError);
})();
