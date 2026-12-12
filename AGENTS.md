# Repository instructions

## Mandatory classroom HTML presentation identity (2026-12-12)

For every new or revised Teachers classroom slide deck, use the existing To Be visual identity and established classroom examples: deep navy/black, high contrast cyan and lime, Heebo/Nunito or equivalent, large readable text, stable question/answer layout, minimal controls. ArrowDown advances one step (question → answer → next question), ArrowUp reverses one step; visible navigation buttons are only ↓ and ↑. No left/right arrow navigation or separate reveal button. Vertical swipe up advances and swipe down goes back. Keep essential non-navigation controls (home, audio, PDF, Hebrew, QR where applicable) unobtrusive. English sentences automatically play exactly four seconds after first becoming visible, including revealed English answers; use recorded English audio, moderately slow (about 0.75× normal speech, or recordings already made at that pace played at 1×). Never read Hebrew, hidden answers or worksheet blanks; cancel timers and playback on navigation or hiding the tab. Provide a manual play/replay fallback for browser autoplay restrictions. Save position locally. These defaults override conflicting older general navigation or timing guidance; specialized Read Along modes retain their explicitly approved timing only when specifically requested. Verify desktop and phone and actual audio before declaring completion. See PROJECT_CHARTER.md.


## Mandatory QR phone remote in every Teachers HTML presentation

As of 2026-11-01, **every current and newly published teaching slide deck** in the Teachers site must offer a working bilingual QR phone remote, with explicit computer-side approval and no teacher sign-up. The shared implementation and automatic rollout live under `shared/phone-remote/` and `tools/rollout-phone-remote.py`. Do not mistake a QR opening the deck for a real remote. Preserve each presentation's text/audio/layout, respect existing Sentence Detective integrations, and keep English for Noar untouched. Before marking done verify actual pairing/approval/navigation and published deployment; report any exclusions.


For English essay / composition presentations, read and follow [the essay presentation standard](docs/english-essay-presentations.md) before creating or modifying the deck. It captures Simon's requirements for pedagogy, simple English, interactive paraphrases, fonts, paragraph layout, punctuation, stable scrolling and publication links.

The latest smartphone-age essay presentation is the implementation reference: grade11/smartphone-age-essay/index.html. These instructions apply to similar essay presentations, not unrelated lessons. The user's current explicit instructions take precedence.

## Publication status links

Simon requires every response providing a presentation link or a published website fix to include a link to the deployment status for the exact published commit (GitHub Actions run / Pages build and deployment), alongside the live page URL. A source-code commit link is not a substitute. Verify and report the deployment state honestly: pending, in progress, succeeded, or failed. This rule applies to all work on this repository, across conversations and projects.

## Placement of new class materials

Standing instruction confirmed by Simon on 2026-10-22: when publishing a new presentation or other class material, place its link first in the relevant class section of the main site (`index.html`) and at the top of the relevant class/group page and class materials library wherever those entry points exist. Resolve the correct class and current entry points for each task; preserve existing materials and the site's established card styling.

A link in an internal library alone does not complete publication. For Grade 10, check all three entry points: `index.html` under `#grade10`, `grade10/group-a/index.html`, and `grade10/group-a/library/index.html`.

Before reporting completion, verify the deployment for the exact commit succeeded and check that the live class entry points show the new link in the required position and that its destination opens. If verification is blocked or deployment is pending or failed, state that accurately. Include the live presentation/material URL, the updated class entry URL, and the exact deployment-status URL in the completion response.
