"""Attach anonymous counters only to published, catalogued HTML materials."""
import html
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path("public").resolve()
tracked = set()
# Live entry is independent of teacher visit tracking. Keep the unlisted demo unlisted.
follow = {root / 'grade9/football-demo/index.html': ('9', 'grade9-football-demo')}
for manifest in sorted((root / "data").glob("grade*.json")):
    data = json.loads(manifest.read_text())
    for item in data["materials"]:
        url = urlsplit(item["url"])
        if url.scheme or url.netloc or url.path.startswith("/"):
            continue
        path = (root / unquote(url.path)).resolve()
        if not path.is_relative_to(root):
            continue
        if path.is_dir():
            path = path / "index.html"
        if item.get("live") is True:
            room = str(data["grade"])
            if room == "12":
                room += "speakers" if item["unit"] == "speakers" else "four"
            value = (room, item["id"])
            # When several lessons share a file, fall back to the class entrance.
            if path in follow and follow[path]!=value:
                value = (room, '') if follow[path][0]==room else ('','')
            follow[path] = value
        if path.suffix.lower() not in {".html", ".htm"} or not path.is_file() or path in tracked:
            continue
        source = path.read_text(encoding="utf-8")
        index = source.lower().rfind("</body>")
        if index < 0:
            index = source.lower().rfind("</html>")
        if index < 0:
            index = len(source)
        attribute = html.escape("/teachers/" + url.path, quote=True)
        tag = f'<script defer src="https://englishfornoar.co.il/teacher-visits.js" data-material="{attribute}"></script>'
        path.write_text(source[:index] + tag + source[index:], encoding="utf-8")
        tracked.add(path)
print(f"Connected {len(tracked)} catalogue pages.")
if not tracked:
    raise SystemExit("No catalogue pages found")

# Independent class branches are overlaid at build time. Keep the permanent
# student entrances on the same live-priority policy as the catalogue tabs.
entries = {f"grade{g}":str(g) for g in range(7,12)}
entries.update({"grade10/group-a":"10", "grade10/group-a/library":"10",
                "grade11/five-units":"11", "grade12/four-units":"12four",
                "grade12/english-speakers":"12speakers"})
for directory, room in entries.items():
    path = root / directory / "index.html"
    follow.setdefault(path, (room, ''))
for path, (room, lesson) in follow.items():
    if room and path.is_file() and path.suffix.lower() == '.html':
        source = path.read_text(encoding="utf-8")
        topic = f' data-lesson="{html.escape(lesson, quote=True)}"' if lesson else ''
        tag = f'<script defer src="/teachers/live/follow.js?v=4" data-class="{room}"{topic}></script>'
        if "live/follow.js" not in source and "</body>" in source.lower():
            at = source.lower().rfind("</body>")
            path.write_text(source[:at]+tag+source[at:], encoding="utf-8")
