# Rules for the SIBOL redesign

These rules apply to every phase. If a design, a skill or a prompt disagrees with this file, this file wins.

## 1. This is a frontend redesign only

- Work on the branch `feature/ui-ux-redesign`. Do not switch branches or merge into `main`.
- Do not commit or push. Hannah does that herself after checking each phase.
- Preserve every existing feature, route, button action, event handler, form behavior and data flow.
- Keep the current stack and project structure. Do not add npm packages without asking.
- Do not replace dynamic data with mock or hardcoded data. "Ana", the percentages, dates, scores and lesson lists in the pictures are samples.
- Do not delete, overwrite or modify original image files.
- If a design seems to need a backend change, stop and ask.

## 2. Never edit these

Backend and app logic:

- `api/`, `scripts/`, `native/`, `.env*`, `vercel*`, `package.json`, `package-lock.json`, `vite.config.js`
- `src/curriculum/` and everything in `src/lib/`, with two exceptions:
  - `src/lib/i18n.js`: you may add new text keys. Do not change or remove existing ones.
  - `src/lib/motion.js`: Phase 10 only, and its tests must still pass.
- `test/`: do not edit a test to make it pass.

The 3D class:

- `src/screens/Classroom3D.jsx`, `src/three/`, `textures/`

## 3. The 3D class must look and work exactly as it does now

The 3D class borrows shared styles and components, so it can change even when nobody opens its file. For that reason:

- Do not change these shared files. The 3D class uses all of them:
  `src/ui/Primitives.jsx`, `src/ui/OnlineBadge.jsx`, `src/ui/MicMeter.jsx`, `src/ui/MicMeter.css`, `src/ui/Mascot.jsx`, `src/ui/Icons.jsx`, `src/ui/LearningVisual.jsx`, `src/ui/ThinkingIndicator.jsx`
- In `src/index.css`, do not change or remove any existing `--gb-*` value, `.gb-*` class, or `body`, `h1`, `h2`, `h3` rule.
- In `tailwind.config.js`, do not change existing keys. Adding new `sb-` keys is fine.
- Build the new look beside the old one:
  - new variables start with `--sb-` (values are in `tokens.css`)
  - new classes start with `sb-`
  - new shared components go in `src/ui/sb/`. They may import and reuse the old components.
- Put the new look inside a `.sb-app` wrapper in `src/App.jsx`. Never put the wrapper around the `classroom3d` screen or its loading message.
- Do not write new global rules (`*`, `body`, `h1`, `button`). Write `.sb-app h1` instead.
- The offline banner also appears over the 3D class. Keep its current look there.
- Keep the "Enter 3D Class" button on the lesson brief, with the same handler, the same lock, and hidden in Calm mode as it is today. The design pictures leave it out. Style it as a secondary button under "Enter 2D Class".

## 4. Behavior changes Hannah approved

Only these four. Everything else must behave as it does today.

1. Lessons gets a "View all topics" link that opens the existing Browse screen.
2. Back on the lesson brief returns to the screen the learner came from (Lessons, Practice or Browse).
3. The setup steps get a Back button that keeps what was already entered.
4. Calm mode also quiets the Games screens, using the flags already in `src/lib/mode-ui.js`.

## 5. Text

- Use the existing text keys in `src/lib/i18n.js` through the existing `t` / `tt` functions.
- If the design shows text that has no key, add one in `en`, `fil` and `taglish`, and list it in your summary so a Filipino speaker can check it.

## 6. Quality bar

- The app is a phone layout: one column up to 440px, shown inside the existing phone frame on wider screens. Do not invent separate tablet or desktop app layouts. The landing page is the one page that adapts to all sizes.
- Check at 360, 390, 768 and 1280 pixels wide. No sideways scrolling.
- Body text is 16px or larger. Tap targets are 44px or larger. Text contrast is at least 4.5:1.
- Everything works by keyboard, with a visible focus ring and proper labels.
- Respect reduced motion and all four modes: Standard, Calm (`kalma`), Listen (`pakinig`), Step by Step (`hakbang`).
- The app must work offline. Do not load fonts, images or scripts from the internet. The fonts are already bundled.

## 7. Before you say a phase is done

1. Run `npm test`. Compare with the results recorded in Phase 1.
2. Run `npm run build`.
3. Run `git status --short` and `git diff --stat`. If any file from sections 2 or 3 shows up, undo your change to it. The two `src/lib` exceptions are allowed. `package-lock.json` may already be modified by `npm install`: report it, do not undo it.
4. Open the changed screens in a browser, compare them with the matching pictures in `design-reference/screens/`, and fix what differs.
5. Give a short summary: files changed, what works, new text keys, anything left. Then stop and wait.
