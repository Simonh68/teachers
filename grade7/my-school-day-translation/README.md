# My School Day: Grade 7 translation lesson

120 presentation states for a 75-minute lesson, built from 44 alternating Hebrew-to-English and English-to-Hebrew tasks. The 40 core tasks interleave 12 easy, 24 medium and 4 high tasks. Four independent application tasks finish the lesson. All 32 original tasks remain in their original order, with 12 additional tasks spread through the four core sections.

The opening explains **wake up = להתעורר** and **get up = לקום מהמיטה**. All practice uses wake up / wakes up. The approved sentence content and the bilingual answers are in `lesson.json`. Each slide explicitly declares its visible English and narration texts so hidden answers are never read.

## Playback

The first Down Arrow unlocks browser audio and keeps slide 1 visible. Every slide with English schedules narration after 4000 ms. Recorded English MP3 files play at `playbackRate = 0.7` with pitch preservation. Advancing cancels both pending narration and current playback. Hebrew-only prompts stay silent. A menu provides repeat audio, mute, fullscreen, copy link and section navigation.

`audio/narration.json` maps exact texts to files, durations, checksums and real word boundaries. The 75 clips are synthetic speech recorded with Microsoft en-US-BrianNeural using edge-tts 7.3.1 at normal synthesis speed. Playback is slowed by the browser, without embedding four-second pauses in the files. Browser English speech synthesis is a fallback when a recording cannot play.

## Site integration

Owned branch: `classroom/grade7`. The material is listed first in `grade7/index.html` and `grade7/manifest.json`. The central publisher uses the manifest for the main Grade 7 materials section. The optional shared QR phone remote requires explicit computer approval and does not interrupt the Down-Arrow lesson.

## Presentation colors

The dark navy, cream, cyan and gold palette follows `shared/deck/standard.css`, with the existing Grade 8 translation deck panel and border colors. Text sizing, source position and reveal areas stay stable while advancing.
