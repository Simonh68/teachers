"""Build the linear beginner-to-practice path from the reviewed full course.

Navigation is provided by the central Teachers deck. This generator owns only
local learning content and a mapping back to the unchanged full slide numbers.
"""
from pathlib import Path
from html import escape, unescape
import json
import re

from beginner_lessons import BEGINNER_LESSONS
from focus_2027 import FOCUS_SOURCE, paragraph_content

ROOT = Path(__file__).resolve().parents[1]


def plain(value):
    value = re.sub(r'</(?:p|li|h[1-6]|blockquote)>', '\n', value)
    value = unescape(re.sub(r'<[^>]+>', '', value))
    return re.sub(r'\n{3,}', '\n\n', value).strip()


def build():
    course = json.loads((ROOT / 'course.json').read_text(encoding='utf-8'))
    focused = [slide for slide in course['slides'] if slide['examScope'] != 'enrichment']
    questions = [slide for slide in focused if slide['type'] == 'challenge']
    practice_numbers = {slide['questionId']: number for number, slide in enumerate(questions, 1)}
    total = len(BEGINNER_LESSONS) + len(focused) + 1
    steps = []
    for number, lesson in enumerate(BEGINNER_LESSONS, 1):
        steps.append({
            'kind': 'beginner', 'title': lesson['title'],
            'topic': 'מתחילים מהבסיס', 'body': lesson['body'].strip(),
            'label': f'לימוד מהבסיס · יחידה {number} מתוך {len(BEGINNER_LESSONS)}',
            'sourceSlides': lesson['sourceSlides'],
        })

    overrides = {
        1: ('מכאן לומדים ומתרגלים ברצף', '''
<p>הכרנו את מושגי הבסיס וראינו איך בונים תשובה. מכאן נעמיק בנושאי האזרחות, לפי סדר קבוע.</p>
<ol class="steps"><li><strong>לומדים:</strong> קוראים הסבר ומזהים את הרעיון המרכזי.</li><li><strong>מנסים:</strong> עונים בקול או בכתב על מקרה חדש.</li><li><strong>בודקים:</strong> פותחים את תשובת הדוגמה ומשווים לניסיון שלנו.</li><li><strong>ממשיכים:</strong> עוברים לנושא הבא עם אותו כפתור ״המשך״.</li></ol>
<p>אין צורך לבחור פרק. אפשר לעצור בכל שלב; בכניסה הבאה מאותו דפדפן נחזור לצעד האחרון.</p>
<p class="civics-note">המסלול מכין לשאלון 34271, רכיב חיצוני של 70%, ללא שאלת אשכול. התרגילים מקוריים ותשובות הדוגמה אינן מחוון רשמי.</p>'''),
        2: ('איך לומדים כדי שאפשר יהיה לענות לבד?', '''
<p><strong>אחרי הסבר:</strong> נסו לומר את הרעיון במילים שלכם. אם מילה אינה ברורה, קראו שוב את המשפט שבו היא מוסברת.</p>
<p><strong>בשקף תרגול:</strong> עצרו ונסחו ניסיון משלכם לפני לחיצה על ״לתשובה לדוגמה״. מותר להיעזר בהסבר הקודם כשעדיין לומדים.</p>
<p><strong>בשקף תשובה:</strong> השוו את ההגדרה, הפרט מהמקרה והקישור ביניהם. תקנו את הניסיון שלכם, ואז המשיכו.</p>
<p class="civics-note">המעבר בין השקפים שומר את המקום. הוא אינו בדיקה שהחומר כבר הובן; ההסבר והניסיון העצמאי הם חלק מהלימוד.</p>'''),
        143: ('היקף הלימוד והנחיות הבחינה', '''
<p>המסלול כולל את החלקים שבמיקוד תשפ״ז שנקרא בארבעת עמודי מסמך משרד החינוך מיולי 2026, בעותק מצולם באתר המורה ארנון בן־דור. ה־PDF המקורי לא היה זמין להשוואה ישירה.</p>
<p>חלקי ההעשרה שמחוץ למיקוד אינם נכללים במסלול הרציף. הם נשמרו במצגת המלאה לעיון נוסף.</p>
<p><strong>כללי הבחירה והניקוד הסופיים לתשפ״ז עדיין טעונים אימות.</strong> התרגול מפתח מיומנויות תשובה ואינו מדמה חלוקת נקודות רשמית. בבחינה פועלים לפי ההוראות בשאלון שיימסר.</p>
<p class="civics-note">ממשיכים עכשיו להשלמות שבמיקוד ולתרגול המסכם. <a href="./coverage.html">פירוט המקורות ומצב האימות</a>.</p>'''),
        172: ('המקורות שמאחורי הלימוד', '''
<p>ההסברים והתרגילים נכתבו מחדש לצורך למידה. <a href="./coverage.html">מפת המקורות והמיקוד</a> מפרטת את המקורות לכל נושא ואת ההשמטות לשנה זו.</p>
<p>התרגילים ותשובות הדוגמה הם כלי לימוד. כללי הבחירה והניקוד הסופיים לתשפ״ז עדיין טעונים אימות.</p>
<p>אפשר לשמור גם את <a href="./beginner-notes.txt" download>יחידות הבסיס</a> ואת <a href="./study-notes.txt" download>סיכום הלימוד שבמיקוד</a>. הם זמינים לעיון נוסף ואינם נדרשים כדי להמשיך כאן.</p>
<p class="civics-note">לחיצה על ״המשך״ תוביל לסיום המסלול. חומר הלימוד אינו קובע רישום לבחינה, ביצוע אישי או זכאות לבגרות.</p>'''),
    }
    for slide in focused:
        number = slide['number']
        kind = {'challenge': 'question', 'model-answer': 'answer'}.get(slide['type'], 'lesson')
        title, body = overrides.get(number, (slide['title'], paragraph_content(slide, for_notes=True)))
        if number == 171:
            body = re.sub(r'<p>כעת פתחו את .*?</p>', '<p>השוו את הניסיון שלכם לרשימה, ותקנו פרט אחד שעדיין חסר. ממשיכים למקורות ולסיום המסלול.</p>', body, flags=re.S)
        practice = practice_numbers.get(slide.get('questionId'))
        label = 'לומדים ומבינים'
        if kind == 'question':
            label = f'תרגול {practice} מתוך {len(questions)} · נסו בעצמכם'
        elif kind == 'answer':
            label = f'תרגול {practice} מתוך {len(questions)} · תשובה לדוגמה'
            body += '<p class="civics-note">השוו לניסיון שלכם: מה היה מדויק, ומה תרצו לתקן? אחרי התיקון ממשיכים לצעד הבא.</p>'
        steps.append({
            'kind': kind, 'title': title, 'body': body.strip(),
            'topic': re.sub(r'^\d+\s*·\s*', '', slide['chapter']), 'label': label,
            'sourceSlide': number, 'questionId': slide.get('questionId'),
            'practiceNumber': practice,
        })
    steps.append({
        'kind': 'finish', 'title': 'הגעתם לסוף מסלול הלמידה', 'topic': 'סיום המסלול',
        'label': f'סיום · {total} צעדים במסלול',
        'body': f'''
<p>המסלול כלל <strong>{len(BEGINNER_LESSONS)} יחידות בסיס</strong>, הסברים לפי נושאים ו־<strong>{len(questions)} תרגולים עם תשובות לדוגמה</strong>.</p>
<p>כדאי לעצור ולבחור מושג אחד: האם אפשר להסביר אותו במילים שלכם וליישם אותו במקרה אחר? אם עדיין צריך עזרה, אפשר לחזור עם ״הקודם״ או להתחיל את המסלול מחדש.</p>
<div class="civics-box"><h3>הצעד הבא: ליישם במקרה חדש</h3><p>מאמן הלמידה מתחיל בהסבר ובבדיקת הבנה, ורק אחר כך מציג שאלה חדשה. אם כבר למדתם כאן, ציינו למאמן את הנושא שבו תרצו לתרגל.</p><p><a class="learning-finish-link" href="./ai-coach.html">פתיחת מאמן הלמידה והתרגול</a></p></div>
<p class="civics-note">הגעתם לסוף התוכן. שמירת המקום אינה אישור לשליטה בחומר או להשלמת חובה לימודית.</p>'''.strip(),
    })

    rows, mapping = [], []
    for number, step in enumerate(steps, 1):
        if step['kind'] == 'question':
            answer = steps[number]
            assert answer['kind'] == 'answer' and answer['questionId'] == step['questionId'], 'Question and answer must stay adjacent'
        classes = 'slide ' + {'question': 'challenge', 'answer': 'model-answer'}.get(step['kind'], 'explain')
        source_attribute = f' data-source-slide="{step["sourceSlide"]}"' if step.get('sourceSlide') else ''
        rows.append(f'<section id="slide-{number}" class="{classes}" data-learning-topic="{escape(step["topic"], quote=True)}" data-learning-kind="{step["kind"]}"{source_attribute}><div class="frame"><div class="slide-meta"><p class="eyebrow">{escape(step["label"])}</p></div><h2 class="civics-title">{escape(step["title"])}</h2><div class="civics-body">{step["body"]}</div></div></section>')
        mapping.append({'step': number, **{key: value for key, value in step.items() if key != 'body' and value is not None}})
    (ROOT / 'learn-slides.html').write_text('<meta name="robots" content="noindex,nofollow,noarchive">\n\n' + '\n\n'.join(rows) + '\n', encoding='utf-8')
    (ROOT / 'learn-map.json').write_text(json.dumps({
        'questionnaire': '34271', 'courseKey': 'linear-v1', 'steps': len(steps),
        'beginnerLessons': len(BEGINNER_LESSONS), 'focusSourceSlides': len(focused),
        'practices': len(questions), 'fullCourseSlides': len(course['slides']),
        'answerRulesVerified': False, 'focusSource': FOCUS_SOURCE, 'map': mapping,
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    notes = ['אזרחות 34271 — מתחילים מהבסיס',
             'שמונה יחידות לימוד עם דוגמאות מוסברות לפני אימון תשובות.',
             'הדוגמאות מקוריות ונכתבו לצורך לימוד. הן אינן השאלות או התשובות של 40 אתגרי המצגת.',
             'הגדרות הבסיס נשענות על חומר הלימוד שנבדק במצגת ועל מפת המקורות: https://simonh68.github.io/teachers/study/bagrut-ac9ede0015a1eaef/civics-34271/coverage.html',
             'מיקוד יולי 2026 נקרא בעותק מצולם מלא. כללי הבחירה והניקוד הסופיים לתשפ״ז עדיין טעונים אימות. אין להמציא ניקוד או מספר שאלות לבחירה.']
    for number, lesson in enumerate(BEGINNER_LESSONS, 1):
        body = re.sub(r'<p class="[^"]*learning-site-instructions[^"]*">.*?</p>', '', lesson['body'], flags=re.S)
        notes.extend(['\n' + f'יחידה {number}: {lesson["title"]}', plain(body)])
    (ROOT / 'beginner-notes.txt').write_text('\n\n'.join(notes) + '\n', encoding='utf-8')
    print(json.dumps({'learningSteps': len(steps), 'beginnerLessons': len(BEGINNER_LESSONS), 'focusSlides': len(focused), 'practices': len(questions)}, ensure_ascii=False))


if __name__ == '__main__':
    build()
