(() => {
  'use strict';
  const host = document.getElementById('haifa-pairs');
  if (!host || host.querySelector('dialog')) return;

  const row = (role, title, detail, action) => `
    <section class="tp-row" aria-labelledby="tp-${role}">
      <div><h3 id="tp-${role}">${title}</h3><p>${detail}</p></div>
      <div class="tp-actions">
        <button type="button" data-open="${role}" aria-label="פתיחת קישור ${title} בחלון חדש">${action}</button>
        <button type="button" data-copy="${role}" class="tp-key">העתקת קישור ${title}</button>
      </div>
    </section>`;

  host.dir = 'rtl';
  host.lang = 'he';
  host.innerHTML = `
    <div class="tp-bar">
      <button type="button" id="tp-create" class="tp-key" aria-haspopup="dialog" aria-controls="tp-dialog" title="יצירת זוג קישורים למורה ולתלמידים"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4m8.4 0a6 6 0 0 0 0-8.4M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14"/></svg>שידור לכיתה</button>
      <button type="button" id="tp-last" hidden aria-haspopup="dialog" aria-controls="tp-dialog">הזוג האחרון</button>
    </div>
    <dialog id="tp-dialog" aria-labelledby="tp-title" aria-describedby="tp-description">
      <div class="tp-head">
        <div><span lang="en" dir="ltr">Maccabi Haifa v Beitar Jerusalem · <bdi dir="rtl" lang="he">כיתה ז׳</bdi></span><h2 id="tp-title">שידור לכיתה</h2><b id="tp-room" hidden></b></div>
        <button type="button" id="tp-close" aria-label="סגירה" autofocus>×</button>
      </div>
      <p id="tp-description">שני הקישורים מובילים לאותו שיעור. שתפו בכיתה רק את הקישור לתלמידים.</p>
      <div id="tp-links" hidden>
        ${row('teacher','למורה','פרטי. מכאן פותחים ומנהלים את השידור.','לוח המורה')}
        ${row('student','לתלמידים','קישור אחד לכל התלמידים בשיעור הזה.','תצוגת תלמיד')}
      </div>
      <p id="tp-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <div id="tp-manual" hidden>
        <button type="button" id="tp-reveal" aria-controls="tp-text"></button>
        <input type="text" dir="ltr" id="tp-text" readonly hidden autocomplete="off" spellcheck="false">
      </div>
      <div class="tp-foot">
        <button type="button" id="tp-new">יצירת זוג חדש</button>
        <p>יצירת זוג נוסף משאירה את השיעור הקודם פעיל. השידור מתחיל בלחיצה על ״פתיחת שידור חי״ בלוח המורה.</p>
      </div>
    </dialog>`;
  const $ = name => host.querySelector('#tp-' + name);
  const dialog = $('dialog');
  let pair, busy = false, version = 0;
  function clearCopy() {
    ++version;
    $('manual').hidden = true;
    $('reveal').onclick = null;
    $('text').value = '';
    $('text').hidden = true;
    $('status').textContent = '';
  }
  function display() {
    $('links').hidden = !pair || busy;
    $('room').hidden = !pair || busy;
    $('room').textContent = pair ? 'חדר ' + pair.id.slice(-6).toUpperCase() : '';
    $('last').hidden = !pair || busy;
    $('new').disabled = $('create').disabled = busy;
    $('new').textContent = pair ? 'יצירת זוג חדש' : 'ניסיון נוסף';
    $('status').textContent = busy ? 'מכינים את הקישורים…' : '';
  }
  function open() {
    clearCopy();
    display();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  async function generate() {
    if (busy) return;
    busy = true;
    open();
    try {
      const result = await window.makeHaifaPair();
      const checked = value => {
        const url = new URL(value, location.href);
        if (!value || typeof value !== 'string' || !['https:', 'http:'].includes(url.protocol)
          || url.origin !== location.origin || url.username || url.password) throw Error('Invalid link');
        return url.href;
      };
      const teacher = checked(result.teacher);
      const student = checked(result.student);
      if (teacher === student || teacher === pair?.teacher || student === pair?.student) throw Error('Duplicate pair');
      const id = new URL(student).searchParams.get('pair');
      if (!/^[a-f0-9]{32}$/.test(id || '') || new URL(teacher).searchParams.get('pair') !== id ||
          new URL(student).hash || !/^#[a-f0-9]{64}$/.test(new URL(teacher).hash)) throw Error('Mismatched lesson links');
      pair = { teacher, student, id };
      busy = false;
      display();
      $('status').textContent = 'הקישורים מוכנים. השידור עדיין לא התחיל.';
    } catch {
      busy = false;
      display();
      $('status').textContent = pair
        ? 'יצירת הזוג החדש נכשלה. הזוג הקודם עדיין מוצג.'
        : 'לא הצלחנו ליצור את הקישורים. בדקו את החיבור ונסו שוב.';
    }
  }
  async function copy(role) {
    if (!pair || busy) return;
    clearCopy();
    const current = version;
    const text = pair[role];
    const target = role === 'teacher' ? 'למורה' : 'לתלמידים';
    try {
      await navigator.clipboard.writeText(text);
      if (version === current) $('status').textContent = 'הקישור ' + target + ' הועתק.';
    } catch {
      if (version !== current) return;
      $('status').textContent = 'הדפדפן חסם את ההעתקה. אפשר להעתיק ידנית.';
      $('manual').hidden = false;
      $('reveal').textContent = 'הצגת הקישור ' + target + ' להעתקה ידנית';
      $('reveal').onclick = () => {
        $('text').setAttribute('aria-label', 'קישור ' + target);
        $('text').value = text;
        $('text').hidden = false;
        $('text').focus();
        $('text').select();
      };
      $('reveal').focus();
    }
  }
  $('create').onclick = $('new').onclick = generate;
  $('last').onclick = open;
  $('close').onclick = () => dialog.close();
  dialog.addEventListener('close', clearCopy);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  for (const button of host.querySelectorAll('[data-open]')) button.onclick = () => {
    if (!pair || busy) return;
    clearCopy();
    window.open(pair[button.dataset.open], '_blank', 'noopener,noreferrer');
  };
  for (const button of host.querySelectorAll('[data-copy]')) button.onclick = () => copy(button.dataset.copy);
  window.addEventListener('pagehide', clearCopy);
  function fromMaterials() {
    if (location.hash !== '#create-haifa-pair') return;
    history.replaceState(null, '', location.pathname + location.search + '#grade7-haifa-beitar-20261202');
    document.getElementById('grade7-haifa-beitar-20261202')?.scrollIntoView();
    generate();
  }
  window.addEventListener('hashchange',fromMaterials);
  fromMaterials();
})();
