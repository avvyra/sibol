# SIBOL design reference

- `RULES.md`: read this first, every phase.
- `PROMPTS.md`: the prompts to paste, one phase at a time.
- `screens/`: a picture of every screen. This is the look to match.
- `html/`: the markup behind each picture. Read it for exact sizes, spacing, wording and states. The files do not run on their own, and they are not app code: do not copy them in whole.
- `tokens.css`: colors, corners and shadows, ready to use as `--sb-*`.

Fonts: Baloo 2 for headings, Atkinson Hyperlegible for text. Both are already bundled in the app.

## Which picture goes with which file

| Pictures | App file |
| --- | --- |
| Foundations, Components | new shared components in `src/ui/sb/` |
| Main (this is the Welcome screen) | `src/screens/Splash.jsx` |
| Onboarding, -Name, -Mode, -Hello, -Mastery | `src/screens/Onboarding.jsx`, `src/ui/ModePreview.jsx` |
| Lessons, Lessons-Filipino, State-FilterEmpty | `src/screens/Lessons.jsx`, `Home.css` |
| Practice, Browse, State-NothingDue, State-NoResults | `src/screens/TopicPicker.jsx`, `TopicPicker.css` |
| Brief, Brief-Ready | `src/screens/LessonBrief.jsx`, `LessonBrief.css` |
| Generating | `src/screens/Generating.jsx` |
| Classroom and every Classroom-... picture | `src/screens/Classroom.jsx`, `Classroom.css` |
| Mode-Kalma, Mode-Pakinig, Mode-Hakbang, Mode-Hakbang-Answer | the same classroom files, `src/styles/modes.css`, `src/ui/StepScaffold.jsx`, `src/ui/ReadAloudText.jsx` |
| Games, Games-Filipino, every Game... picture, Mode-Kalma-Game | `src/screens/Games.jsx`, `Games.css` |
| Profile, Profile-Mode, Profile-Confirm | `src/screens/Progress.jsx`, `Progress.css` |
| ModeSwitch and its two variants | `src/ui/ModeTransition.jsx` |
| State-Offline, State-BackOnline | `src/ui/OfflineBanner.jsx` |
| Landing, Landing-Phone | `public/landing.html` |
| Launcher, Launcher-Off, Launcher-Stop | inside `scripts/launcher.mjs`: a protected file, needs Hannah's approval |
| Inventory, Audit | background reading |

Navigation: `src/ui/BottomNav.jsx`. Sound button: `src/ui/SoundToggle.jsx`. Neither is used by the 3D class.

`Progress.css` is also loaded by `Lessons.jsx`, so check both screens after changing it.

## Images

Use the originals already in the project: `src/assets/gabo/` (Gabo poses), `public/game-*.png` (games), `public/ui-assets/` (subject art and learning visuals). The `html/` files point at the right ones.
