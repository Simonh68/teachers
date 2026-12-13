/* Menus and dates for the independent study hub. No personal records or analytics. */
(() => {
  'use strict';
  const main = document.querySelector('#main');
  const nav = document.querySelector('#subject-nav');
  const state = { data: null, grade: 'all', subject: 'all', past: false };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const gradeName = grade => ({ 10: 'כיתה י׳', 11: 'כיתה י״א', 12: 'כיתה י״ב' }[grade] || 'שכבה לא צוינה');
  const subjectURL = id => '#subject/' + encodeURIComponent(id);
  const moduleURL = (subjectId, moduleId) => '#module/' + encodeURIComponent(subjectId) + '/' + encodeURIComponent(moduleId);
  const subjectById = id => state.data.subjects.find(subject => subject.id === id);
  const sourceById = id => state.data.sources.find(source => source.id === id);
  const currentDate = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date());
  const isPast = event => (event.endDate || event.date) < currentDate();
  const sortDates = (a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || '');
  const safeURL = value => {
    if (!value) return '';
    try {
      const url = new URL(value, location.href);
      return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
    } catch (_) { return ''; }
  };
  function hebrewNumber(number) {
    let n = Number(number) % 1000;
    let letters = '';
    const values = [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ']];
    for (const [value, letter] of values) while (n >= value) { letters += letter; n -= value; }
    if (n === 15) { letters += 'טו'; n = 0; }
    if (n === 16) { letters += 'טז'; n = 0; }
    const remaining = [[10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']];
    for (const [value, letter] of remaining) while (n >= value) { letters += letter; n -= value; }
    return letters.length === 1 ? letters + '׳' : letters.slice(0, -1) + '״' + letters.slice(-1);
  }
  function dateParts(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return { weekday: '', hebrew: 'מועד לא נקבע', civil: '' };
    const date = new Date(iso + 'T12:00:00Z');
    const fields = Object.fromEntries(new Intl.DateTimeFormat('he-IL-u-ca-hebrew', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jerusalem'
    }).formatToParts(date).filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    return {
      weekday: fields.weekday,
      hebrew: `${hebrewNumber(fields.day)} ב${fields.month} ${hebrewNumber(fields.year)}`,
      civil: iso.split('-').reverse().map((part, index) => index < 2 ? Number(part) : part).join('.')
    };
  }
  function fullDate(iso) {
    const d = dateParts(iso);
    return d.civil ? `${d.weekday}, ${d.hebrew} (${d.civil})` : d.hebrew;
  }
  function dateRange(event) {
    return fullDate(event.date) + (event.endDate && event.endDate !== event.date ? ' עד ' + fullDate(event.endDate) : '');
  }
  function timeLabel(event) {
    return event.start ? event.start + (event.end ? '–' + event.end : '') : '';
  }
  function sourceLink(id) {
    const source = sourceById(id);
    if (!source) return '';
    const href = safeURL(source.url);
    return href ? `<a class="source-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(source.title)} ↗</a>` : `<span class="source-link">${esc(source.title)}</span>`;
  }
  function statusTag(event) {
    let text = event.status || 'טרם אושר';
    if (event.window) text += ' · חלון בחינה';
    return `<span class="tag ${text.includes('טיוטה') || event.window ? 'draft' : ''}">${esc(text)}</span>`;
  }
  function codeLabel(module) {
    return module.code || (module.route === 'pending' ? 'ממתין לאישור סמל' : 'רכיב בית־ספרי');
  }
  function allSubjectEvents(subject, includeAlternatives = false) {
    return subject.modules.flatMap(module => module.route === 'alternative' && !includeAlternatives ? [] : (module.events || []).map(event => ({ ...event, subjectId: subject.id, moduleId: module.id, module })));
  }
  function nearestBagrut(subject) {
    return allSubjectEvents(subject).filter(event => !isPast(event) && !event.window).sort(sortDates)[0];
  }
  function nearestMock(subject) {
    return state.data.schoolEvents.filter(event => event.subjectId === subject.id && event.kind === 'מתכונת' && !isPast(event)).sort(sortDates)[0];
  }
  function nearestText(subject) {
    const test = state.data.schoolEvents.filter(event => event.subjectId === subject.id && event.kind === 'מבחן' && !isPast(event)).sort(sortDates)[0];
    const exam = nearestBagrut(subject), mock = nearestMock(subject);
    const oralWindow = allSubjectEvents(subject).filter(event => event.window && !isPast(event)).sort(sortDates)[0];
    return `<div class="mini-dates">
      <div class="mini-date"><span class="mini-date-label">${oralWindow ? 'בגרות בכתב' : subject.category === 'school' ? 'השלמה' : 'בגרות קרובה'}</span><div><strong>${exam ? esc(fullDate(exam.date)) : subject.category === 'school' ? 'מועד נקבע בבית הספר' : 'טרם נמצא מועד מאומת'}</strong>${exam ? `<span class="status ${exam.status === 'טיוטה' ? 'draft' : ''}">${esc(exam.status)}${exam.scope === 'מקצוע' ? ' · מועד למקצוע' : ''}</span>` : ''}</div></div>
      ${oralWindow ? `<div class="mini-date"><span class="mini-date-label">חלון בעל־פה</span><div><strong>${esc(dateRange(oralWindow))}</strong><span class="status draft">נדרש שיבוץ בית־ספרי</span></div></div>` : ''}
      ${test ? `<div class="mini-date"><span class="mini-date-label">מבחן בית־ספרי</span><div><strong>${esc(fullDate(test.date))}</strong><span class="status">${esc(gradeName(test.grade))} · לוח בית הספר</span></div></div>` : ''}
      <div class="mini-date"><span class="mini-date-label">מתכונת</span><div><strong>${mock ? esc(fullDate(mock.date)) : 'לא מופיעה בלוחות שנבדקו'}</strong>${mock ? `<span class="status">${esc(gradeName(mock.grade))} · ${esc(mock.status || 'לוח בית־ספרי')}</span>` : ''}</div></div>
    </div>`;
  }
  function header(title, subtitle, options = {}) {
    return `${options.breadcrumb || ''}<div class="page-head"><div><div class="eyebrow">${esc(state.data.academicYear)} · ${esc(options.eyebrow || 'מרחב למידה')}</div><h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>${options.copy ? '<div class="actions"><button class="button" data-copy>העתקת קישור</button></div>' : ''}</div>`;
  }
  const empty = (title, text) => `<div class="empty-state"><div class="empty-icon" aria-hidden="true">＋</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
  const notice = (text, warning = false) => text ? `<div class="notice ${warning ? 'warning' : ''}">${esc(text)}</div>` : '';
  function subjectCard(subject) {
    return `<article class="subject-card" data-subject-id="${esc(subject.id)}"><div class="card-top"><span class="tag ${subject.category === 'school' ? 'internal' : ''}">${esc(subject.unitLabel || 'רכיב בית־ספרי')}</span><span class="subject-mark" aria-hidden="true">${esc(subject.title.charAt(0))}</span></div><h2>${esc(subject.title)}</h2><p class="description">${esc(subject.summary)}</p>${nearestText(subject)}<a class="subject-open" href="${esc(subjectURL(subject.id))}">פתיחת שאלונים וחומרי למידה</a></article>`;
  }
  function questionnaireSummary(subjects) {
    const componentLinks = (subject, modules) => modules.length ? modules.map(module => `<a href="${esc(moduleURL(subject.id, module.id))}" class="summary-code" title="${esc(module.title)}"><bdi>${esc(codeLabel(module))}</bdi><span>${esc(module.title)}</span></a>`).join('') : '<span class="small-note">—</span>';
    return `<div class="section-title"><h2>רשימת המקצועות וסמלי השאלון</h2><p>חיצוני, פנימי וחלופות למסלול</p></div><div class="notice">בתוכנית זו נדרשת הרחבה ל־5 יח״ל לפחות בתנ״ך או בתורה שבעל פה. חלופות 3 יח״ל אינן מצטברות למסלול המורחב.</div><div class="summary-table-wrap" tabindex="0" role="region" aria-label="טבלת מקצועות ושאלונים, ניתנת לגלילה אופקית"><table class="summary-table"><caption class="sr-only">המקצועות הרלוונטיים, היקף הלימוד וסמלי השאלונים. לחיצה על שאלון פותחת את המודולה.</caption><thead><tr><th scope="col">מקצוע</th><th scope="col">היקף</th><th scope="col">חיצוני</th><th scope="col">פנימי ומשימות</th><th scope="col">הערת מסלול</th></tr></thead><tbody>${subjects.map(subject => {
      const primary = subject.modules.filter(module => module.route !== 'alternative');
      const alternatives = subject.modules.filter(module => module.route === 'alternative');
      const external = primary.filter(module => module.assessment === 'חיצוני' || module.assessment === 'בירור');
      const internal = primary.filter(module => !external.includes(module));
      return `<tr><th scope="row"><a href="${esc(subjectURL(subject.id))}">${esc(subject.title)}</a></th><td>${esc(subject.unitLabel)}</td><td>${componentLinks(subject, external)}</td><td>${componentLinks(subject, internal)}</td><td>${subject.note ? `<p>${esc(subject.note)}</p>` : `<p>${esc(subject.summary)}</p>`}${alternatives.length ? `<details><summary>חלופות למסלול הבסיס</summary><p>חלופות אלה אינן חובות נוספות במסלול המורחב.</p>${componentLinks(subject, alternatives)}</details>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function mergedUpcomingEvents() {
    const events = state.data.subjects.flatMap(subject => allSubjectEvents(subject));
    events.push(...state.data.schoolEvents.filter(event => event.kind === 'מתכונת' && subjectById(event.subjectId)).map(event => ({ ...event, school: true })));
    const grouped = new Map();
    for (const event of events) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date || '') || isPast(event)) continue;
      const type = event.school ? 'mock' : event.window ? 'oral' : 'bagrut';
      const key = [event.subjectId, event.date, event.endDate || '', event.start || '', event.end || '', type].join('|');
      if (!grouped.has(key)) grouped.set(key, { ...event, type, codes: [], grades: [], sourceIds: [], moduleIds: [], pendingCode: false });
      const merged = grouped.get(key);
      if (event.module?.code && !merged.codes.includes(event.module.code)) merged.codes.push(event.module.code);
      if (event.moduleId && !merged.moduleIds.includes(event.moduleId)) merged.moduleIds.push(event.moduleId);
      if (event.grade && !merged.grades.includes(event.grade)) merged.grades.push(event.grade);
      if (event.sourceId && !merged.sourceIds.includes(event.sourceId)) merged.sourceIds.push(event.sourceId);
      if (event.module?.route === 'pending') merged.pendingCode = true;
    }
    return [...grouped.values()].sort(sortDates);
  }
  function calendarMonthBefore(iso) {
    const [year, month, day] = iso.split('-').map(Number);
    const previousYear = month === 1 ? year - 1 : year;
    const previousMonth = month === 1 ? 12 : month - 1;
    const lastDay = new Date(Date.UTC(previousYear, previousMonth, 0)).getUTCDate();
    return `${previousYear}-${String(previousMonth).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
  }
  function upcomingCard(event) {
    const today = currentDate();
    const difference = Math.round((Date.parse(event.date + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000);
    const ongoing = event.window && event.date <= today && (event.endDate || event.date) >= today;
    const distance = ongoing ? 'החלון פתוח כעת' : difference === 0 ? 'היום' : difference === 1 ? 'מחר' : `בעוד ${difference} ימים`;
    const types = { bagrut: 'בגרות חיצונית', oral: 'בעל־פה · חלון בחינה', mock: 'מתכונת' };
    const subject = subjectById(event.subjectId);
    const target = event.moduleIds.length === 1 ? moduleURL(event.subjectId, event.moduleIds[0]) : subjectURL(event.subjectId);
    const schoolNote = event.school ? 'מתכונת שכבתית; התאמה לשאלון ולרישום האישי טעונה אישור.' : '';
    const note = event.window ? 'היום והשעה האישיים נקבעים בשיבוץ בית הספר.' : schoolNote || event.note || (event.scope === 'מקצוע' ? 'טיוטת מועד לפי מקצוע; השאלונים והשעות טרם אומתו.' : '');
    return `<article class="upcoming-item ${event.type}" data-event-date="${esc(event.date)}"><div class="upcoming-main"><h3><a href="${esc(target)}">${esc(subject.title)}</a></h3><div class="tag-row"><span class="tag ${event.type === 'mock' ? 'lime' : event.window ? 'draft' : ''}">${types[event.type]}</span>${event.grades.sort().map(grade => `<span class="tag grade-tag">${esc(gradeName(grade))}</span>`).join('')}</div>${event.codes.length ? `<div class="upcoming-codes">שאלון ${event.codes.map(code => `<bdi>${esc(code)}</bdi>`).join(' · ')}${event.pendingCode ? ' · הסמל האישי בבירור' : ''}</div>` : ''}</div><div class="upcoming-details"><p class="upcoming-date">${esc(dateRange(event))}${timeLabel(event) ? ` · <bdi>${esc(timeLabel(event))}</bdi>` : ''}</p>${note ? `<p class="upcoming-note">${esc(note)}</p>` : ''}<div class="upcoming-sources">${event.sourceIds.map(sourceLink).join(' ')}</div></div><div class="upcoming-distance"><strong>${esc(distance)}</strong><span>${esc(event.status || 'טרם אושר')}</span></div></article>`;
  }
  let upcomingRenderedDate = null;
  let dayRefreshTimer;
  function refreshUpcomingHome(force = false) {
    if (!state.data) return;
    const list = document.querySelector('#upcoming-events-list');
    const math = document.querySelector('#math-alert-list');
    if (!list || !math) return;
    const today = currentDate();
    if (!force && upcomingRenderedDate === today) return;
    const events = mergedUpcomingEvents();
    const nearest = events.slice(0, 5);
    list.innerHTML = nearest.length ? nearest.map(upcomingCard).join('') : '<p class="upcoming-empty">אין כרגע מועדי בגרויות או מתכונות עתידיים בלוחות שהוזנו.</p>';
    const mathEvents = events.filter(event => event.subjectId === 'math' && calendarMonthBefore(event.date) <= today);
    math.innerHTML = mathEvents.length ? mathEvents.map(upcomingCard).join('') : '<p class="upcoming-empty">אין כרגע בגרות או מתכונת במתמטיקה שנכנסה לטווח ההתראה של חודש מראש.</p>';
    document.querySelector('#upcoming-as-of').textContent = 'מעודכן לפי היום: ' + fullDate(today);
    upcomingRenderedDate = today;
  }
  function scheduleDayRefresh() {
    clearTimeout(dayRefreshTimer);
    if (document.visibilityState === 'hidden') return;
    const now = new Date();
    const time = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(part => [part.type, part.value]));
    const untilMidnight = (86400 - Number(time.hour) * 3600 - Number(time.minute) * 60 - Number(time.second)) * 1000 - now.getMilliseconds() + 100;
    dayRefreshTimer = setTimeout(() => { refreshUpcomingHome(); scheduleDayRefresh(); }, Math.min(untilMidnight, 3600000));
  }
  function renderHome() {
    const tests = state.data.schoolEvents.filter(event => event.grade === 12 && event.kind === 'מבחן' && !isPast(event)).sort(sortDates).slice(0,5);
    main.innerHTML = header('כל המקצועות', state.data.intro || 'בוחרים מקצוע, פותחים שאלון ומגיעים לחומרי הלמידה ולמועדי הבחינות.') + `
      <div class="toolbar"><div class="search"><label class="sr-only" for="subject-search">חיפוש מקצוע או שאלון</label><input id="subject-search" type="search" placeholder="חיפוש מקצוע, מודולה או מספר שאלון…" autocomplete="off"></div><a class="button-link" href="#calendar/winter">לוח הבחינות המלא ↗</a></div>
      <section class="upcoming-panel" aria-labelledby="upcoming-title"><div class="upcoming-heading"><div><span class="eyebrow">בגרויות ומתכונות</span><h2 id="upcoming-title">הבחינות הקרובות</h2><p id="upcoming-as-of" class="small-note"></p></div><a class="button-link" href="#calendar/winter">ללוחות המלאים ↗</a></div><div class="upcoming-list" id="upcoming-events-list"></div><p class="upcoming-footnote">עד חמשת המועדים הקרובים מכל המקצועות. מתכונות מוצגות לפי שכבה ואינן אישור לרישום אישי.</p></section>
      ${tests.length ? `<section class="upcoming-panel"><div class="upcoming-heading"><div><span class="eyebrow">לוח כיתה י״ב · 13.12.2026</span><h2>מבחנים בית־ספריים קרובים</h2></div><a class="button-link" href="#calendar/school">ללוח בית הספר ↗</a></div><div class="calendar-list">${tests.map(event => eventCard(event, true)).join('')}</div></section>` : ''}
      <section class="math-alert-panel" aria-labelledby="math-alert-title"><div class="upcoming-heading"><div><span class="eyebrow">תזכורת חודש מראש</span><h2 id="math-alert-title">מתמטיקה — בחינות בטווח ההתראה</h2></div><a class="source-link" href="#subject/math">למקצוע מתמטיקה ↗</a></div><div class="upcoming-list" id="math-alert-list"></div></section>
      <section id="academic-section"><div class="section-title"><h2>מקצועות הבגרות</h2><p>שאלונים וחומרי למידה</p></div><div class="cards" id="academic-cards"></div></section>
      <section id="school-section"><div class="section-title"><h2>רכיבים בית־ספריים</h2><p>השלמות והערכה פנימית</p></div><div class="cards" id="school-cards"></div></section><section id="questionnaire-summary" aria-label="רשימת המקצועות והשאלונים"></section><div id="no-results" hidden>${empty('לא נמצאו מקצועות', 'אפשר לחפש לפי שם המקצוע או מספר השאלון.')}</div>`;
    const fill = query => {
      const term = query.trim().toLocaleLowerCase('he');
      const filtered = state.data.subjects.filter(subject => [subject.title, subject.summary, subject.unitLabel, ...subject.modules.flatMap(module => [module.title, module.code])].join(' ').toLocaleLowerCase('he').includes(term));
      for (const [category, id] of [['exam', 'academic'], ['school', 'school']]) {
        const subjects = filtered.filter(subject => subject.category === category);
        document.querySelector(`#${id}-cards`).innerHTML = subjects.map(subjectCard).join('');
        document.querySelector(`#${id}-section`).hidden = !subjects.length;
      }
      document.querySelector('#no-results').hidden = !!filtered.length;
      document.querySelector('#questionnaire-summary').innerHTML = filtered.length ? questionnaireSummary(filtered) : '';
    };
    fill('');
    refreshUpcomingHome(true);
    document.querySelector('#subject-search').addEventListener('input', event => fill(event.target.value));
  }
  function moduleCard(subject, module) {
    const upcoming = (module.events || []).filter(event => !isPast(event)).sort(sortDates)[0];
    return `<article class="module-card"><div class="card-top"><span class="module-code">${esc(codeLabel(module))}</span><span class="tag ${module.assessment === 'פנימי' ? 'internal' : ''}">${esc(module.assessment)}</span></div><h3>${esc(module.title)}</h3><p>${esc(module.routeLabel || '')}</p>${module.note ? `<p>${esc(module.note)}</p>` : ''}${upcoming ? `<div class="module-date">${upcoming.window ? 'חלון בחינה: ' : 'מועד קרוב: '}${esc(dateRange(upcoming))}<br><span class="small-note">${esc(upcoming.status)}${upcoming.scope === 'מקצוע' ? ' · לפי מקצוע' : ''}</span></div>` : `<div class="module-date">${module.assessment === 'פנימי' || module.assessment === 'משימה' ? 'מועד ההשלמה נקבע בבית הספר' : 'מועד לשאלון זה טרם אומת'}</div>`}<a class="module-open" href="${esc(moduleURL(subject.id, module.id))}">${(module.resources?.length || subject.resources?.length) ? 'לפתיחת חומרי הלמידה' : 'פתיחת המודולה'}</a></article>`;
  }
  function breadcrumb(subject, module) {
    return `<nav class="breadcrumb" aria-label="מיקום במרחב"><a href="#home">כל המקצועות</a><span aria-hidden="true">/</span>${module ? `<a href="${esc(subjectURL(subject.id))}">${esc(subject.title)}</a><span aria-hidden="true">/</span><span>${esc(module.title)}</span>` : `<span>${esc(subject.title)}</span>`}</nav>`;
  }
  function schoolSubjectSection(subject) {
    const mocks = state.data.schoolEvents.filter(event => event.subjectId === subject.id && !isPast(event)).sort(sortDates);
    return `<section><div class="section-title"><h2>בחינות בבית הספר · י׳–י״ב</h2><a class="source-link" href="#calendar/school">ללוח בית הספר ↗</a></div>${mocks.length ? `<div class="calendar-list">${mocks.map(event => eventCard(event, true)).join('')}</div>` : '<div class="empty-state compact">לא נמצאו בחינות למקצוע זה בלוחות י׳–י״ב שנבדקו.</div>'}</section>`;
  }
  function mergeResources(...lists) {
    const resources = new Map();
    for (const list of lists) {
      for (const resource of Array.isArray(list) ? list : []) {
        const url = safeURL(resource?.url);
        if (url && !resources.has(url)) resources.set(url, resource);
      }
    }
    return [...resources.values()];
  }
  function resourceCard(resource) {
    const paragraphs = Array.isArray(resource.paragraphs) ? resource.paragraphs.filter(paragraph => typeof paragraph === 'string' && paragraph.trim()) : [];
    const local = resource.local === true;
    return `<a class="resource-link${local ? ' resource-local' : ''}" href="${esc(safeURL(resource.url))}"${local ? '' : ' target="_blank" rel="noopener noreferrer"'}><div>${local && resource.role !== 'supplementary' ? '<span class="resource-local-label">לומדים כאן באתר</span>' : ''}<h3>${esc(resource.title)}</h3>${resource.description ? `<p>${esc(resource.description)}</p>` : ''}${resource.statusNote ? `<p class="resource-status">${esc(resource.statusNote)}</p>` : ''}${paragraphs.map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}${resource.created ? `<p class="small-note">נוצר: ${esc(fullDate(resource.created))}</p>` : ''}${resource.linkLabel ? `<span class="resource-cta">${esc(resource.linkLabel)}${local ? '' : ' <span aria-hidden="true">↗</span>'}</span>` : ''}</div>${local ? '' : '<span class="resource-arrow" aria-hidden="true">↗</span>'}</a>`;
  }
  function resourceSection(resources, title = 'חומרי למידה', caption = 'מצגות, תרגול וסיכומים') {
    const primary = resources.filter(resource => resource.role !== 'supplementary');
    const supplementary = resources.filter(resource => resource.role === 'supplementary');
    const local = primary.some(resource => resource.local === true);
    const heading = local ? 'מקורות, הסברים ותרגול בתוך האתר — מתחילים וממשיכים ברצף' : caption;
    return `<section><div class="section-title"><h2>${esc(title)}</h2><p>${esc(heading)}</p></div>${primary.length ? `<div class="resources">${primary.map(resourceCard).join('')}</div>` : resources.length ? '' : empty('חומרי הלמידה יתווספו כאן', 'המודולה מוכנה למצגות, לסיכומים ולתרגול. אפשר לשמור את הקישור הישיר ולחזור אליו בכל שיעור.')}${supplementary.length ? `<details class="resource-extras"><summary>לעיון נוסף וקישורים חיצוניים (${supplementary.length})</summary><p class="small-note">חומר הלימוד שבמסלול מופיע כאן באתר. הקישורים לאתרים אחרים הם תוספת; חלקם עשויים לדרוש הרשאה או לא להיות זמינים.</p><div class="resources">${supplementary.map(resourceCard).join('')}</div></details>` : ''}</section>`;
  }
  function renderSubject(subject) {
    const primary = subject.modules.filter(module => module.route !== 'alternative');
    const alternatives = subject.modules.filter(module => module.route === 'alternative');
    const resources = mergeResources(subject.resources);
    main.innerHTML = header(subject.title, subject.summary, { breadcrumb: breadcrumb(subject), eyebrow: subject.unitLabel, copy: true }) + notice(subject.note) + `<div class="subject-dates" aria-label="מועדים קרובים במקצוע">${nearestText(subject)}</div>` + (resources.length ? resourceSection(resources, 'חומרי למידה למקצוע', 'קישורים וחומרי עזר') : '') + `<section><div class="section-title"><h2>שאלונים ומודולות</h2><p>בחרו רכיב לפתיחת החומרים</p></div><div class="module-grid">${primary.map(module => moduleCard(subject, module)).join('')}</div></section>` + (alternatives.length ? `<details class="archive"><summary>חלופות למסלול · אינן חובות נוספות</summary><div class="module-grid">${alternatives.map(module => moduleCard(subject, module)).join('')}</div></details>` : '') + schoolSubjectSection(subject);
  }
  function datePanel(title, events) {
    return `<section class="date-panel"><h2>${esc(title)}</h2>${events.length ? events.sort(sortDates).map(event => `<div class="date-row ${isPast(event) ? 'past' : ''}"><strong>${esc(dateRange(event))}</strong>${timeLabel(event) ? `<small dir="ltr">${esc(timeLabel(event))}</small>` : ''}<small>${esc(event.label || (event.scope === 'מקצוע' ? 'תאריך למקצוע; פירוט השאלונים טרם פורסם.' : ''))}${event.window ? ' · חלון בחינה בלבד; נדרש שיבוץ בית־ספרי.' : ''}</small>${event.note ? `<small>${esc(event.note)}</small>` : ''}${statusTag(event)}${isPast(event) ? '<span class="tag alternative">המועד עבר</span>' : ''}<div>${sourceLink(event.sourceId)}</div></div>`).join('') : '<p class="small-note">טרם נמצא מועד מאומת לרכיב זה.</p>'}</section>`;
  }
  function renderModule(subject, module) {
    const resources = mergeResources(subject.resources, module.resources);
    const events = module.events || [];
    const school = state.data.schoolEvents.filter(event => event.subjectId === subject.id && !isPast(event)).sort(sortDates);
    main.innerHTML = header(module.title, subject.title + ' · ' + (module.code ? 'שאלון ' : '') + codeLabel(module), { breadcrumb: breadcrumb(subject, module), eyebrow: subject.unitLabel, copy: true }) + `<div class="fact-panel"><div class="tag-row"><span class="tag ${module.assessment === 'פנימי' ? 'internal' : ''}">${esc(module.assessment)}</span>${module.routeLabel ? `<span class="tag ${module.route === 'alternative' ? 'alternative' : 'lime'}">${esc(module.routeLabel)}</span>` : ''}</div>${module.note ? `<p>${esc(module.note)}</p>` : ''}</div>` + (module.route === 'alternative' ? notice('רכיב זה שייך למסלול חלופי. אין לצרף אותו אוטומטית לשאלוני המסלול המורחב.', true) : '') + resourceSection(resources) + `<section><div class="section-title"><h2>מועדי הבחינה</h2></div><div class="dates-grid">${datePanel('חורף תשפ״ז', events.filter(event => event.season === 'winter'))}${datePanel('קיץ תשפ״ז', events.filter(event => event.season === 'summer'))}</div></section><section><div class="section-title"><h2>בחינות במקצוע לפי לוח בית הספר</h2><p>לפי שכבה, ללא שיוך מאומת לשאלון</p></div>${school.length ? `<div class="calendar-list">${school.map(event => eventCard(event, true)).join('')}</div>` : '<div class="empty-state compact">לא נמצאו בחינות למקצוע בלוחות בית הספר שנבדקו.</div>'}</section>`;
  }
  function eventCard(event, school = false) {
    const subject = subjectById(event.subjectId), d = dateParts(event.date);
    const link = event.moduleId ? moduleURL(event.subjectId, event.moduleId) : subjectURL(event.subjectId);
    const title = school ? event.title || subject?.title || '' : subject?.title || '';
    return `<article class="event-card ${isPast(event) ? 'past' : ''}"><div class="event-date"><span class="day">${esc(d.weekday)}</span><span class="hebrew-date">${esc(d.hebrew)}</span><time class="civil-date" datetime="${esc(event.date)}">(${esc(d.civil)})</time>${event.endDate && event.endDate !== event.date ? `<span class="small-note">עד ${esc(fullDate(event.endDate))}</span>` : ''}${timeLabel(event) ? `<span class="time">${esc(timeLabel(event))}</span>` : ''}</div><div class="event-body"><h3><a href="${esc(link)}">${esc(title)}</a></h3><div class="tag-row">${school ? `<span class="tag ${event.kind === 'מתכונת' ? 'lime' : 'alternative'}">${esc(event.kind)}</span><span class="tag">${esc(gradeName(event.grade))}</span>` : `<span class="tag">${esc(event.window ? 'בעל־פה' : event.kind || 'בגרות')}</span>${event.codes?.length ? `<span class="tag alternative">${event.codes.map(code => `<bdi>${esc(code)}</bdi>`).join(' · ')}</span>` : event.module?.code ? `<span class="tag alternative"><bdi>${esc(event.module.code)}</bdi></span>` : ''}`}${statusTag(event)}${isPast(event) ? '<span class="tag alternative">המועד עבר</span>' : ''}</div>${event.note || event.label ? `<p>${esc(event.note || event.label)}</p>` : ''}${event.window ? '<p>חלון ארצי לבחינה; אין בכך אישור לשיבוץ ביום מסוים.</p>' : ''}${event.scope === 'מקצוע' ? '<p>מועד למקצוע בטיוטת הקיץ; פרטי השאלונים והשעות טרם אומתו.</p>' : ''}<div class="event-meta">${sourceLink(event.sourceId)}</div></div></article>`;
  }
  function calendarEvents(season) {
    if (season === 'school') return state.data.schoolEvents.map(event => ({ ...event }));
    const events = state.data.subjects.flatMap(subject => allSubjectEvents(subject)).filter(event => event.season === season);
    const grouped = new Map();
    for (const event of events) {
      const key = [event.subjectId, event.date, event.endDate, event.start, event.end, event.status, event.window, event.scope, event.sourceId, event.label].join('|');
      if (!grouped.has(key)) grouped.set(key, { ...event, codes: event.module.code ? [event.module.code] : [] });
      else if (event.module.code && !grouped.get(key).codes.includes(event.module.code)) grouped.get(key).codes.push(event.module.code);
    }
    return [...grouped.values()];
  }
  function renderCalendar(season) {
    if (!['winter', 'summer', 'school'].includes(season)) season = 'winter';
    const school = season === 'school';
    const notes = {
      winter: 'מועדי חורף לפי לוח הבחינות הארצי. מספר השאלון קובע את המועד; חלון בחינה בעל־פה דורש שיבוץ של בית הספר.',
      summer: 'מועדי הקיץ מבוססים על טיוטה לפי מקצוע. השעות והשאלונים המדויקים ייקבעו בפרסום המפורט.',
      school: 'מבחנים, מתכונות ומועדי בגרות שכבתיים מתוך לוחות בית הספר שנבדקו. לוח י״ב: צילום שהתקבל 13.12.2026. השיוך למסלול, לשאלון ולרישום האישי דורש אישור בית הספר.'
    };
    main.innerHTML = header('לוח בחינות', 'בגרויות, מתכונות ומבחנים לפי מקצוע ושכבה.', { copy: true }) + `<nav class="tabs" aria-label="בחירת לוח"><a class="tab ${season === 'winter' ? 'active' : ''}" href="#calendar/winter" ${season === 'winter' ? 'aria-current="page"' : ''}>בגרויות חורף</a><a class="tab ${season === 'summer' ? 'active' : ''}" href="#calendar/summer" ${season === 'summer' ? 'aria-current="page"' : ''}>בגרויות קיץ</a><a class="tab ${school ? 'active' : ''}" href="#calendar/school" ${school ? 'aria-current="page"' : ''}>בחינות בית הספר</a></nav>` + notice(notes[season], season === 'summer') + `<div class="toolbar"><div class="filter-group"><label for="calendar-subject">מקצוע</label><select id="calendar-subject"><option value="all">כל המקצועות</option>${state.data.subjects.map(subject => `<option value="${esc(subject.id)}" ${state.subject === subject.id ? 'selected' : ''}>${esc(subject.title)}</option>`).join('')}</select>${school ? `<label for="calendar-grade">שכבה</label><select id="calendar-grade"><option value="all">י׳–י״ב</option>${[10,11,12].map(grade => `<option value="${grade}" ${String(grade) === state.grade ? 'selected' : ''}>${esc(gradeName(grade))}</option>`).join('')}</select>` : ''}</div><label class="check-label"><input type="checkbox" id="show-past" ${state.past ? 'checked' : ''}>גם מועדים שעברו</label></div><div class="calendar-list" id="calendar-list"></div><p class="small-note" id="calendar-caption"></p>`;
    function fillCalendar() {
      let events = calendarEvents(season).filter(event => (state.subject === 'all' || event.subjectId === state.subject) && (!school || state.grade === 'all' || String(event.grade) === state.grade));
      events = events.filter(event => state.past || !isPast(event)).sort((a, b) => Number(isPast(a)) - Number(isPast(b)) || sortDates(a, b));
      document.querySelector('#calendar-list').innerHTML = events.length ? events.map(event => eventCard(event, school)).join('') : empty('אין מועדים להצגה בבחירה זו', 'אפשר לשנות מקצוע או שכבה. היעדר תאריך בלוח אינו אישור לפטור מהשלמת הרכיב.');
      document.querySelector('#calendar-caption').textContent = school ? 'מוצגים מועדים לפי סוג הבחינה שסומן בלוח בית הספר. יש לאשר התאמה לשאלון ולרישום האישי.' : 'השאלונים החלופיים למסלול הבסיס מופיעים בתוך המקצוע ואינם נספרים כאן כחובות נוספות.';
    }
    document.querySelector('#calendar-subject').addEventListener('change', event => { state.subject = event.target.value; fillCalendar(); });
    document.querySelector('#calendar-grade')?.addEventListener('change', event => { state.grade = event.target.value; fillCalendar(); });
    document.querySelector('#show-past').addEventListener('change', event => { state.past = event.target.checked; fillCalendar(); });
    fillCalendar();
  }
  function renderSources() {
    main.innerHTML = header('מקורות ועדכונים', 'המסמכים שעליהם מבוססים השאלונים ומועדי הבחינות.') + `<div class="sources-list">${state.data.sources.map(source => `<article class="source-card" id="source-${esc(source.id)}"><h2>${esc(source.title)}</h2>${source.status ? `<span class="tag ${source.status.includes('טיוטה') ? 'draft' : ''}">${esc(source.status)}</span>` : ''}${source.note ? `<p>${esc(source.note)}</p>` : ''}${safeURL(source.url) ? `<a class="button-link" href="${esc(safeURL(source.url))}" target="_blank" rel="noopener noreferrer">פתיחת המקור ↗</a>` : '<p class="small-note">המקור תועד לצורך הבדיקה.</p>'}</article>`).join('')}</div>`;
  }
  function render() {
    let parts;
    try { parts = location.hash.slice(1).split('/').map(decodeURIComponent); } catch (_) { parts = ['home']; }
    const [type, subjectId, moduleId] = parts;
    const subject = subjectById(subjectId);
    const module = subject?.modules.find(item => item.id === moduleId);
    if (!type || type === 'home' || type === 'main') renderHome();
    else if (type === 'subject' && subject) renderSubject(subject);
    else if (type === 'module' && subject && module) renderModule(subject, module);
    else if (type === 'calendar') renderCalendar(subjectId);
    else if (type === 'sources') renderSources();
    else main.innerHTML = header('העמוד לא נמצא', 'אפשר לבחור מקצוע מהתפריט או לחזור לכל המקצועות.') + '<a class="button-link" href="#home">לכל המקצועות</a>';
    document.title = `${module ? module.title + ' · ' + subject.title : subject ? subject.title : type === 'calendar' ? 'לוח בחינות' : 'מרחב למידה לבגרות'} · תשפ״ז`;
    for (const item of document.querySelectorAll('[data-nav]')) {
      const active = item.dataset.nav === (type === 'calendar' ? 'calendar' : !subject && type !== 'sources' ? 'home' : '');
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    }
    for (const item of nav.querySelectorAll('a')) {
      const active = item.dataset.subject === subject?.id;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    }
    main.setAttribute('aria-busy', 'false');
  }
  let toastTimer;
  async function copyCurrentLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(location.href);
      const toast = document.querySelector('#toast');
      toast.textContent = 'הקישור הועתק'; toast.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
    } catch (_) {
      const input = document.querySelector('#copy-url'), dialog = document.querySelector('#copy-dialog');
      input.value = location.href;
      if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
      input.focus(); input.select();
    }
  }
  document.addEventListener('click', event => { if (event.target.closest('[data-copy]')) copyCurrentLink(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') refreshUpcomingHome();
    scheduleDayRefresh();
  });
  window.addEventListener('focus', () => { refreshUpcomingHome(); scheduleDayRefresh(); });
  window.addEventListener('hashchange', () => {
    if (!state.data) return;
    render();
    scheduleDayRefresh();
    main.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 780px)').matches) document.querySelector('.subject-nav-wrap').open = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  fetch('./data.json?v=20261213-g12-calendar', { cache: 'no-store' }).then(response => {
    if (!response.ok) throw new Error('Cannot load catalogue');
    return response.json();
  }).then(data => {
    if (data.schemaVersion !== 1 || !Array.isArray(data.subjects)) throw new Error('Invalid catalogue');
    state.data = { sources: [], schoolEvents: [], ...data };
    nav.innerHTML = data.subjects.map(subject => `<a href="${esc(subjectURL(subject.id))}" data-subject="${esc(subject.id)}"><span>${esc(subject.title)}</span><span class="nav-units">${esc(subject.unitLabel || '')}</span></a>`).join('');
    document.querySelector('#academic-year').textContent = data.academicYear || 'תשפ״ז';
    document.querySelector('#updated-at').textContent = data.updated ? 'עודכן: ' + fullDate(data.updated) : '';
    if (window.matchMedia('(max-width: 780px)').matches) document.querySelector('.subject-nav-wrap').open = false;
    render();
    scheduleDayRefresh();
  }).catch(() => {
    main.setAttribute('aria-busy', 'false');
    main.innerHTML = '<div class="empty-state"><h1>המרחב לא נטען</h1><p>ייתכן שיש עיכוב בחיבור. אפשר לרענן את העמוד ולנסות שוב.</p><button class="button" id="reload-page">טעינה מחדש</button></div>';
    document.querySelector('#reload-page').addEventListener('click', () => location.reload());
  });
})();

