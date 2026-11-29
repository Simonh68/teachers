"""Map the July 2026 focus facsimile to retained lessons and enrichment."""
from pathlib import Path
import json
from html import escape
from focus_2027 import FOCUS_SOURCE, TOPIC_OMISSIONS, FULLY_OMITTED_TOPICS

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
(FOCUS_SOURCE['title'], FOCUS_SOURCE['url'], FOCUS_SOURCE['evidence'] + ' זהו מקור סימון ההשמטות במצגת. המסמך עצמו מציין יולי 2026; כללי המענה אינם חלק מארבעת העמודים שנקראו.'),
('מיקוד שאלון 34271 — תשפ״ו, יולי 2025', 'https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/mikudlemidataspavoldseven.pdf', 'מקור למפת הנושאים ולהבחנה בין תוכנית הליבה לבין ההשמטות שנקבעו לתשפ״ו. אין לראות בו אישור להשמטות בתשפ״ז.'),
('כלי עזר רשמי מוקדם לתשפ״ז — 34271, בערבית, יולי 2025', 'https://meyda.education.gov.il/files/Mazkirut_Pedagogit/ezrachut/cliezerarabicseventaspaz.pdf', 'תכנון מוקדם של חומר הליבה. סימון ההשמטות כאן מתבסס על מסמך יולי 2026 המאוחר יותר, ולא על תכנון זה.'),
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
    scope = 'enrichment' if i in FULLY_OMITTED_TOPICS else ('mixed' if i in TOPIC_OMISSIONS else 'focus')
    labels = {'focus':'במיקוד', 'mixed':'במיקוד בחלקו', 'enrichment':'העשרה · מחוץ למיקוד'}
    slide_labels = {'focus':'לימוד', 'mixed':'יש פסקת העשרה מסומנת', 'enrichment':'העשרה'}
    links=''.join(f'<li><a href="./#slide-{s["number"]}">{escape(s["title"])}</a> <small>שקף {s["number"]} · {slide_labels[s["examScope"]]}</small></li>' for s in matched)
    omission = TOPIC_OMISSIONS.get(i, '')
    note = f'<p class="omission"><strong>ההשמטה בתשפ״ז:</strong> {escape(omission)}</p>' if omission else ''
    cards.append(f'<details class="topic"><summary><span>{i:02}</span> {escape(title)} <small>{labels[scope]} · {len(matched)} שקפי לימוד</small></summary>{note}<ul>{links}</ul></details>')
    map_rows.append(dict(number=i,topic=title,tags=tags,examScope=scope,omitted=omission,slides=[s['number'] for s in matched],focusSlides=[s['number'] for s in matched if s['examScope']!='enrichment'],enrichmentSlides=[s['number'] for s in matched if s['examScope']=='enrichment']))
sources=''.join(f'<li><a href="{escape(u)}" target="_blank" rel="noopener noreferrer">{escape(t)}</a><p>{escape(n)}</p></li>' for t,u,n in SOURCES)
page = Path(__file__).with_name('coverage-template.html').read_text()
counts = f'{len(slides)} שקפים · 13 פרקים · 40 אתגרים ו־40 תשובות לדוגמה'
enrichment = sum(s['examScope']=='enrichment' for s in slides)
mixed = sum(s['examScope']=='mixed' for s in slides)
page = page.replace('__COUNTS__', counts).replace('__TOPICS__', '\n'.join(cards)).replace('__SOURCES__', sources).replace('__ENRICHMENT__', str(enrichment)).replace('__MIXED__', str(mixed))
(ROOT/'coverage.html').write_text(page+'\n')
(ROOT/'coverage-map.json').write_text(json.dumps({'status':course['scopeStatus'],'focusSource':FOCUS_SOURCE,'topics':map_rows,'excluded':'אשכולות','enrichmentSlides':[s['number'] for s in slides if s['examScope']=='enrichment'],'mixedSlides':[s['number'] for s in slides if s['examScope']=='mixed']},ensure_ascii=False,indent=2)+'\n')

print(json.dumps({'coveredTopics':len(map_rows),'missingTags':0,'slides':len(slides)},ensure_ascii=False))
