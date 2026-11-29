"""Render a transparent topic-to-slide map, without asserting an unverified focus."""
from pathlib import Path
import json
from html import escape

ROOT = Path(__file__).resolve().parents[1]
course = json.loads((ROOT/'course.json').read_text())
slides = course['slides']
TOPICS = [
('הרקע להקמת המדינה', ['רקע היסטורי','החלטה 181']),
('הכרזת העצמאות', ['חלקי הכרזה','הצדקות הכרזה','מאפייני הכרזה','פניות הכרזה','מעמד הכרזה']),
('הרעיון הלאומי', ['תנאי מדינה','קבוצה אתנית','לאום','סוגי לאומיות','סוגי מדינות לאום','הצדקות מדינת לאום']),
('עמדות על אופייה הרצוי של ישראל', ['עמדות דתיות תרבותיות','עמדות זהות לאומית','תפיסה ליברלית אינדיבידואלית','תפיסה רפובליקנית','תפיסה רב תרבותית']),
('המאפיינים היהודיים של המדינה', ['סמלים','לוח שנה','עברית','חוק השבות','חקיקה יהודית','חוק יסוד הלאום','סטטוס קוו','חוק יסודות המשפט','בתי דין רבניים','חוק חג המצות','חוק נאצים ועוזריהם','חוק יום זיכרון','חוק חינוך ממלכתי','חוק שידור ציבורי','חוק מקרקעי ישראל','חוק איסור גידול חזיר']),
('ישראל והעם היהודי בתפוצות', ['מחויבות ישראל תפוצות']),
('המיעוטים בישראל', ['קבוצות מיעוט','מעמד מיעוטים','מוסדות מיעוטים']),
('השסע הלאומי', ['שסע לאומי','התמודדות שסע']),
('שלטון העם ובחירות', ['שלטון העם','ישירה ייצוגית','משאל עם','תנאי בחירות','שיטת בחירות ישראל']),
('תפיסות דמוקרטיות ליברליות', ['תפיסה ליברלית אינדיבידואלית','תפיסה רפובליקנית','תפיסה רב תרבותית']),
('תרבות פוליטית דמוקרטית', ['תרבות דמוקרטית','סובלנות','פלורליזם','הסכמיות']),
('הכרעת הרוב', ['הכרעת רוב','סוגי רוב','עריצות רוב']),
('זכויות האדם', ['זכויות טבעיות','חיים וביטחון','חירות','מחשבה ומצפון','חופש הביטוי','חופש דת','חופש מדת','חופש תנועה','חופש עיסוק','כבוד','פרטיות','שם טוב','קניין','הליך הוגן','שוויון','אפליה פסולה','הבחנה','העדפה מתקנת']),
('זכויות פוליטיות', ['זכויות פוליטיות']),
('זכויות חברתיות וכלכליות', ['זכויות חברתיות וכלכליות']),
('זכויות קבוצתיות', ['זכויות קבוצה']),
('חובות וזכויות מתנגשות', ['חובות אדם ואזרח','זכויות מתנגשות','מידתיות']),
('גישות כלכליות־חברתיות', ['גישה ליברלית כלכלית','גישה סוציאל דמוקרטית']),
('גלובליזציה', ['גלובליזציה','מדינת לאום בגלובליזציה']),
('הגבלת השלטון', ['הגבלת שלטון','הפרדת רשויות','איזונים ובלמים','פיקוח מוסדי','פיקוח חוץ מוסדי','חוקה']),
('שלטון החוק', ['שלטון החוק','חוקיות מינהל','עבריינות רגילה','עבריינות שלטונית','עבריינות אידיאולוגית','פקודות','סירוב מצפוני ואידיאולוגי']),
('דמוקרטיה מתגוננת', ['דמוקרטיה מתגוננת']),
('ביטחון ודמוקרטיה', ['ביטחון ודמוקרטיה','תקנות חירום','מעצר מנהלי']),
('יסודות חוקתיים', ['חוקי יסוד','כבוד האדם וחירותו','פסקת הגבלה','חוק יסוד חופש עיסוק','חוק יסוד הלאום','חוק השבות','חוק האזרחות','מעמד הכרזה']),
('המהפכה החוקתית', ['מהפכה חוקתית','ויכוח סמכויות בגץ']),
('הרשות המחוקקת', ['תפקידי כנסת','מליאה וועדות','קואליציה אופוזיציה','הליך חקיקה','חקיקה ראשית']),
('הרשות המבצעת', ['תפקידי ממשלה','סמכות שיורית','חקיקת משנה','תקנות חירום','אחריות ממשלתית','אחריות מיניסטריאלית']),
('הרשות השופטת', ['עצמאות שיפוטית','משפט פלילי אזרחי','בגץ','ביקורת שיפוטית','אקטיביזם שיפוטי']),
]
SOURCES = [
('מיקוד שאלון 34271 — תשפ״ו, יולי 2025', 'https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/mikudlemidataspavoldseven.pdf', 'מקור למפת הנושאים ולהבחנה בין תוכנית הליבה לבין ההשמטות שנקבעו לתשפ״ו. אין לראות בו אישור להשמטות בתשפ״ז.'),
('כלי עזר רשמי לתשפ״ז — 34271, בערבית, יולי 2025', 'https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/cliezerarabicseventaspaz.pdf', 'תכנון מוקדם הכולל את חומר הליבה הרחב ללא שאלת אשכול. לא אומת שזה העדכון האחרון.'),
('חוקי מענה רשמיים לתשפ״ז — בערבית', 'https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/manearabictaspaz.pdf', 'חלוקת הבחירה והניקוד בו שונה מבחינת חורף תשפ״ו. בשל הפער לא הוגדרה במצגת חלוקת נקודות מחייבת לשנה זו.'),
('שאלון 34271 — חורף תשפ״ו', 'https://meyda.education.gov.il/sheeloney_bagrut/2026/1/HEB/34271.pdf', 'מקור להכרת סוגי השאלות ולדרישת ציטוט והסבר בשאלות אירוע ואנסין. תרגילי המצגת מקוריים ואינם מועתקים מן השאלון.'),
('המלצות מענה — חוזר מפמ״ר 2018, נספח 2', 'https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/mafmar818.pdf', 'רקע פדגוגי ארכיוני להגדרה, ביסוס וקישור. הנחיה מפורשת בשאלון עדכני קודמת להנחיה ישנה.'),
('להיות אזרחים בישראל — ספר משרד החינוך', 'https://meyda.education.gov.il/files/katalog_hinuchi/books/Being_Citizens_in_Israel_full.pdf', 'ספר עזר לבירור מושגים והקשרים. הוא אינו מיקוד שנתי. הטקסט במצגת נכתב לצורך הסבר ותרגול ואינו תחליף לנוסח חוק.'),
('חוק יסוד: הכנסת — נוסח באתר הכנסת', 'https://main.knesset.gov.il/Activity/Legislation/Documents/yesod4.pdf', 'מקור לבירור סמכויות, מבנה הכנסת ועילות מניעת השתתפות בבחירות שבסעיף 7א.'),
('הנחיות הייעוץ המשפטי לכנסת', 'https://main.knesset.gov.il/About/Departments/LDInstructions/Leg15112022.pdf', 'רקע לסמכות, הליך חקיקה והוראות חוקתיות, לרבות דרישת הסמכה מפורשת לפגיעה בזכות.'),
('דרכי רכישת אזרחות — מרכז המחקר והמידע של הכנסת, 2002', 'https://fs.knesset.gov.il/globaldocs/MMM/09484f2e-9332-e811-80de-00155d0a0235/2_09484f2e-9332-e811-80de-00155d0a0235_11_6777.pdf', 'מקור ארכיוני למסגרת דרכי ההקניה. הוא אינו מדריך עדכני להגשת בקשה אישית, והמצגת אינה מפרטת את כל תנאי הזכאות.'),
]

cards = []
map_rows = []
for i,(title,tags) in enumerate(TOPICS,1):
    matched=[s for s in slides if s['type']=='explain' and set(s['tags']) & set(tags)]
    missing=[tag for tag in tags if not any(tag in s['tags'] for s in matched)]
    if missing: raise ValueError((title,missing))
    links=''.join(f'<li><a href="./#slide-{s["number"]}">{escape(s["title"])}</a> <small>שקף {s["number"]}</small></li>' for s in matched)
    cards.append(f'<details class="topic"><summary><span>{i:02}</span> {escape(title)} <small>{len(matched)} שקפי לימוד</small></summary><ul>{links}</ul></details>')
    map_rows.append(dict(topic=title,tags=tags,slides=[s['number'] for s in matched]))
sources=''.join(f'<li><a href="{escape(u)}" target="_blank" rel="noopener noreferrer">{escape(t)}</a><p>{escape(n)}</p></li>' for t,u,n in SOURCES)
page='''<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>מפת כיסוי ומקורות · אזרחות 34271</title><link rel="stylesheet" href="../hub.css"><link rel="stylesheet" href="./ai-coach.css"><style>.scope{line-height:1.8}.scope h2{margin:35px 0 14px}.scope p{margin:12px 0}.scope a{color:var(--cyan)}.scope ul,.scope ol{padding-inline-start:25px}.scope .topic{border:1px solid #31506a;border-radius:12px;margin:10px 0;background:#0c1b2b}.scope summary{padding:15px;cursor:pointer;font-weight:700}.scope summary span{color:var(--lime);margin-inline-end:7px}.scope small{color:#b1c6d9;font-size:12px}.scope summary small{display:block;padding-inline-start:28px}.scope .topic ul{padding:0 40px 15px}.scope .topic li{margin:7px 0}.scope .topic li small{white-space:nowrap}.scope .sources li{margin:22px 0}.scope .sources p{color:#b5c8d8;font-size:14px}.scope .scope-alert{background:#352b1644;border:1px solid #c7974055;padding:19px;border-radius:15px}.scope .counts{font-size:20px;color:#dfff5b}</style></head><body><main class="coach-shell scope"><nav class="breadcrumb"><a href="../#module/civics/external-confirmation">אזרחות</a><span>/</span><a href="./">מצגת הסיכום</a><span>/</span><span>כיסוי ומקורות</span></nav><p class="eyebrow">מה לומדים ועל מה מתבססים</p><h1>מפת כיסוי · אזרחות 34271</h1><p class="counts">__COUNTS__</p><div class="scope-alert"><strong>מצב האימות לשנת תשפ״ז</strong><p>השאלון הוא 34271, בחינה חיצונית של 70%, ללא שאלת אשכול. החומר כולל את תוכנית הליבה הרחבה, לרבות נושאים שהושמטו ממיקודי עבר.</p><p><strong>העדכון האחרון של מיקוד תשפ״ז ושל כללי הבחירה והניקוד טרם אומת.</strong> נמצא פער בין מסמכי תשפ״ו לבין תכנון רשמי מוקדם לתשפ״ז; המסמך המאוחר שאליו מפנים מקורות אחרים לא היה נגיש לבדיקה. לכן אין להציג את מיקוד תשפ״ו כמיקוד המחייב לשנה זו.</p><p>אין צורך ללמוד את כל השקפים ברצף. אפשר לבחור נושא ולסמן עם המורה את ההיקף למועד הקרוב כאשר מתקבלת ההנחיה העדכנית. התרגול כאן מפתח את מיומנויות התשובה ואינו סימולציה בעלת ניקוד רשמי.</p></div><h2>28 תחומי הליבה ומיקומם במצגת</h2><p>פתחו נושא כדי להגיע ישירות לשקפי ההסבר שלו. הכיסוי מתייחס לסיכום לימודי; הוא אינו אישור של משרד החינוך או הבטחה לציון.</p>__TOPICS__<div class="notice"><strong>אשכולות:</strong> פרקי האשכול אינם נכללים בחבילה, בהתאם למסלול הבחינה החיצונית 34271 ללא שאלת אשכול. מטלת הביצוע והרכיב הפנימי מנוהלים בנפרד ואינם חלק ממצגת הבחינה.</div><h2>איך מתרגלים?</h2><p>40 אתגרים מקוריים, עם תשובה לדוגמה בשקף נפרד. בשאלות אירוע ואנסין נדרשים ציטוט רלוונטי וקישור להגדרה. במאמן ה־AI מתרגלים תרחיש חדש, שאלה אחת בכל פעם; ההערכה היא לימודית ואינה ציון רשמי.</p><p><a class="button-link" href="./ai-coach.html">פתיחת מאמן השאלות החדשות</a></p><h2>מקורות והבדלים בין גרסאות</h2><p>לכל מסמך יש שנה ותפקיד. חלק מקישורי משרד החינוך החזירו שגיאה בפתיחה חוזרת; תוכן המקורות שסומנו כאן נקרא באחזור המסמכים, אך לא כולם זמינים בכל ניסיון הורדה.</p><ol class="sources">__SOURCES__</ol><h2>בדיקת הכיסוי</h2><p>הושוותה רשימת הנושאים למסמכי תוכנית הליבה, נבדקו ההגדרות והדוגמאות ונבדקה הפרדה בין שאלות לתשובות. הוספו פירוט זכויות חברתיות, דרכי קבלת אזרחות, סמלי המדינה, תחומי הסטטוס קוו ותרגול איזון בין זכויות.</p><p><a href="./study-notes.txt" download>סיכום הלימוד להורדה</a> · <a href="./">חזרה למצגת</a></p><p class="civics-created">נוצר ונבדק: יום ראשון, י״ט בכסלו תשפ״ז (29.11.2026)</p></main></body></html>'''
page=page.replace('__COUNTS__',f'{len(slides)} שקפים · 13 פרקים · 40 אתגרים ו־40 תשובות לדוגמה').replace('__TOPICS__','\n'.join(cards)).replace('__SOURCES__',sources)
(ROOT/'coverage.html').write_text(page+'\n')
(ROOT/'coverage-map.json').write_text(json.dumps({'status':course['scopeStatus'],'topics':map_rows,'excluded':'אשכולות'},ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'coveredTopics':len(map_rows),'missingTags':0,'slides':len(slides)},ensure_ascii=False))
