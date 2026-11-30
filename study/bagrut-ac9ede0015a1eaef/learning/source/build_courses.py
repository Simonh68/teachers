"""Build self-contained teaching content. Shared/deck owns slide navigation."""
import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
VERSION = '20261130-local-learning'
KINDS = {'intro': 'מתחילים', 'lesson': 'לומדים ומבינים', 'example': 'דוגמה מוסברת', 'question': 'מנסים בעצמנו', 'answer': 'תשובה לדוגמה', 'summary': 'מסכמים', 'finish': 'הגענו לסיום'}
SCOPE_LEADS = {
    'thought': 'פרקים ב׳, ו׳, ז׳ לפי בחירת המורה. מסלול הסבר ותרגול; נותרו השלמות נקודתיות של מקורות.',
    'bible': 'יחידות יסוד נבחרות בתנ״ך. נדרשת רשימת הפרקים של בית הספר כדי להשלים התאמה לחומר הבחינה.',
    'torah': 'יחידות יסוד בתורה שבעל פה ובבית, חינוך ומשפחה. להשלמת ההתאמה לבחינה נדרשת רשימת החומר של בית הספר, ובגמרא גם המסכת והדפים.',
}


def esc(value):
    return html.escape(str(value), quote=True)


def validate(course):
    assert course['id'] in {'thought', 'bible', 'torah'}
    for field in ['title', 'subtitle', 'scopeNote']:
        assert course.get(field), field
    sources = {s['id']: s for s in course['sources']}
    assert len(sources) == len(course['sources'])
    for source in sources.values():
        assert urlsplit(source['url']).scheme == 'https'
        assert source['title'] and source['note']
    units = {u['id']: u for u in course['units']}
    assert len(units) == len(course['units'])
    ids = [step['id'] for step in course['steps']]
    assert len(ids) == len(set(ids)) and len(ids) >= 10
    assert all(re.fullmatch(r'[a-z0-9][a-z0-9-]*', sid) for sid in ids)
    question_pairs = set()
    seen_lessons = set()
    for index, step in enumerate(course['steps']):
        assert step['unit'] in units, step['id']
        assert step['kind'] in KINDS, step['id']
        assert step['title'] and step['blocks']
        assert all(source in sources for source in step.get('sourceIds', [])), step['id']
        if step['kind'] in {'lesson', 'example'}:
            seen_lessons.add(step['unit'])
        if step['kind'] == 'question':
            assert step['unit'] in seen_lessons, 'Question before teaching: ' + step['id']
            assert step.get('pairId') and step['pairId'] not in question_pairs
            question_pairs.add(step['pairId'])
            answer = course['steps'][index + 1]
            assert answer['kind'] == 'answer' and answer.get('pairId') == step['pairId']
            assert answer['unit'] == step['unit']
        if step['kind'] == 'answer':
            assert index > 0 and course['steps'][index - 1]['kind'] == 'question'
            assert course['steps'][index - 1]['pairId'] == step.get('pairId')
        for block in step['blocks']:
            assert block['type'] in {'p', 'source', 'list', 'example', 'note'}, step['id']
            if block['type'] == 'source':
                assert block['sourceId'] in sources and block['ref'] and block['text']
            elif block['type'] in {'p', 'note'}:
                assert block.get('text')
            elif block['type'] == 'list':
                assert block.get('items') and all(isinstance(x, str) for x in block['items'])
            else:
                assert block.get('title') and block.get('paragraphs')
    return sources, units, len(question_pairs)


def block_html(block, notes=False):
    kind = block['type']
    if kind == 'p':
        return '<p>' + esc(block['text']) + '</p>'
    if kind == 'source':
        return '<blockquote><span class="source-ref">' + esc(block['ref']) + '</span><span class="source-text">' + esc(block['text']) + '</span></blockquote>'
    if kind == 'list':
        return '<ul>' + ''.join('<li>' + esc(item) + '</li>' for item in block['items']) + '</ul>'
    if kind == 'example':
        return '<div class="' + ('example' if notes else 'civics-box') + '"><h3>' + esc(block['title']) + '</h3>' + ''.join('<p>' + esc(text) + '</p>' for text in block['paragraphs']) + '</div>'
    return '<div class="' + ('note' if notes else 'study-note') + '"><p>' + esc(block['text']) + '</p></div>'


def source_links(step, sources, notes=False):
    ids = list(dict.fromkeys(step.get('sourceIds', []) + [b['sourceId'] for b in step['blocks'] if b['type'] == 'source']))
    if not ids:
        return ''
    links = []
    for sid in ids:
        url = ('#source-' if notes else './notes.html#source-') + sid
        extra = '' if notes else ' target="_blank" rel="noopener"'
        links.append('<a href="' + esc(url) + '"' + extra + '>' + esc(sources[sid]['title']) + '</a>')
    return '<p class="' + ('sources' if notes else 'study-source') + '">מקורות: ' + ' · '.join(links) + '</p>'


def page_head(title, styles):
    return '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#07111f"><title>' + esc(title) + '</title>' + ''.join('<link rel="stylesheet" href="' + esc(style) + '">' for style in styles) + '</head>'


def build(course):
    sources, units, pairs = validate(course)
    output = ROOT / course['id']
    output.mkdir(parents=True, exist_ok=True)
    steps = course['steps'][:]
    steps.append({'id': 'course-finish', 'unit': steps[-1]['unit'], 'kind': 'finish', 'title': 'סיימתם את מסלול הלימוד', 'blocks': [
        {'type': 'p', 'text': 'עברתם על המקורות, ההסברים והתרגול שבמסלול. עכשיו חזרו במילים שלכם על הרעיונות המרכזיים, ובדקו אילו תשובות תרצו לשפר.'},
        {'type': 'note', 'text': course['scopeNote']},
    ]})
    sections = []
    for number, step in enumerate(steps, 1):
        unit = units[step['unit']]
        classes = 'slide ' + ('challenge' if step['kind'] == 'question' else 'model-answer' if step['kind'] == 'answer' else '')
        body = ''.join(block_html(block) for block in step['blocks'])
        if number == 1 and not any(block['type'] == 'note' for block in step['blocks']):
            body += '<div class="study-note"><p>' + esc(course['scopeNote']) + '</p></div>'
        if step['kind'] == 'question':
            body += '<p class="civics-note">נסו לענות בקול או בכתב. לאחר מכן עברו לתשובה לדוגמה.</p>'
        if step['kind'] == 'finish':
            body += '<p class="study-reading-link"><a href="./notes.html">כל החומר לקריאה וחזרה</a></p><p class="study-reading-link"><a href="../../#subject/' + course['id'] + '">חזרה לחומרי המקצוע</a></p>'
        sections.append('<section class="' + classes + '" id="slide-' + str(number) + '" data-study-step="' + esc(step['id']) + '" data-learning-kind="' + step['kind'] + '" data-learning-topic="' + esc(unit['title']) + '" hidden><div class="frame"><div class="slide-meta"><span class="eyebrow">' + esc(KINDS[step['kind']]) + '</span></div><h2 class="civics-title">' + esc(step['title']) + '</h2><div class="civics-body">' + body + '</div>' + source_links(step, sources) + '</div></section>')
    title = course['title'] + ' — לומדים צעד אחר צעד'
    header = '<header class="learning-header"><div class="learning-topline"><a class="learning-home" href="../../#subject/' + course['id'] + '">' + esc(course['title']) + ' · ' + esc(course['subtitle']) + '</a><a class="learning-restart" href="#slide-1">התחלה מחדש</a></div><p class="learning-topic" id="learning-topic">טוען את מסלול הלימוד…</p><p class="learning-save-note" id="learning-save-note" hidden></p></header>'
    nav = '<nav class="nav learning-nav" aria-label="התקדמות במסלול"><button type="button" class="learning-previous" data-step="-1" aria-label="לצעד הקודם" disabled>הקודם</button><div class="learning-position"><span class="learning-count"><span>צעד</span> <span class="progress" id="counter" dir="ltr" aria-live="polite">…</span></span><span class="learning-kind" id="learning-kind">לימוד מודרך</span></div><button type="button" class="learning-next" id="learning-next" data-step="1" disabled><span id="learning-next-label">המשך</span></button></nav><div class="progress-track" aria-hidden="true"><div class="progress-fill"></div></div>'
    styles = ['/teachers/shared/deck/standard.css?v=' + VERSION, '../../civics-34271/civics.css?v=' + VERSION, '../../civics-34271/learning.css?v=20261130-layout', '../reader.css?v=' + VERSION]
    fallback = '<div class="civics-loading" id="reader-loading" role="status"><strong>פותחים את מסלול הלימוד…</strong><p>אפשר ללמוד את כל החומר גם בעמוד קריאה אחד, ללא דפדוף.</p><a href="./notes.html">פתיחת כל חומר הלימוד לקריאה</a></div>'
    html_doc = '<!doctype html>\n<html lang="he" dir="rtl" data-deck-layout="natural" data-study-course="' + course['id'] + '" data-phone-remote-disabled>' + page_head(title, styles) + '<body class="linear-learning study-reader">' + header + '<main class="stage" aria-label="' + esc(title) + '" aria-busy="true">' + fallback + '\n'.join(sections) + '</main>' + nav + '<script src="../reader.js?v=' + VERSION + '"></script></body></html>\n'
    (output / 'index.html').write_text(html_doc, encoding='utf-8')

    notes = []
    last_unit = None
    appeared_units = set()
    for number, step in enumerate(course['steps'], 1):
        if step['unit'] != last_unit:
            if last_unit is not None:
                notes.append('</section>')
            last_unit = step['unit']
            anchor = 'unit-' + last_unit if last_unit not in appeared_units else 'unit-' + last_unit + '-return-' + str(number)
            appeared_units.add(last_unit)
            notes.append('<section class="unit" id="' + esc(anchor) + '"><h2>' + esc(units[last_unit]['title']) + '</h2><p>' + esc(units[last_unit]['description']) + '</p>')
        inner = ''.join(block_html(block, True) for block in step['blocks']) + source_links(step, sources, True)
        if step['kind'] == 'answer':
            notes.append('<details class="answer" id="step-' + esc(step['id']) + '"><summary>' + esc(step['title']) + '</summary>' + inner + '</details>')
        else:
            notes.append('<article class="lesson" id="step-' + esc(step['id']) + '"><p class="step-label">צעד ' + str(number) + ' · ' + esc(KINDS[step['kind']]) + '</p><h3>' + esc(step['title']) + '</h3>' + inner + '</article>')
    notes.append('</section>')
    source_list = '<section class="unit" id="sources"><h2>מקורות וקישורים להרחבה</h2><p>המקורות וההסברים הדרושים ליחידות שבחוברת מופיעים כאן בתוך האתר. הקישורים להלן נועדו לעיון נוסף ולבדיקת המקור.</p><ol class="source-list">' + ''.join('<li id="source-' + esc(s['id']) + '"><a href="' + esc(s['url']) + '" target="_blank" rel="noopener noreferrer">' + esc(s['title']) + '</a><p>' + esc(s['note']) + '</p></li>' for s in course['sources']) + '</ol></section>'
    contents = '<nav class="contents" aria-label="תוכן עניינים לקריאה">' + ''.join('<a href="#unit-' + esc(u['id']) + '">' + esc(u['title']) + '</a>' for u in course['units']) + '</nav>'
    coverage = '<details class="coverage" id="coverage"><summary>פירוט היקף הלימוד ומה נדרש להשלים</summary><p>' + esc(course['scopeNote']) + '</p></details>'
    notes_doc = '<!doctype html>\n<html lang="he" dir="rtl" data-phone-remote-disabled>' + page_head(course['title'] + ' — חומר הלימוד לקריאה', ['../notes.css?v=' + VERSION]) + '<body><header><a class="return" href="../../#subject/' + course['id'] + '">חזרה לחומרי המקצוע</a><h1>' + esc(course['title']) + '</h1><p class="subtitle">' + esc(course['subtitle']) + '</p><p class="scope">' + esc(SCOPE_LEADS[course['id']]) + '</p><p><a class="start" href="./">התחלה או המשך הלימוד ברצף</a></p>' + coverage + contents + '</header><main>' + ''.join(notes) + source_list + '</main><footer>הסברים ותרגילים מקוריים ללמידה · עודכן 30.11.2026. מעבר בחומר אינו אישור רישום, ביצוע בחינה או זכאות.</footer></body></html>\n'
    (output / 'notes.html').write_text(notes_doc, encoding='utf-8')
    manifest = {'id':course['id'], 'title':course['title'], 'steps':len(steps), 'questions':pairs, 'units':len(course['units']), 'sources':len(sources), 'stepMap':[{'number':i,'id':s['id'],'unit':s['unit'],'kind':s['kind']} for i,s in enumerate(steps,1)]}
    (output / 'map.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return {key:value for key,value in manifest.items() if key != 'stepMap'}


if __name__ == '__main__':
    results = []
    for path in sorted((ROOT / 'content').glob('*.json')):
        results.append(build(json.loads(path.read_text(encoding='utf-8'))))
    assert {item['id'] for item in results} == {'thought', 'bible', 'torah'}, 'Three courses are required'
    print(json.dumps(results, ensure_ascii=False, indent=2))
