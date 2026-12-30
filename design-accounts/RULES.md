# Rules

`design-reference/RULES.md` still applies, except where this file says otherwise.

## What is allowed now

Hannah approved these changes:

- Work on the branch `feature/ui-ux-redesign`.
- **Art (Phase 1):** copy `design-accounts/art/` to `src/assets/art/`. Add new components in `src/ui/sb/`. Change `SbPlant` in `src/ui/sb/Mastery.jsx`, and the screens and styles that show Gabo, topic pictures and mode icons.
- **Motion (Phase 2):** `src/lib/motion.js`, `src/styles/motion.css` and `test/motion.test.js`, only for what the motion table in README.md describes.
- **Backend (Phases 3 to 8):** new files `api/classroom.js`, `api/classroom-db.js` and `scripts/class-admin.mjs`, connected in `scripts/edge-hub.mjs`. Existing routes must behave exactly as before.
- `vite.config.js`: only what is needed so `/api/classroom` reaches the hub during `npm run dev`.
- New files in `src/lib/`, `src/screens/` and `test/`. New `ac-` styles in their own files.
- `src/lib/i18n.js`: new keys only, in `en`, `fil` and `taglish`.
- `docs/DECISIONS.md`: one new entry. `docs/PRD.md` and the landing page: only wording about accounts and where progress is kept.
- The dashboard may use tablet and laptop layouts. The student app stays a phone layout.

## Never change

- The 3D class and the shared files in section 3 of `design-reference/RULES.md`. `src/ui/Mascot.jsx` is one of them: make a new component beside it.
- The 3D class must move exactly as it does today, also after Phase 2.
- Existing `src/lib/` files other than `i18n.js` and `motion.js`.
- Existing tests other than `motion.test.js`, curriculum files, `.env`.
- Do not delete, overwrite or rename original pictures. New art goes beside them.
- No new npm packages. Use Node's own `node:sqlite` and `node:crypto`. The hub needs Node 22.13 or newer.
- Do not commit, push, merge or switch branches. Hannah does that.

## The app without an account must not change

- "Continue without an account" gives today's app: same setup, same data, no calls to `/api/classroom`.
- A learner who already has a name on this device goes straight to Lessons, as today. They can join a class from Profile.
- Learning never waits for the laptop. If it is off or far away, answers are saved on the device first and shared later.

## Privacy and safety. These are for children, so they are not optional

- Store only: name, class, PIN hash, mastery, answers, streak, last active, assignments. No birthday, email, photo or address for students.
- PINs and passwords: `crypto.scrypt` with a random salt for each. Compare with `timingSafeEqual`. Never log, return or store them as plain text.
- Login tokens: 32 random bytes. The database stores only a hash of the token. Student tokens end after 30 days, teacher tokens after 12 hours. Log out, a PIN reset and removing a student end them at once.
- After 5 wrong PINs or passwords for one account, wait 5 minutes. Use the same error for an unknown name and a wrong PIN.
- The server checks every request: a student reads and writes only their own data, a teacher only their own classes. Never trust an id or role sent by the browser.
- A new student is `pending`. Their progress is not accepted or shown until the teacher approves. Approval needs the "A parent or guardian agreed" box, and the server saves the date and the teacher.
- A teacher account needs the teacher key. The hub creates it on first start and prints it in its own window only.
- Removing a student deletes their data on the laptop, after a confirmation that says so.
- The database file lives outside the project, in `~/.sibol/classroom.db` (`SIBOL_DATA_DIR` changes it). It must never be in git, in `dist/` or reachable by a web address.
- `/api/classroom` refuses requests that come through a tunnel (any request with an `x-forwarded-for` header).
- Show names, notes and answers as text only. Never as HTML.

## Known traps

- An animated `.webp` cannot be paused with CSS. To stop it, show the `-still` file. Use `<picture>` with `(prefers-reduced-motion: reduce)` or choose the file in code.
- Do not preload all animations. Use `loading="lazy"` or load each one with its screen. They must still work offline after the first visit.
- `motion.js` already fades pages. Change that system. Do not add a second one, or pages will blink twice.
- Phones reach the laptop at `http://<laptop address>:8787`. That is not HTTPS, so `crypto.randomUUID`, `crypto.subtle`, the service worker and the microphone are not available there. Use `crypto.getRandomValues` for ids.
- The installed HTTPS app cannot call an `http://` laptop. For now the class opens SIBOL from the laptop's own address. Do not try to work around this.
- Browser storage belongs to one address. Progress made at another address does not appear by itself.
- Two students can share one device. Logging out must put away one student's progress before the next one logs in.
- Mastery is a value, not a list. Two devices must not overwrite each other: for each lesson, the newest update wins.
- `handleAnswered` in `src/App.jsx` receives every answer from the 2D class, the 3D class and the games. Add saving there, not inside those screens.

## Before you say a phase is done

1. Run `npm test`. All old tests and the new ones pass. If an old test already failed before Phase 1, say which.
2. Run `npm run build`.
3. Run `git status --short` and `git diff --stat`. Undo anything not allowed above.
4. Run the app, do the steps of the phase yourself, and take screenshots at 390px. From Phase 3 on, use the real hub.
5. Put each new screenshot beside its picture in `design-accounts/screens` and fix what differs.
6. Report: files changed, what you tested and saw, what you could not test, new text keys. Never say something works if you did not run it. Then stop and wait.
