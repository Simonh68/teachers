/**
 * שעות פרטניות • ישיבת בני עקיבא קרית הרצוג – בני ברק
 * התקנה בגיליון פרטי של המנהל, בתפריט תוספים > Apps Script
 * 1. הדביקו את הקוד כאן והוסיפו קובץ HTML בשם Index. שמרו ורעננו את הגיליון.
 * 2. בגיליון בחרו ״שעות פרטניות״ > ״הכנת הגיליון״ ואשרו את ההרשאות.
 * 3. מלאו Teachers ובחרו ״בדיקת רשימת המורים״. אין לשתף את הגיליון עם המורים.
 * 4. Deploy > New deployment > Web app > Execute as Me > Anyone.
 * 5. שתפו רק עם הצוות את הקישור המלא מתפריט ״שעות פרטניות״ בגיליון.
 *    הכתובת לבדה, בלי החלק שאחרי הסולמית, אינה מספיקה לכניסה ראשונה.
 * 6. בחרו בתפריט ״קישור וקוד למנהל״. מסרו לכל מנהל את הקישור האישי והקוד שלו בנפרד.
 * הכניסה הרגילה תמיד נותנת הרשאת מורה בלבד. מנהל נכנס בקישור אישי ויכול לשנות קוד ל־6 עד 8 ספרות.
 * החלפת קוד אישי אינה משנה את הקישור. במקרה של שכחה אפשר לאפס את פרטי הכניסה בגיליון.
 */
const TZ_ = 'Asia/Jerusalem';
const HEADERS_ = {
  Teachers: ['TeacherID', 'FullName', 'MonthlyQuota', 'Last4ID', 'Role'],
  Reports: ['Month', 'TeacherID', 'TeacherName', 'SlotsJSON', 'Approved', 'UpdatedAt']
};
// תחילת שיעור 1 מאוחרת בימים ב׳ וה׳. זמני שאר השיעורים זהים.
const BELLS_ = {
  regular: ['08:50–09:30', '09:30–10:10', '10:25–11:05', '11:05–11:45',
            '12:00–12:40', '12:40–13:20', '14:00–14:45', '14:45–15:30'],
  first: {2: '09:00–09:30', 5: '09:00–09:30'}
};
const MONTH_ = /^20\d{2}-(0[1-9]|1[0-2])$/;
const SESSION_MS_ = 90 * 86400000;
const props_ = () => PropertiesService.getScriptProperties();

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('שעות פרטניות | ישיבת בני עקיבא קרית הרצוג – בני ברק')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

// פעולות מנהל זמינות מהגיליון בלבד. קו תחתון בסוף שם מסתיר פונקציה מ-google.script.run.
function onOpen() {
  SpreadsheetApp.getUi().createMenu('שעות פרטניות')
    .addItem('הכנת הגיליון', 'setup_')
    .addItem('בדיקת רשימת המורים', 'checkRoster_')
    .addItem('קישור לצוות', 'staffLink_')
    .addItem('קישור וקוד למנהל', 'managerLinks_')
    .addItem('החלפת פרטי הכניסה למנהל', 'resetManager_')
    .addSeparator()
    .addItem('החלפת קישור וניתוק כל המכשירים', 'rotateKey_')
    .addToUi();
}

function setup_() {
  const db = SpreadsheetApp.getActiveSpreadsheet();
  const p = props_();
  if (p.getProperty('DB_ID') && db.getId() !== p.getProperty('DB_ID')) {
    throw Error('הפרויקט כבר מקושר לגיליון אחר.');
  }
  const names = Object.keys(HEADERS_);
  // בדיקת התאמה לפני כתיבה. הפעלה חוזרת אינה מוחקת דיווחים או מורים.
  names.forEach(name => {
    const s = db.getSheetByName(name);
    if (s && s.getLastRow() && !headersMatch_(s, name)) {
      throw Error('הכותרות אינן מתאימות בלשונית ' + name + '. יש לתקן את שורה 1 קודם.');
    }
  });
  db.setSpreadsheetTimeZone(TZ_);
  names.forEach(name => {
    const s = db.getSheetByName(name) || db.insertSheet(name);
    const teacher = name === 'Teachers', cols = HEADERS_[name].length;
    if (s.getMaxRows() < 2) s.insertRowsAfter(1, 1);
    const n = s.getMaxRows() - 1;
    s.setFrozenRows(1);
    s.setRightToLeft(true);
    s.getRange(1, 1, 1, cols).setValues([HEADERS_[name]])
      .setBackground('#123d62').setFontColor('#ffffff').setFontWeight('bold');
    s.setRowHeight(1, 38);
    (teacher ? [135, 210, 155, 130, 160] : [120, 140, 210, 380, 115, 200])
      .forEach((width, i) => s.setColumnWidth(i + 1, width));
    (teacher ? [1, 2, 4] : [1, 2, 3, 4]).forEach(c => s.getRange(2, c, n, 1).setNumberFormat('@'));
    if (teacher) {
      s.getRange(2, 3, n, 1).setDataValidation(SpreadsheetApp.newDataValidation()
        .requireNumberBetween(0, 48).setAllowInvalid(false).build());
      s.getRange(2, 5, n, 1).setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInList(['teacher', 'coordinator'], true).setAllowInvalid(false).build());
      s.getRange('A1').setNote('מזהה קבוע וייחודי, גם במקרה של שינוי שם. אין למחזר מזהה.');
      s.getRange('D1').setNote('ארבע ספרות כטקסט, כולל אפסים בהתחלה. אין להזין תעודת זהות מלאה.');
    } else {
      s.getRange(2, 6, n, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
      s.getRange(2, 4, n, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
    }
  });
  p.setProperty('DB_ID', db.getId());
  if (!p.getProperty('TEAM_KEY')) p.setProperty('TEAM_KEY', random_());
  db.toast('הגיליון מוכן. יש למלא את Teachers ולבדוק את רשימת המורים.', 'שעות פרטניות', 8);
}

function checkRoster_() {
  const ui = SpreadsheetApp.getUi();
  try {
    const all = teachers_(db_(), true), list = all.filter(t => !t.archived);
    const repeated = list.filter(t => all.some(o => o.id !== t.id && o.pin === t.pin));
    const issues = [];
    if (all.length > list.length) issues.push("מורים שהוסרו מהרשימה הפעילה — " + (all.length - list.length));
    const pending = list.filter(t => t.quota === null).length;
    if (pending) issues.push('טרם הוגדרה מכסה עבור ' + pending + ' אנשי צוות.');
    if (!list.some(t => t.role === 'coordinator')) issues.push('עדיין לא הוגדר מנהל.');
    if (repeated.length) issues.push('גם מזהה מורה יידרש בשורות ' + repeated.map(t => t.row).join(', ') + '.');
    if (list.some(t => t.role === 'coordinator')) issues.push('כניסה לניהול נעשית דרך קישור וקוד למנהל בלבד.');
    ui.alert('נמצאו ' + list.length + ' אנשי צוות.\n' + issues.join('\n'));
  } catch (e) { ui.alert(e.message); }
}

function productionURL_() {
  // If Google returns a test deployment, set WEB_APP_URL to the production /exec address in Script Properties.
  const url = props_().getProperty('WEB_APP_URL') || ScriptApp.getService().getUrl();
  if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url)) throw Error('יש לפרוס תחילה את הפרויקט כיישום אינטרנט.');
  return url;
}

function staffLink_() {
  const key = props_().getProperty('TEAM_KEY'), url = productionURL_();
  const ui = SpreadsheetApp.getUi();
  if (!key) return ui.alert('תחילה יש לבחור בהכנת הגיליון.');
  const html = '<div dir="rtl" style="font:16px Arial;padding:10px">העתיקו את כל הקישור ושלחו לצוות בלבד.' +
    '<textarea readonly dir="ltr" onclick="this.select()" style="width:100%;height:100px;display:block;margin-top:15px;word-break:break-all">' +
    url + '#' + key + '</textarea></div>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(510).setHeight(180), 'קישור לצוות');
}

function rotateKey_() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('החלפת קישור', 'כל המכשירים ינותקו והקישור הקודם יפסיק לפעול. להמשיך?',
      ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  locked_(() => props_().setProperty('TEAM_KEY', random_()));
  staffLink_();
}

function headersMatch_(s, name) {
  const h = HEADERS_[name];
  return s.getRange(1, 1, 1, h.length).getDisplayValues()[0].every((v, i) => v === h[i]);
}
function fail_(code, message) {
  const e = new Error(message);
  e.publicCode = code;
  throw e;
}
function api_(work) {
  try { return {ok: true, data: work()}; }
  catch (e) {
    if (e.publicCode) return {ok: false, code: e.publicCode, message: e.message};
    // אין להחזיר פרטי גיליון, שורות, חריגות, מזהים או תוכן תלמידים לדפדפן.
    console.error('Unexpected Apps Script failure: ' + e.name);
    return {ok: false, code: 'SERVER', message: 'הפעולה לא הושלמה. נסו שוב או פנו למנהל.'};
  }
}
function locked_(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(12000)) fail_('BUSY', 'המערכת עמוסה כרגע. נסו שוב בעוד מספר שניות.');
  try { return work(); } finally { lock.releaseLock(); }
}
function db_() {
  const id = props_().getProperty('DB_ID');
  if (!id) fail_('SETUP', 'הגיליון טרם הוגדר. נא לפנות למנהל.');
  return SpreadsheetApp.openById(id);
}
function sheet_(db, name) {
  const s = db.getSheetByName(name);
  if (!s || !headersMatch_(s, name)) fail_('SCHEMA', 'יש לבדוק את הכותרות בלשונית ' + name + '.');
  return s;
}
// ההסרה הפיכה. מזהי המורים שהוסרו נשמרים בנפרד, ללא שינוי בשתי לשוניות הנתונים.
function archiveKey_(id) { return 'archived:' + hash_(id); }
function teachers_(db, includeArchived = false) {
  const sheet = sheet_(db, 'Teachers'), n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  const keys = new Set(props_().getKeys().filter(k => k.startsWith('archived:')));
  const seen = new Set(), list = [];
  sheet.getRange(2, 1, n, 5).getDisplayValues().forEach((row, i) => {
    const [id, name, q, pin, role] = row.map(x => x.trim());
    if (!id && !name && !q && !pin && !role) return;
    const quota = q === '' ? null : Number(q);
    if (!id || id.length > 100 || seen.has(id) || !name || name.length > 160 ||
        /^[=]/.test(id) || /^[=]/.test(name) || (quota !== null && !Number.isInteger(quota)) ||
        quota < 0 || quota > 48 || !/^\d{4}$/.test(pin) || !['teacher', 'coordinator'].includes(role)) {
      fail_('ROSTER', 'יש לבדוק את שורה ' + (i + 2) + ' בלשונית Teachers ואת ייחודיות מזהה המורה.');
    }
    seen.add(id);
    const archived = role === 'teacher' && keys.size > 0 && keys.has(archiveKey_(id));
    if (includeArchived || !archived) list.push({id, name, quota, pin, role, row: i + 2, archived});
  });
  return list;
}
function random_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function hash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)).replace(/=/g, '');
}
function profile_(t) { return {id: t.id, name: t.name, quota: t.quota, role: t.role}; }
function authFail_() { fail_('AUTH', 'יש להיכנס שוב דרך קישור הצוות.'); }
// קוד ראשוני נוצר בגיליון הפרטי בלבד. אחרי החלפה אישית נשמרת רק טביעת הקוד.
const MANAGER_CODE_ = /^[0-9]{6,8}$/;
function managerProperty_(t) { return 'manager:' + hash_(t.id); }
function binding_(t) {
  return hash_(JSON.stringify([props_().getProperty('TEAM_KEY'), t.id, t.pin]));
}
function readManager_(t) {
  if (t.role !== 'coordinator') return null;
  const item = JSON.parse(props_().getProperty(managerProperty_(t)) || 'null');
  if (!item || item.binding !== binding_(t) || !/^[a-f0-9]{64}$/.test(item.key)) return null;
  if (typeof item.code === 'string' && MANAGER_CODE_.test(item.code)) return item;
  return /^[a-f0-9]{64}$/.test(item.salt) && /^[\w-]{43}$/.test(item.digest) ? item : null;
}
function matchesManagerCode_(item, code) {
  if (!item || typeof code !== 'string' || !MANAGER_CODE_.test(code)) return false;
  return item.code ? item.code === code : item.digest === hash_(item.salt + ':' + code);
}
function managerCredentials_(t, reset = false) {
  if (t.role !== 'coordinator') throw Error('לא הוגדרה הרשאת ניהול.');
  const existing = readManager_(t);
  if (existing && !reset) return existing;
  const item = {
    key: random_(), binding: binding_(t),
    code: String(parseInt(random_().slice(0, 12), 16) % 90000000 + 10000000)
  };
  props_().setProperty(managerProperty_(t), JSON.stringify(item));
  return item;
}
function escapeText_(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function managerLinks_() {
  const ui = SpreadsheetApp.getUi();
  const base = productionURL_();
  const cards = locked_(() => teachers_(db_()).filter(t => t.role === 'coordinator').map(t => {
    const item = managerCredentials_(t);
    return '<section style="border-top:1px solid #c9d4e1;margin-top:14px;padding-top:15px">' +
      '<b>' + escapeText_(t.name) + '</b> · <bdi>' + escapeText_(t.id) + '</bdi>' +
      '<p>קישור אישי למנהל</p><textarea readonly dir="ltr" onclick="this.select()" ' +
      'style="box-sizing:border-box;width:100%;height:98px;padding:8px;word-break:break-all">' +
      base + '?view=manager#' + item.key + '</textarea>' +
      (item.code ? '<p>קוד כניסה ראשוני <bdi style="font:700 22px monospace;letter-spacing:2px">' + item.code + '</bdi></p>' :
        '<p>המנהל בחר קוד אישי. אם שכח אותו, בחרו ״החלפת פרטי הכניסה למנהל״ בתפריט והעבירו לו את הקישור והקוד החדשים.</p>') +
      '</section>';
  }));
  if (!cards.length) return ui.alert('יש להגדיר תחילה מנהל בלשונית Teachers בתפקיד coordinator.');
  const html = '<div dir="rtl" style="font:16px Arial;color:#123d62;padding:8px">' +
    'העבירו את הקישור האישי רק למנהל המתאים. את הקוד מסרו בנפרד, מחוץ לקבוצת הצוות.' +
    cards.join('') + '</div>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(515).setHeight(345), 'קישור וקוד למנהל');
}
function resetManager_() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('החלפת פרטי כניסה', 'הקלידו את מזהה המנהל (TeacherID). הקישור והקוד הקודמים שלו יבוטלו.',ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const ok = locked_(() => {
    const t = teachers_(db_()).find(x => x.id === res.getResponseText().trim() && x.role === 'coordinator');
    if (!t) return false;
    managerCredentials_(t, true);
    return true;
  });
  if (!ok) return ui.alert('לא נמצא מנהל עם מזהה זה.');
  managerLinks_();
}

// סימון ההרשאה נשמר בשרת. גם מנהל שנכנס עם ארבע ספרות מקבל הרשאת מורה בלבד.
function sessionKey_(t, key = props_().getProperty('TEAM_KEY')) {
  return 'sessions:' + hash_(JSON.stringify([key, t.id]));
}
function sessionHash_(t, token, manager) {
  const item = manager ? readManager_(t) : null;
  if (manager && !item) authFail_();
  // הקוד הראשוני נשאר תקף עד להחלפתו. לכל שינוי טביעה ייחודית, גם אם חוזרים לקוד קודם.
  const scope = manager ? ['manager', item.key, item.digest || item.code] : t.role === 'coordinator' ? 'personal' : '';
  return hash_(JSON.stringify([token, t.pin, t.role, scope]));
}
function sessions_(key) {
  return JSON.parse(props_().getProperty(key) || '[]').filter(s => s.until > Date.now());
}
function issue_(t, manager) {
  const key = sessionKey_(t), token = key.slice(9) + '.' + random_();
  const items = sessions_(key);
  const active = items.filter(s => !!s.manager !== manager).concat(items.filter(s => !!s.manager === manager).slice(-4));
  active.push({manager, digest: sessionHash_(t, token, manager), until: Date.now() + (manager ? 8 * 3600000 : SESSION_MS_)});
  props_().setProperty(key, JSON.stringify(active));
  return token;
}
function authorize_(token, team) {
  if (typeof token !== 'string' || !/^[\w-]{43}\.[a-f0-9]{64}$/.test(token)) authFail_();
  const key = 'sessions:' + token.split('.')[0], active = sessions_(key);
  if (!active.length) authFail_();
  const db = db_(), list = teachers_(db, team);
  const teamKey = props_().getProperty('TEAM_KEY');
  const raw = list.find(person => !person.archived && sessionKey_(person, teamKey) === key);
  if (!raw) authFail_();
  const normal = sessionHash_(raw, token, false);
  let entry = active.find(s => !s.manager && s.digest === normal);
  if (!entry && raw.role === 'coordinator' && active.some(s => s.manager)) {
    const digest = sessionHash_(raw, token, true);
    entry = active.find(s => s.manager && s.digest === digest);
  }
  if (!entry) authFail_();
  if (team && !entry.manager) fail_('FORBIDDEN', 'לצפייה בדיווחי הצוות יש להיכנס דרך הקישור האישי למנהל.');
  return {db, list, t: entry.manager ? raw : {...raw, role:'teacher'}, key, entry};
}
function signOut(token) {
  return api_(() => locked_(() => {
    const {key, entry} = authorize_(token);
    props_().setProperty(key, JSON.stringify(sessions_(key).filter(s => s.digest !== entry.digest)));
    return true;
  }));
}

// הגבלה ברמת המכשיר ובכלל הצוות. נספרים כישלונות בלבד, תחת נעילה.
function loginBudget_(device, manager) {
  const cache = CacheService.getScriptCache();
  const prefix = manager ? 'manager:' : 'staff:';
  const local = prefix + hash_(device), global = prefix + 'attempts';
  const ownCount = Number(cache.get(local) || 0), total = Number(cache.get(global) || 0);
  if (ownCount >= 5 || total >= (manager ? 10 : 35)) fail_('LIMIT', 'בוצעו יותר מדי ניסיונות. נסו שוב בעוד עשר דקות.');
  return {
    bad: (code, message) => {
      cache.put(local, String(ownCount + 1), 600);
      cache.put(global, String(total + 1), 600);
      fail_(code, message);
    },
    clear: () => cache.remove(local)
  };
}

function changeManagerCode(token, currentCode, newCode) {
  return api_(() => locked_(() => {
    const {t, key} = authorize_(token, true);
    const item = readManager_(t);
    const budget = loginBudget_('change:' + t.id, true);
    if (!matchesManagerCode_(item, currentCode)) {
      budget.bad('INVALID', 'הקוד הנוכחי שגוי. בדקו אותו ונסו שוב.');
    }
    if (typeof newCode !== 'string' || !MANAGER_CODE_.test(newCode) || currentCode === newCode) {
      fail_('PIN', 'בחרו קוד חדש ושונה בן 6 עד 8 ספרות.');
    }
    const salt = random_();
    const updated = {key: item.key, binding: item.binding, salt, digest: hash_(salt + ':' + newCode)};
    budget.clear();
    props_().setProperty(managerProperty_(t), JSON.stringify(updated));
    // ביטול כל הכניסות לניהול, בלי לפגוע בחשבון המורה של אותו אדם.
    props_().setProperty(key, JSON.stringify(sessions_(key).filter(s => !s.manager)));
    return true;
  }));
}

function signIn(request) {
  return api_(() => {
    const r = request || {};
    const manager = r.portal === 'manager';
    const account = locked_(() => {
      if (typeof r.device !== 'string' || !/^[a-f0-9]{32}$/.test(r.device)) authFail_();
      const budget = loginBudget_(r.device, manager);
      const invalid = () => budget.bad('INVALID', manager
        ? 'הקישור או קוד המנהל אינם תקינים. בדקו את הקוד ואת הקישור האישי.'
        : 'פרטי הכניסה לא זוהו. בדקו את הפרטים ונסו שוב.');
      if (manager) {
        if (typeof r.key !== 'string' || !/^[a-f0-9]{64}$/.test(r.key) ||
            typeof r.digits !== 'string' || !MANAGER_CODE_.test(r.digits)) invalid();
        const db = db_(), list = teachers_(db, true);
        const t = list.find(person => {
          const saved = readManager_(person);
          return saved && saved.key === r.key && matchesManagerCode_(saved, r.digits);
        });
        if (!t) invalid();
        budget.clear();
        return {db, t, list, token: issue_(t, true)};
      }
      const key = props_().getProperty('TEAM_KEY');
      if (!key || typeof r.key !== 'string' || key !== r.key) {
        fail_('LINK', 'הקישור חסר או הוחלף. יש לפתוח את הקישור המלא שקיבלתם מהמנהל.');
      }
      if (typeof r.digits !== 'string' || !/^\d{4}$/.test(r.digits)) invalid();
      // גם ארבע ספרות משותפות למורה שהוסר עדיין מחייבות זיהוי נוסף של המורה הפעיל.
      const db = db_(), matches = teachers_(db, true).filter(t => t.pin === r.digits);
      if (!matches.some(t => !t.archived)) invalid();
      if (matches.length > 1 && !r.teacherId) {
        budget.bad('ID', 'נדרש גם מזהה המורה שקיבלתם מהמנהל.');
      }
      const t = matches.length === 1 ? matches[0] : matches.find(item => item.id === r.teacherId);
      if (!t || t.archived || (r.teacherId && t.id !== r.teacherId)) invalid();
      budget.clear();
      return {db, t:{...t, role:'teacher'}, token:issue_(t,false)};
    });
    const current = month_('');
    const view = manager ? overview_(account, current) : personal_(account.db, account.t, current);
    return Object.assign(view, {token: account.token});
  });
}

function month_(month) {
  if (month === '') return Utilities.formatDate(new Date(), TZ_, 'yyyy-MM');
  if (typeof month !== 'string' || !MONTH_.test(month)) fail_('MONTH', 'יש לבחור חודש תקין.');
  return month;
}
function cleanSlots_(slots) {
  if (!Array.isArray(slots) || slots.length > 48) fail_('SLOTS', 'רשימת השעות אינה תקינה.');
  const occupied = new Set();
  return slots.map(s => {
    if (!s || !Number.isInteger(s.day) || s.day < 1 || s.day > 6 ||
        !Number.isInteger(s.period) || s.period < 1 || s.period > 8) {
      fail_('SLOT', 'יש לבחור יום ושעה במערכת.');
    }
    const key = s.day + '/' + s.period;
    if (occupied.has(key)) fail_('DUPLICATE', 'כבר קיים שיבוץ ביום ובשעה האלה.');
    occupied.add(key);
    if (typeof s.student !== 'string' || !s.student.trim() || s.student.length > 100 ||
        (s.note != null && (typeof s.note !== 'string' || s.note.length > 180))) {
      fail_('SLOT', 'נדרשים שם מקוצר וכיתה עד 100 תווים. הערה יכולה להכיל עד 180 תווים.');
    }
    return {day: s.day, period: s.period, student: s.student.trim(), note: (s.note || '').trim()};
  }).sort((a, b) => a.day - b.day || a.period - b.period);
}

function reportRows_(sheet) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  return sheet.getRange(2, 1, n, 6).getValues().map((v, i) => ({
    row: i + 2, month: v[0] instanceof Date ? Utilities.formatDate(v[0], TZ_, 'yyyy-MM') : String(v[0]),
    id: String(v[1]), values: v
  }));
}
function unpack_(record) {
  const v = record.values;
  try {
    const slots = cleanSlots_(JSON.parse(v[3]));
    if (typeof v[4] !== 'boolean') throw Error('Unexpected approval field');
    const stamp = new Date(v[5]);
    const updatedAt = Utilities.formatDate(stamp, TZ_, 'dd/MM/yyyy HH:mm');
    return {slots, approved: v[4], updatedAt, source: '', revision: hash_(JSON.stringify(v))};
  } catch (e) {
    fail_('CORRUPT', 'נדרשת בדיקת מנהל בשורה ' + record.row + ' בלשונית Reports. הנתונים לא שונו.');
  }
}
function one_(rows) {
  if (rows.length > 1) fail_('CONFLICT', 'יש יותר מדיווח אחד לאותו חודש. יש לפנות למנהל לבדיקת הגיליון.');
  return rows[0];
}
function ownReports_(sheet, t, month) {
  return reportRows_(sheet).filter(r => r.id === t.id && MONTH_.test(r.month) && r.month <= month);
}
function previousMonth_(month) {
  const n = Number(month.slice(5));
  return n === 1 ? (Number(month.slice(0,4)) - 1) + '-12' : month.slice(0,5) + ('0' + (n - 1)).slice(-2);
}
function copySource_(rows, month) {
  const row = one_(rows.filter(r => r.month === month));
  if (!row) return null;
  const {slots, revision, approved} = unpack_(row);
  if (!slots.length) return null;
  return {month, revision, approved, slots: slots.map(s => ({...s, note:''}))};
}
function personalView_(t, month, report, rows) {
  let previous = null, copyError = '';
  try {
    previous = copySource_(rows, previousMonth_(month));
    // אין כתיבה בפתיחה. אם בחודש הקודם לא דווח, מציגים את החודש האחרון בשמו המפורש.
    if (!report.revision) {
      let source = previous;
      if (!source) {
        const older = [...new Set(rows.map(r => r.month).filter(m => m < previousMonth_(month)))].sort().reverse();
        for (const m of older) {
          source = copySource_(rows, m);
          if (source) break;
        }
      }
      if (source) {
        report.source = source.month;
        report.slots = source.slots.map(s => ({...s}));
      }
    }
  } catch (e) {
    // תקלה בחודש ישן אינה חוסמת דיווח חדש או עריכת הדיווח הנוכחי.
    if (!['CORRUPT','CONFLICT'].includes(e.publicCode)) throw e;
    copyError = 'לא ניתן לטעון את השיבוצים הקודמים. פנו למנהל לבדיקת הדיווח.';
  }
  return {user: profile_(t), month, report, previous, copyError, bells: BELLS_};
}
function personal_(db, t, month) {
  const rows = ownReports_(sheet_(db, 'Reports'), t, month);
  const current = one_(rows.filter(r => r.month === month));
  const report = current ? unpack_(current) : {slots: [], approved: false, updatedAt: '', source: '', revision: ''};
  return personalView_(t, month, report, rows);
}
function getMonth(token, month) {
  return api_(() => {
    const {db, t} = authorize_(token);
    return personal_(db, t, month_(month));
  });
}

function saveMonth(token, month, payload) {
  return writeMonth_(token, month, payload, false);
}
function copyPreviousMonth(token, month, payload) {
  return writeMonth_(token, month, payload, true);
}
function writeMonth_(token, month, payload, copying) {
  return api_(() => locked_(() => {
    const {db, t} = authorize_(token);
    if (!month || !payload || typeof payload.approved !== 'boolean' || typeof payload.revision !== 'string') {
      fail_('DATA', 'בקשת השמירה אינה תקינה.');
    }
    month_(month);
    const sheet = sheet_(db, 'Reports');
    const rows = ownReports_(sheet, t, month);
    const current = one_(rows.filter(r => r.month === month));
    if ((current ? unpack_(current).revision : '') !== payload.revision) {
      fail_('CONFLICT', 'הדיווח השתנה במכשיר אחר. יש לטעון מחדש לפני העריכה.');
    }
    let slots;
    if (copying) {
      // המקור והיעד נבדקים תחת אותה נעילה. הנתונים להעתקה נקראים רק מהגיליון של המשתמש.
      const previous = copySource_(rows, previousMonth_(month));
      if (!previous || previous.revision !== payload.sourceRevision) {
        fail_('CONFLICT', 'השיבוצים בחודש הקודם השתנו או אינם זמינים. טענו מחדש ובדקו אותם לפני ההעתקה.');
      }
      slots = previous.slots;
    } else {
      slots = cleanSlots_(payload.slots);
    }
    if (payload.approved && !slots.length) fail_('EMPTY', 'יש להוסיף לפחות שעה אחת לפני האישור.');
    const row = current ? current.row : sheet.getLastRow() + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
    const target = sheet.getRange(row, 1, 1, 6);
    sheet.getRange(row, 1, 1, 4).setNumberFormat('@');
    sheet.getRange(row, 6).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    target.setValues([[month, t.id, t.name, JSON.stringify(slots), payload.approved, new Date()]]);
    SpreadsheetApp.flush();
    // קריאה חוזרת אחרי השמירה מונעת פערי דיוק בתאריך בין Sheets ל-JavaScript.
    const report = unpack_({row, values: target.getValues()[0]});
    return personalView_(t, month, report, rows);
  }));
}

function getTeam(token, month) {
  return api_(() => overview_(authorize_(token, true), month_(month)));
}
// ערך ריק פירושו שטרם הוגדרה מכסה. אפס פירושו שאין חובת שעות.
function quotaValue_(value) {
  if (value === null || value === '') return null;
  if (!Number.isInteger(value) || value < 0 || value > 48) {
    fail_('QUOTA', 'יש להזין מספר שעות שלם בין 0 ל־48 או להשאיר את השדה ריק.');
  }
  return value;
}

function addTeacher(token, month, payload) {
  return api_(() => locked_(() => {
    const account = authorize_(token, true), selected = month_(month);
    if (!payload || typeof payload.name !== 'string' ||
        (payload.role !== undefined && payload.role !== 'teacher') || payload.id !== undefined) {
      fail_('DATA', 'ניתן להוסיף חשבון מורה בלבד. המזהה נוצר אוטומטית.');
    }
    const name = payload.name.trim().replace(/ +/g, ' '), pin = payload.pin;
    if (!name || name.length > 160 || /^[=+@'\-]/.test(name) ||
        /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(name)) {
      fail_('NAME', 'יש להזין שם מלא תקין באורך של עד 160 תווים.');
    }
    if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) {
      fail_('PIN', 'יש להזין רק את ארבע הספרות האחרונות של תעודת הזהות.');
    }
    const quota = quotaValue_(payload.quota);
    if (account.list.some(p => p.pin === pin)) {
      fail_('DUPLICATE', 'ארבע הספרות כבר משויכות לחשבון. בדקו גם את ״מורים שהוסרו״. אם מדובר בשני אנשים שונים, פנו לבעל הגיליון להגדרת מזהה נוסף.');
    }
    const id = 'T-' + random_().slice(0, 12).toUpperCase();
    const reports = reportRows_(sheet_(account.db, 'Reports'));
    if (account.list.some(p => p.id === id) || reports.some(r => r.id === id) ||
        props_().getProperty(archiveKey_(id))) {
      fail_('CONFLICT', 'לא ניתן היה להקצות מזהה ייחודי. יש לנסות שוב.');
    }
    const sheet = sheet_(account.db, 'Teachers'), row = sheet.getLastRow() + 1;
    account.list.push({id, name, quota, pin, role:'teacher', row, archived:false});
    const result = overview_(account, selected, reports);
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 50);
    const target = sheet.getRange(row, 1, 1, 5);
    if (target.getValues()[0].some(v => v !== '')) {
      fail_('CONFLICT', 'הרשימה השתנתה. יש לרענן אותה לפני ההוספה.');
    }
    sheet.getRange(row, 1, 1, 2).setNumberFormat('@');
    sheet.getRange(row, 4).setNumberFormat('@');
    target.setValues([[id, name, quota === null ? '' : quota, pin, 'teacher']]);
    SpreadsheetApp.flush();
    return Object.assign(result, {createdId:id});
  }));
}

function updateQuota(token, month, payload) {
  return api_(() => locked_(() => {
    const account = authorize_(token, true), selected = month_(month);
    const person = account.list.find(p => payload && p.id === payload.id && !p.archived);
    if (!person || person.name !== payload.name || person.quota !== quotaValue_(payload.previous)) {
      fail_('CONFLICT', 'הפרטים או המכסה השתנו. יש לרענן ולבדוק את השורה לפני השמירה.');
    }
    const quota = quotaValue_(payload.quota);
    person.quota = quota;
    const result = overview_(account, selected);
    const sheet = sheet_(account.db, 'Teachers');
    // גם אם בעל הגיליון מיין או ערך אותו, אין לעדכן שורה זרה או לדרוס עדכון מקביל.
    const [id, name, q] = sheet.getRange(person.row, 1, 1, 3).getDisplayValues()[0].map(s => s.trim());
    if (id !== person.id || name !== person.name || (q === '' ? null : Number(q)) !== quotaValue_(payload.previous)) {
      fail_('CONFLICT', 'רשימת המורים השתנתה. יש לרענן לפני השמירה.');
    }
    const cell = sheet.getRange(person.row, 3);
    if (quota === null) cell.clearContent();
    else cell.setValue(quota);
    SpreadsheetApp.flush();
    return result;
  }));
}
function setTeacherArchived(token, month, id, name, archived) {
  return api_(() => locked_(() => {
    const account = authorize_(token, true);
    const selected = month_(month);
    const person = account.list.find(p => p.id === id);
    if (!person || person.name !== name || typeof archived !== 'boolean' || person.archived === archived) {
      fail_('CONFLICT', 'רשימת המורים השתנתה. יש לרענן ולבדוק את השם לפני הפעולה.');
    }
    if (person.role !== 'teacher' || person.id === account.t.id) {
      fail_('ROLE', 'אין אפשרות להסיר את חשבון המנהל.');
    }
    // בודקים גם את תקינות הדיווחים לפני עדכון הרשימה. נעילה משותפת עם הכניסה ושמירת הדיווח.
    person.archived = archived;
    const result = overview_(account, selected);
    const p = props_(), key = archiveKey_(id);
    p.deleteProperty(sessionKey_(person));
    if (archived) p.setProperty(key, '1');
    else p.deleteProperty(key);
    return result;
  }));
}
function overview_({db, t, list}, month, reports) {
    const byTeacher = new Map();
    (reports || reportRows_(sheet_(db, 'Reports'))).filter(r => r.month === month).forEach(r => {
      if (byTeacher.has(r.id)) fail_('DUPLICATE', 'נמצאו דיווחים כפולים בחודש זה. יש לבדוק את שורה ' + r.row + '.');
      byTeacher.set(r.id, r);
    });
    const archived = list.filter(p => p.archived).map(p => ({id:p.id, name:p.name}));
    const rows = list.filter(person => !person.archived).map(person => {
      const record = byTeacher.get(person.id);
      const report = record ? unpack_(record) : {slots: [], approved: false, updatedAt: ''};
      return {id: person.id, name: person.name, quota: person.quota, slots: report.slots,
              removable: person.role === 'teacher' && person.id !== t.id,
              approved: report.approved, updatedAt: report.updatedAt, saved: !!record};
    });
    // קוראים את החותמת המקורית כולל שניות. טיוטה ריקה אינה נחשבת לדיווח.
    const stamp = r => r.slots.length ? new Date(byTeacher.get(r.id).values[5]).getTime() : -1;
    rows.sort((a,b) => stamp(b) - stamp(a) || a.name.localeCompare(b.name, 'he') || a.id.localeCompare(b.id));
    return {user: profile_(t), month, rows, archived, bells: BELLS_};
}
