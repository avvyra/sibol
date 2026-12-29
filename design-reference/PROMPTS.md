# Phased prompts

Paste one phase at a time. After each phase:

1. Look at the result in the browser (`npm run dev`).
2. If it is good, save it yourself: `git add src public tailwind.config.js` then `git commit -m "Phase 3: welcome and setup"` (change the number and name).
3. Type `/clear`, then paste the next phase.

If something looks wrong, say what is wrong before moving on, for example: "The grade tiles are too small compared with design-reference/screens/Onboarding.png. Fix only that."

---

## Phase 1: Audit and plan (no edits)

Model: Opus, high effort. Skill: impeccable.

```
Act as a senior UI/UX designer and frontend engineer working in my SIBOL project.

Read design-reference/RULES.md first and follow it in every step. Then read design-reference/README.md, CLAUDE.md, README.md, docs/DESIGN.md and docs/ARCHITECTURE.md.

This phase is planning only. Do not edit any project file.

1. Confirm the branch is feature/ui-ux-redesign.
2. Run npm test and npm run build. Record the results as our starting point.
3. List every screen, how learners reach it, and what data and handlers it uses.
4. List every file Classroom3D.jsx depends on, including shared CSS and Tailwind names. Check it against section 3 of RULES.md and tell me if anything is missing there.
5. Look at every picture in design-reference/screens and match each one to its file.
6. Use the impeccable skill to audit the current screens for accessibility, spacing, type and hierarchy. If it wants to create setup files, skip that and use design-reference as the design context.
7. List the images we keep.

Then give me a page-by-page plan with risks and any question I need to answer. Stop and wait for my approval.
```

---

## Phase 2: Foundation

Model: Opus, high effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Build the foundation of the redesign. Do not redesign any screen yet.

1. First run the app and take screenshots of the 3D class: open a lesson brief, finish both parts, and enter 3D. Include the answer panel. If you cannot reach it, tell me and I will take them. Keep the screenshots outside the project folder.
2. Add the variables from design-reference/tokens.css in a new file, src/styles/sb.css, scoped to .sb-app.
3. Add the .sb-app wrapper in src/App.jsx around every screen except classroom3d and its loading message.
4. Build the shared pieces in src/ui/sb/ from Foundations.png and Components.png: button, back button, top bar, card, tag, chip, tabs, text field, search field, mastery meter, plant, speech bubble, sheet, and loading, empty, error and success messages.
5. Restyle BottomNav and SoundToggle with these pieces.

Match the leaf-shaped corners and the denim blue. Use the impeccable skill to check contrast, spacing and type. Every piece needs hover, pressed, focus and disabled states. No animation beyond simple color and press feedback; motion comes in Phase 10.

Take the 3D class screenshots again and confirm nothing changed. Finish with section 7 of RULES.md.
```

---

## Phase 3: Welcome and setup

Model: Opus, medium effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign the Welcome screen and the five setup steps to match these pictures: Main, Onboarding, Onboarding-Name, Onboarding-Mode, Onboarding-Hello, Onboarding-Mastery.

Keep the same step order, checks, saved values and onDone data. Next stays locked until a grade is picked and a name is typed. Add the approved Back button, which keeps what was entered. When the phone keyboard is open, the name field and Next must stay visible.

Reuse the pieces in src/ui/sb/. When done, use the impeccable skill to polish these screens only. Finish with section 7 of RULES.md.
```

---

## Phase 4: Lessons, Practice and Browse

Model: Opus, medium effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign Lessons, Practice and Browse to match: Lessons, Lessons-Filipino, State-FilterEmpty, Practice, Browse, State-NothingDue, State-NoResults.

Keep all real data: competencies, mastery, due topics, the recommended next lesson, search, filters and sorting. Add the two approved changes: the "View all topics" link on Lessons, and Back on the lesson brief returning to the screen the learner came from.

Practice is a main tab, so it has no back button. Browse has one. Test long lesson names, a new learner with no progress, and all three languages.

When done, use the impeccable skill to polish these screens only. Finish with section 7 of RULES.md.
```

---

## Phase 5: Lesson brief and preparing screen

Model: Opus, medium effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign the lesson brief and the preparing screen to match: Brief, Brief-Ready, Generating.

Keep the unlock logic exactly: the class buttons open only after both parts are viewed. The two parts become the labeled tabs "Lesson Overview" and "Lesson Steps".

The pictures show only "Enter 2D Class". Keep "Enter 3D Class" as well, as a secondary button directly under it, with the same onEnter3D handler, the same lock, and hidden in Calm mode.

Test entering both classes and coming back. Compare the 3D class with how it looked before. When done, use the impeccable skill to polish these screens only. Finish with section 7 of RULES.md.
```

---

## Phase 6: 2D classroom

Model: Opus, high effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign the 2D classroom to match every Classroom-... picture, plus Mode-Kalma, Mode-Pakinig, Mode-Hakbang and Mode-Hakbang-Answer. This is the most complex screen, so work in this order and check each part before the next: explanation, example, practice, right and wrong answers, results, Ask Teacher Gabo, then the learning modes.

Change only layout, markup and styles. Do not change answer checking, retries, scoring, onAnswered, read aloud, voice input, the tutor calls, or the offline fallback. Do not touch Classroom3D.jsx.

Test one full lesson from start to results in each mode, with one wrong answer. Test Ask Teacher Gabo offline. When done, use the impeccable skill to polish this screen only. Finish with section 7 of RULES.md.
```

---

## Phase 7: Games

Model: Opus, medium effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign the Games screens to match: Games, Games-Filipino, all GameSetup, GamePreparing, GamePlay and GameResults pictures, and Mode-Kalma-Game.

Build one shared layout for setup, play and results, then give each game its own color and art: Store, Garden, House Builder, Fiesta Booth. Keep the questions, scoring, coins, rewards, saved progress and sounds as they are. Add the approved change: Calm mode quiets the Games screens using the flags in src/lib/mode-ui.js.

Play each game to the end once, with one wrong answer. When done, use the impeccable skill to polish these screens only. Finish with section 7 of RULES.md.
```

---

## Phase 8: Profile, mode switching and offline messages

Model: Opus, medium effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign the profile, the learning mode picker, the mode switching screen and the offline messages to match: Profile, Profile-Mode, Profile-Confirm, ModeSwitch, ModeSwitch-Pakinig, ModeSwitch-Hakbang, State-Offline, State-BackOnline.

Keep language, learning mode, progress history and grade change working as they do now. Changing grade must still show its warning first, because it clears that grade's mastery. Keep the timing values the mode switch reads from src/lib/mode-ui.js. Over the 3D class, the offline banner keeps its current look.

Progress.css is also loaded by Lessons, so check Lessons again. When done, use the impeccable skill to polish these screens only. Finish with section 7 of RULES.md.
```

---

## Phase 9: Landing page

Model: Opus, medium effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

Redesign public/landing.html to match Landing and Landing-Phone. It must adapt smoothly from 360 to 1440 pixels wide.

Keep every existing link, button and claim. Do not add facts, numbers, quotes or partners that are not on the page today. Use the images already in the project, and load nothing from the internet.

When done, use the impeccable skill to polish this page only. Finish with section 7 of RULES.md.
```

---

## Phase 10: Simple animations

Model: Opus, medium effort. Skills: emil-design-eng, then review-animations.

```
Read design-reference/RULES.md and design-reference/README.md first. Then read src/lib/motion.js, src/styles/motion.css and test/motion.test.js, because the app already has an animation system.

Use the emil-design-eng skill to add a small amount of simple, useful motion. Reuse the existing system. Do not add a library.

Animate only these:
- buttons and tiles respond when pressed
- setup steps and tabs change with a short fade and slide
- the mastery bar and plant grow when mastery goes up
- right and wrong answers get brief feedback
- sheets and messages open and close

Keep interface motion under 300ms, except the plant growing and the mode switch. Animate only transform and opacity where possible. Nothing loops while a learner is reading or answering. Calm mode uses soft fades only. Reduced motion turns movement off. Do not add motion to the 3D class.

Then use the review-animations skill to review what you added, and remove anything that is not useful. Finish with section 7 of RULES.md.
```

---

## Phase 11: Final check

Model: Opus, high effort. Skills: impeccable, review-animations.

```
Read design-reference/RULES.md and design-reference/README.md first.

Do a final review of the whole redesign. Report first, and fix only after I approve.

1. Compare every app screen with its picture and list what differs.
2. Use the impeccable skill to audit accessibility, contrast, spacing and consistency.
3. Use the review-animations skill to check motion.
4. Test at 360, 390, 768 and 1280 pixels, in all three languages and all four modes.
5. Run npm run preview and test offline: reload, open a lesson, answer questions.
6. Open the 3D class and confirm it looks and works as it did before Phase 2.
7. Run git diff --stat main and confirm no protected file changed.
8. Run npm test and npm run build, and compare with Phase 1.

Then give me a summary: files changed, improvements, images kept, new text keys that need a Filipino speaker's check, and remaining issues.
```

---

## Optional Phase 12: AI hub page

This page's design lives inside `scripts/launcher.mjs`, which also starts and stops the hub. Use this only if you want that page redesigned too.

Model: Opus, high effort. Skill: impeccable.

```
Read design-reference/RULES.md and design-reference/README.md first.

I approve one exception to RULES.md: in scripts/launcher.mjs you may edit only the HTML and CSS inside the PAGE template. Do not change the server code, the routes, the start and stop logic, the checks, or any element id or attribute the page script uses.

Match Launcher, Launcher-Off and Launcher-Stop. Show me the plan first and wait for my approval. Afterward run npm test and show me the full diff of this file.
```
