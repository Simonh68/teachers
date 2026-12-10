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

The hub menu and calendar have no analytics, login, or personal record storage. Teaching decks linked from a module use the central presentation engine described below. The civics deck stores only the last slide number locally in the device's browser.

## Mathematics 035372 — exam-style visual familiarization, 2026-12-10

New rounds retain the exact D1 question/state schema and skill IDs. The ten steps start with simple counting, a number-map choice and overhead view, then progress to front/right projections, a single-cube mirror-symmetry addition, removal comparison and changed views. Learners see one task at a time, with local diagrams and four choices; hints are optional and number maps are no longer automatically shown before front/right projection questions. The source model is question 5, page 12, summer 2026 questionnaire 035372; all generated shapes are original. This is familiarization, not a complete exam simulation. Existing attempts remain unchanged and old question strings are still rendered. The question generator must follow the production validator's fixed matrix sizes (2 for indices 0–1, 3 for 2–5, 4 for 6–9), kinds, and exact keys. No server or D1 migration is required. The user performs browser and phone verification manually.

## Mathematics 035372: server progress and targeted practice — 2026-12-10

`learning/math-35372/index.html` is the only published learner entry point. `learning/math-35372/progress/index.html` is the separate teacher report. Keep both inside this unlisted project tree; do not add them to the English homepage, public Teachers navigation, class catalogues, or a sitemap. Both pages use `noindex,nofollow,noarchive` and disable the phone remote. Generic learning content and interface code may be public; passwords, individual answers, visit logs, and progress records must not be copied into the public repository.

The initial learning component came from `Simonh68/english-for-noar-home`, `main`, source commit `6993f1ade3e64ade6732d649df5c6504a3f2febd`. The existing English Site contains newer games and reports than that GitHub snapshot. Preserve its current source and migrations when deploying the mathematics API; do not replace that whole Site with the older snapshot. The UI stays here. Its server endpoint is `https://englishfornoar.co.il/api/math372`, with CORS restricted to this Pages origin and same-origin requests. The server stores progress in the existing Site's D1 database.

The ordinary ten-question course and targeted practice use separate records. Course progress uses optimistic revision checks; an older tab cannot silently overwrite a newer save. A failed or pending save is shown explicitly. Each successful student login has a stable visit identifier for retry deduplication. Teacher access and teacher practice do not create student visits or write student progress. Passwords are entered in the login form, never embedded in a copied link.

### Stable submodule links

The active unit is `cubes`. Each implemented submodule has a stable link in the form `?unit=cubes&skill=<skill-id>`. The links remain in the teacher report; the ordinary learner sees one question sequence, not a learning map. Login retains the target. A targeted route opens or resumes three generated questions directly, with brief feedback after each answer and a completion summary. Returning to the full course preserves its previous location and revision.

The registered skill IDs, in course order, are `count-simple`, `hidden-cubes`, `height-grid`, `top-view`, `front-view`, `right-view`, `add-cube`, `remove-column`, `compare-views`, and `change-height`. Keep these IDs stable when changing labels. New units must register their own stable module and skill identifiers, question generator, introduction, and completion rule before receiving a practice link. The other five topic headings are curriculum placeholders and must not advertise working practice links.

`learning_practice_attempts` records a module ID, skill ID, attempt key, server timestamps, answered count, correct count, status, revision, and state. It retains previous attempts. The statuses `opened`, `practicing`, and `completed` are distinct: opening a URL is not completion, and completion is not the same as a perfect result. The report summarizes each skill and shows recent attempts, while retaining the separate ordinary-course report. This is evidence of activity submitted through the learner account, not proof of identity or official examination completion.

For deployment verification only, `?check=1` displays a visible test banner and sends `X-Math372-Verification: 1`. The server isolates verification progress, visits, and practice attempts from ordinary learner records. Omit this query from links sent to the learner. The learner and teacher-preview interfaces no longer load or link to the external cube game or exam-paper site. Cube figures and answer projections are rendered locally, using the question's existing matrix. Existing attempts are retained; newly generated ten-question rounds start with five approachable questions and continue with five short exam-style challenges, not a full exam simulation. No extra browser verification is authorized by the user.

Deploy the server migrations before publishing this frontend. Verify actual production D1 persistence, separate report login, targeted completion, retry deduplication, and teacher exclusion before reporting success. State the scope of desktop, narrow viewport, and physical-touch verification separately; a desktop mouse check is not a physical-phone check.

## Civics 34271 learning package

The external civics questionnaire is confirmed as `34271`, 70%, without a cluster question. Keep the stable module ID `external-confirmation` for existing deep links. The internal reporting symbol still requires school confirmation; do not create cumulative obligations from the old/new alternatives.

`civics-34271/` contains the original Hebrew course of 172 slides (92 learning/opening slides and 40 question/model-answer pairs), a primary linear learning path, a copyable AI coach, learning notes without practice solutions, and a topic coverage map. Both players use `/teachers/shared/deck/standard.js` and its central stylesheet. Do not fork the shared navigation engine locally.

On 2026-11-29 the user explicitly requested removal of the QR remote. Both players set the supported `data-phone-remote-disabled` attribute and do not load `shared/phone-remote/remote.js`. This explicit request supersedes the repository's default remote requirement for this project. QR pairing is no longer an outstanding project task.

The default civics URL opens `learn.html`. The continuous path contains eight beginner lessons with newly written worked examples, 149 in-focus slides, and one closing slide (158 steps). It strips enrichment paragraphs and preserves the 37 focus question/answer pairs. The learner advances with one primary button and does not need a chapter menu. `source/build_learning.py` generates the path and `learn-map.json` records its mapping to the full course. Existing `index.html#slide-N` links still reach the original slides; `index.html?view=full` opens the full reference deck without selecting a slide.

The linear player reserves separate grid rows for its header, scrollable slide area and navigation bar. Keep `.slide` as the scroll container inside the bounded `.stage`; full-screen scrolling behind fixed controls hides text. The local screen-only CSS correction dated 2026-11-30 lets control heights adapt to wrapping without changing shared navigation, lesson content or the resume key.

`resume.js` stores only the most recently displayed slide number, separately for the linear and full courses, in localStorage. An explicit valid slide link takes priority over saved progress. A regular return resumes automatically; a new browser starts at the beginning. Invalid storage and denied access fall back safely to normal navigation. Device/browser changes, private browsing and clearing site data can remove this memory. No names, answers, grades or history are stored or transmitted. Arrival at a slide is not evidence of understanding or completed requirements.

All four pages of the July 2026 ministry focus document for 2027 were read in a photographed copy hosted by teacher Arnon Ben-Dor. The ministry PDF itself was unavailable for byte comparison; retain this provenance. The course preserves its 172 slides and stable numbering, labels 23 slides as enrichment, and marks omitted paragraphs in seven mixed slides. There are 37 focus challenges and three enrichment challenges (7, 35, 36), each with a separate answer.

`source/focus_2027.py` is the explicit annual-scope mapping. The coach notes exclude enrichment slides and paragraphs as well as all challenge/answer slides. Distinguish similar terms carefully: constitutional law and the listed Basic Laws remain while the constitution subtopic is omitted; economic approaches remain while liberal democratic conceptions and social/economic rights are omitted. `coverage.html` records all 28 topic rows, including the three wholly omitted topics, and the source provenance.

The **final 2027 answer-selection and scoring rules remain unverified**. An early official document conflicts with the later reported rules, and the full later answer-rules document has not been read. Preserve that specific warning. Do not infer point allocations or selection counts from the focus table or present 2026 rules as final 2027 instructions.

To rebuild content after an edit, run `python3 civics-34271/source/build_course.py`, then `python3 civics-34271/source/build_learning.py`, then `python3 civics-34271/source/build_coverage.py`. The generated `course.json` and `learn-map.json` are generic learning content, not student data. `source/beginner_lessons.py` supplies the eight introductory lessons and `beginner-notes.txt`. The AI coach's complete copy combines instructions, beginner lessons with separate worked examples, and the in-focus study notes. It starts with teaching and a comprehension check before independent answer practice; the original 40 challenges and answers remain excluded from the copied notes. This site does not send any student answers to an AI service.

## Bagrut Bekaf Hayad resources

On 2026-11-29 the user supplied an updated Emunah Ugeulah announcement and requested equivalent portal links for Bible and Oral Torah. These are subject resources, shown first on the subject and module material lists. Questionnaire symbols in the thought announcement describe the provider's announcement; they do not create additional personal exam requirements. The Bible portal has a verified subject URL and offers 3-unit, 5-unit and immigrant routes. The Torah link originally used the user-supplied general portal; the dedicated URL and remaining coverage limits are recorded in the update below. Existing material links and calendar records remain intact.

## Resource links and availability — 2026-11-29

The three Bagrut Bekaf Hayad announcements have explicit `linkLabel` calls to action and optional escaped `statusNote` text. Keep the original thought announcement while showing the provider's current availability: its public student landing page says the thought section is in preparation and will open soon. Do not imply that all advertised materials are already accessible.

The dedicated Oral Torah URL was verified by following the Bible portal's Oral Torah link: `https://tanakh.bagrut-bekaf-hayad.co.il/tushba/#/login`. Both dedicated portals require a provider account for full content. No account was created, and specific Gemara 5391 or tractate coverage remains unverified. This supersedes the earlier note that no dedicated Oral Torah address had been verified.

The three subject pages and all 13 associated module routes were checked in the live browser; each announcement appeared once with its target link. The previous missing-card state did not recur; its cause was not established. The HTML now versions the local JS and CSS together for this UI update; `data.json` continues to revalidate with `cache: no-cache`.

Remaining validation: provider content availability and syllabus fit; physical phone touch/long-slide scrolling; and final official 5787 answer-selection/scoring rules for Civics 34271. The July 2026 focus was subsequently read in the facsimile described above. Earlier QR tests timed out before computer approval and did not establish a network cause. They are historical findings only: the user has since requested removal of the remote, and it is disabled in both players.


## Local learning in Thought, Bible and Oral Torah — 2026-11-30

The user selected chapters 2, 6 and 7 of *Emunah Ugeulah* and requested that learning take place inside this hub. `learning/content/` is the source for three original Hebrew courses. `learning/source/build_courses.py` validates source references and adjacent question/answer pairs, then builds each course's `index.html`, accessible `notes.html`, and `map.json`. The notes contain all lesson text and separate expandable model answers without requiring JavaScript or a provider login.

`learning/reader.js` manages labels and a browser-local bookmark only. It loads the central `/teachers/shared/deck/standard.js`; it does not fork navigation, scrolling or gestures. The new readers reuse the bounded civics layout fixed on 2026-11-30, set `data-phone-remote-disabled`, and do not load a remote. They store only the last stable step ID, with a separate key for each subject. An explicit valid slide link takes priority over the bookmark. No names, answers, grades, history or cross-device synchronization are stored.

Resource metadata supports `local: true` for same-tab local learning and `role: "supplementary"` for optional references. Each of the three subjects leads with one local course. Previous provider announcements, Drive links and other references remain in a collapsed supplementary section on both subject and module routes. Preserve their provenance; do not present a provider link as the required learning path.

The Thought course is tied to the selected chapters and the read 5787 focus. Bible and Oral Torah learning packages contain selected, sourced foundational lessons; they do not establish the school's exact chosen Bible chapters, Gemara tractate/pages, annual exclusions, internal assignments or exam registration. Preserve the explicit scope note with each package. Existing questionnaire IDs, calendar records and personal-status boundaries remain unchanged.
