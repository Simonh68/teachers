# Independent study hub

This directory is owned by the `work/bagrut-hub` scope. The central publisher copies this directory into the Teachers Pages artifact without merging branch history.

The hub is deliberately absent from the public class catalogues and navigation. Its HTML has `noindex,nofollow,noarchive`; this is an unlisted address, not an authentication mechanism. Do not put student names, grades, personal completion records, or private documents in these files.

## Content

`data.json` is the content source. `subjects` contains the subject menus and their `modules`; each module has a `resources` array for future lessons. Add a learning resource as `{ "title": "…", "url": "…", "description": "…", "created": "YYYY-MM-DD" }`. `created` is optional and must be an evidenced creation date. Relative resource URLs are resolved from this directory. Keep stable subject and module IDs so existing direct links continue to work.

Deep links use `#subject/<id>` and `#module/<subject-id>/<module-id>`. Calendar routes are `#calendar/winter`, `#calendar/summer`, and `#calendar/school`.

`route: "alternative"` modules are collapsed in a separate section and omitted from the combined calendar. They must not be counted as additional obligations of the expanded route. Missing external symbols remain pending; school-only components with no national symbol are labeled accordingly.

Dates use ISO `YYYY-MM-DD`. The interface formats them using the Hebrew calendar and the Asia/Jerusalem timezone, showing the Gregorian date in parentheses. A calendar `window: true` with optional `endDate` is a national exam window, not a personal school appointment; the nearest written Bagrut date excludes such windows. Sources may omit a URL. School events do not establish the student's level, questionnaire, or personal registration.

The calendar includes Bagrut examinations (including oral exam windows) and school mock examinations only. Every `schoolEvents` entry must have `kind: "מתכונת"`; ordinary classroom or grade tests must not be added. General education, community involvement and physical education are outside this hub's displayed subject list.

The home page shows up to five upcoming events, consolidating questionnaires or grades that share the same subject, date, time and event type. Alternative routes are excluded. Open oral-exam windows remain visible through their last date. The list refreshes when the Jerusalem date changes and when the tab becomes visible, without resetting the subject search or page scroll.

Mathematics has a separate home-page panel showing all its exams and mocks from one calendar month before each event until its last date. Subtract one month from the exam date and clamp to the last day of the preceding month; do not substitute a fixed 30-day duration. This on-page date calculation does not itself send notifications.

Thought-study resources distinguish the current 5787 focus from historical practice papers and general summaries. Existing Drive links retain their permissions and are labeled as requiring an authorized account. Do not infer a selected external chapter or an assigned internal task from a resource being listed.

No analytics, login, personal storage, or remote presentation control is included. This is a menu and calendar, not a teaching slide deck.
