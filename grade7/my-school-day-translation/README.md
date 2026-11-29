# My School Day: Grade 7 translation lesson

88 presentation states for a 60-minute lesson, built from 32 alternating Hebrew-to-English and English-to-Hebrew tasks. The 28 core tasks repeat easy, medium, medium, easy, medium, medium, high. Four independent application tasks finish the lesson.

The opening explains **wake up = להתעורר** and **get up = לקום מהמיטה**. All practice uses wake up / wakes up. The approved sentence content and the bilingual answers are in `lesson.json`. Each slide explicitly declares its visible English and narration texts so hidden answers are never read.

## Playback

The first Down Arrow unlocks browser audio and keeps slide 1 visible. Every slide with English schedules narration after 4000 ms. Recorded English MP3 files play at `playbackRate = 0.7` with pitch preservation. Advancing cancels both pending narration and current playback. Hebrew-only prompts stay silent. A menu provides repeat audio, mute, fullscreen, copy link and section navigation.

`audio/narration.json` maps exact texts to files, durations, checksums and real word boundaries. The 56 clips are synthetic speech recorded with Microsoft en-US-BrianNeural using edge-tts 7.3.1 at normal synthesis speed. Playback is slowed by the browser, without embedding four-second pauses in the files. Browser English speech synthesis is a fallback when a recording cannot play.

## Site integration

Owned branch: `classroom/grade7`. The material is listed first in `grade7/index.html` and `grade7/manifest.json`. The central publisher uses the manifest for the main Grade 7 materials section. The optional shared QR phone remote requires explicit computer approval and does not interrupt the Down-Arrow lesson.
