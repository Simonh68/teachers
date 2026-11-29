# Independent study hub

This directory is owned by the `work/bagrut-hub` scope. The central publisher copies this directory into the Teachers Pages artifact without merging branch history.

The hub is deliberately absent from the public class catalogues and navigation. Its HTML has `noindex,nofollow,noarchive`; this is an unlisted address, not an authentication mechanism. Do not put student names, grades, personal completion records, or private documents in these files.

## Content

`data.json` is the content source. `subjects` contains the subject menus and their `modules`. Both a subject and a module may have a `resources` array. Subject resources appear before the module list on the subject page and are also included in every module of that subject. Subject resources appear first on a module page; resources with the same resolved URL appear only once, retaining the first entry.

Add a learning resource as `{ "title": "…", "url": "…", "description": "…", "paragraphs": ["…", "…"], "created": "YYYY-MM-DD" }`. `description` remains the short description; optional `paragraphs` are rendered as separate escaped paragraphs for longer messages. `created` is optional and must be an evidenced creation date. `dateAdded` may be retained as metadata but is not displayed as a creation date. Relative resource URLs are resolved from this directory. Keep stable subject and module IDs so existing direct links continue to work.

Deep links use `#subject/<id>` and `#module/<subject-id>/<module-id>`. Calendar routes are `#calendar/winter`, `#calendar/summer`, and `#calendar/school`.

`route: "alternative"` modules are collapsed in a separate section and omitted from the combined calendar. They must not be counted as additional obligations of the expanded route. Missing external symbols remain pending; school-only components with no national symbol are labeled accordingly.

Dates use ISO `YYYY-MM-DD`. The interface formats them using the Hebrew calendar and the Asia/Jerusalem timezone, showing the Gregorian date in parentheses. A calendar `window: true` with optional `endDate` is a national exam window, not a personal school appointment; the nearest written Bagrut date excludes such windows. Sources may omit a URL. School events do not establish the student's level, questionnaire, or personal registration.

The calendar includes Bagrut examinations (including oral exam windows) and school mock examinations only. Every `schoolEvents` entry must have `kind: "מתכונת"`; ordinary classroom or grade tests must not be added. General education, community involvement and physical education are outside this hub's displayed subject list.

The home page shows up to five upcoming events, consolidating questionnaires or grades that share the same subject, date, time and event type. Alternative routes are excluded. Open oral-exam windows remain visible through their last date. The list refreshes when the Jerusalem date changes and when the tab becomes visible, without resetting the subject search or page scroll.

Mathematics has a separate home-page panel showing all its exams and mocks from one calendar month before each event until its last date. Subtract one month from the exam date and clamp to the last day of the preceding month; do not substitute a fixed 30-day duration. This on-page date calculation does not itself send notifications.

Thought-study resources distinguish the current 5787 focus from historical practice papers and general summaries. Existing Drive links retain their permissions and are labeled as requiring an authorized account. Do not infer a selected external chapter or an assigned internal task from a resource being listed.

The hub menu and calendar have no analytics, login, or personal record storage. Teaching decks linked from a module use the central presentation and phone-remote standards described below.

## Civics 34271 learning package

The external civics questionnaire is confirmed as `34271`, 70%, without a cluster question. Keep the stable module ID `external-confirmation` for existing deep links. The internal reporting symbol still requires school confirmation; do not create cumulative obligations from the old/new alternatives.

`civics-34271/` contains a Hebrew course of 172 slides (92 learning/opening slides and 40 question/model-answer pairs), a copyable AI coach, learning notes without practice solutions, and a topic coverage map. It uses `/teachers/shared/deck/standard.js`, its central stylesheet, and `/teachers/shared/phone-remote/remote.js`. Do not fork these engines locally.

All four pages of the July 2026 ministry focus document for 2027 were read in a photographed copy hosted by teacher Arnon Ben-Dor. The ministry PDF itself was unavailable for byte comparison; retain this provenance. The course preserves its 172 slides and stable numbering, labels 23 slides as enrichment, and marks omitted paragraphs in seven mixed slides. There are 37 focus challenges and three enrichment challenges (7, 35, 36), each with a separate answer.

`source/focus_2027.py` is the explicit annual-scope mapping. The coach notes exclude enrichment slides and paragraphs as well as all challenge/answer slides. Distinguish similar terms carefully: constitutional law and the listed Basic Laws remain while the constitution subtopic is omitted; economic approaches remain while liberal democratic conceptions and social/economic rights are omitted. `coverage.html` records all 28 topic rows, including the three wholly omitted topics, and the source provenance.

The **final 2027 answer-selection and scoring rules remain unverified**. An early official document conflicts with the later reported rules, and the full later answer-rules document has not been read. Preserve that specific warning. Do not infer point allocations or selection counts from the focus table or present 2026 rules as final 2027 instructions.

To rebuild content after an edit, run `python3 civics-34271/source/build_course.py` and then `python3 civics-34271/source/build_coverage.py`. The generated `course.json` is generic learning content, not student data. `ai-coach.txt` instructs an external AI conversation; this site does not send any student answers to an AI service.

## Bagrut Bekaf Hayad resources

On 2026-11-29 the user supplied an updated Emunah Ugeulah announcement and requested equivalent portal links for Bible and Oral Torah. These are subject resources, shown first on the subject and module material lists. Questionnaire symbols in the thought announcement describe the provider's announcement; they do not create additional personal exam requirements. The Bible portal has a verified subject URL and offers 3-unit, 5-unit and immigrant routes. The Torah link originally used the user-supplied general portal; the dedicated URL and remaining coverage limits are recorded in the update below. Existing material links and calendar records remain intact.

## Resource links and availability — 2026-11-29

The three Bagrut Bekaf Hayad announcements have explicit `linkLabel` calls to action and optional escaped `statusNote` text. Keep the original thought announcement while showing the provider's current availability: its public student landing page says the thought section is in preparation and will open soon. Do not imply that all advertised materials are already accessible.

The dedicated Oral Torah URL was verified by following the Bible portal's Oral Torah link: `https://tanakh.bagrut-bekaf-hayad.co.il/tushba/#/login`. Both dedicated portals require a provider account for full content. No account was created, and specific Gemara 5391 or tractate coverage remains unverified. This supersedes the earlier note that no dedicated Oral Torah address had been verified.

The three subject pages and all 13 associated module routes were checked in the live browser; each announcement appeared once with its target link. The previous missing-card state did not recur; its cause was not established. The HTML now versions the local JS and CSS together for this UI update; `data.json` continues to revalidate with `cache: no-cache`.

Remaining validation: provider content availability and syllabus fit; physical phone touch/long-slide scrolling; real computer-phone remote pairing, approval and navigation; and final official 5787 answer-selection/scoring rules for Civics 34271. The July 2026 focus was subsequently read in the facsimile described above. A new two-tab QR pairing attempt still timed out before computer approval. Source review locates that timeout before DataConnection.open; it does not establish the network cause. Keep this distinct from a confirmed local presentation defect, and do not fork or alter shared engines in this scope.
