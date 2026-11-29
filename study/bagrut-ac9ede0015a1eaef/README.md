# Independent study hub

This directory is owned by the `work/bagrut-hub` scope. The central publisher copies this directory into the Teachers Pages artifact without merging branch history.

The hub is deliberately absent from the public class catalogues and navigation. Its HTML has `noindex,nofollow,noarchive`; this is an unlisted address, not an authentication mechanism. Do not put student names, grades, personal completion records, or private documents in these files.

## Content

`data.json` is the content source. `subjects` contains the subject menus and their `modules`; each module has a `resources` array for future lessons. Add a learning resource as `{ "title": "…", "url": "…", "description": "…", "created": "YYYY-MM-DD" }`. `created` is optional and must be an evidenced creation date. Relative resource URLs are resolved from this directory. Keep stable subject and module IDs so existing direct links continue to work.

Deep links use `#subject/<id>` and `#module/<subject-id>/<module-id>`. Calendar routes are `#calendar/winter`, `#calendar/summer`, and `#calendar/school`.

`route: "alternative"` modules are collapsed in a separate section and omitted from the combined calendar. They must not be counted as additional obligations of the expanded route. Missing external symbols remain pending; school-only components with no national symbol are labeled accordingly.

Dates use ISO `YYYY-MM-DD`. The interface formats them using the Hebrew calendar and the Asia/Jerusalem timezone, showing the Gregorian date in parentheses. A calendar `window: true` with optional `endDate` is a national exam window, not a personal school appointment; the nearest written Bagrut date excludes such windows. Sources may omit a URL. School events do not establish the student's level, questionnaire, or personal registration.

No analytics, login, personal storage, or remote presentation control is included. This is a menu and calendar, not a teaching slide deck.
