# The six phases

Do one phase at a time. Each one starts by reading `design-accounts/RULES.md` and `design-accounts/README.md`, and ends with "Before you say a phase is done" in RULES.md, then stops.

## Phase 1: Plan and the laptop's database

Part A, plan. Check that the branch is `feature/ui-ux-redesign` and Node is 22.13 or newer. Run `npm test` and record the result. Read `src/App.jsx`, `src/lib/mastery.js`, `history.js`, `progress.js`, `onboarding-flow.js`, `edge-llm.js`, `api/_shared.js` and `scripts/edge-hub.mjs`. Write a plan of one page or less: files, tables, routes, risks. **Stop and wait for approval.**

Part B, after approval. Build the server side only. No screens.

- `api/classroom-db.js`: opens the database, creates the tables, and holds all queries. Tables: teachers, classes, students, sessions, mastery, answers, assignments. Use prepared statements and turn on foreign keys.
- `api/classroom.js`: one handler with small JSON routes under `/api/classroom/`:
  - status, teacher register, login and log out
  - make a class, new class code, list classes
  - student join, login, log out and "am I approved yet?"
  - approve, decline, reset PIN, remove student
  - sync (send answers and mastery, receive the saved state and assignments)
  - class overview, one student
  - assign, list and end assignments
- Class codes: 6 characters, without 0, O, 1, I and L.
- Names must be unique in a class, ignoring capitals and extra spaces.
- Sync must be safe to repeat: every answer has its own id, and the same id is saved once.
- `scripts/class-admin.mjs`: `teacher-key` shows the key, `reset-password <email>` sets a new password, `backup <file>` copies the database safely.
- Hide the "SQLite is experimental" warning only if it can be done without hiding other warnings.
- `docs/DECISIONS.md`: a new entry that replaces the "No accounts" part of D-001 and explains why.
- Tests with a temporary database: every route, wrong PIN and the wait, a student asking for another student, a teacher asking for another teacher's class, pending students, repeated sync, removing a student, and a tunnel request being refused.

## Phase 2: Login and register screens

Pictures: `Role`, every `Student-...`, every `Teacher-...` in the "Teacher account" group, `Login-Offline`.

- `src/lib/classroom.js`: the browser side. Finds the hub at the app's own address, sends requests with a time limit, and keeps the login in IndexedDB.
- Welcome START: a learner with a saved name goes to Lessons, someone logged in goes to their own home, everyone else sees `Role`.
- "Continue without an account" opens the setup that exists today.
- After joining, set the name and grade from the class, then ask only for the learning mode. Do not ask for the name and grade again.
- `Student-Waiting`: check quietly every 15 seconds while it is open. "Start learning now" always works.
- When the laptop is not found, show `Login-Offline` with a working "Try again".
- Real labels, number keyboard for the PIN, errors read aloud by screen readers, no double sending when the button is tapped twice.

## Phase 3: Saving and sharing progress

Pictures: `Profile-Class`, `Profile-Join`, and the "Bring my progress with me" box.

- `src/lib/class-sync.js`: after each answer, save it in a waiting list on the device. Share the list when the laptop is reachable: after an answer, when the app opens, when the connection returns, and with "Share now". Remove an item only after the laptop confirms it.
- Joining with "Bring my progress" on moves this device's progress into the account. With it off, the account starts empty and the old progress is kept on the device.
- Log out: share first if possible. If the laptop is not reachable, say how many answers are not shared yet and keep them safely. Then put this student's progress away under their own id, so the next student starts clean. Logging in again brings it back, merged with the laptop, newest value for each lesson.
- Restore covers mastery, due values, history, streak and achievements.
- Profile shows the class, the teacher, when progress was last shared, "Share now" and "Log out". Without an account it shows `Profile-Join`.
- Tests: offline answers shared later, sharing twice, two students on one device, two devices for one student, log out while offline.

## Phase 4: Teacher dashboard, reading

Pictures: `Teacher-Overview`, `Teacher-Student`, `Teacher-Class`, `Teacher-Empty`, `Teacher-Loading`, `Teacher-Offline`, and the Tablet and Phone pictures.

- Load the dashboard only for teachers (`lazy`), so students do not download it. Put it inside `.sb-app`, outside the phone frame, and without the student menu.
- `src/lib/class-stats.js`: all numbers, using the fixed rules in README.md, with tests. Never calculate them inside a screen.
- The filters and search work. "Needs help" and "On track" together always equal "All".
- Class page: approve with the parent box, decline, reset PIN (the teacher sees the new PIN once), remove with a confirmation, new class code with a warning that the old one stops working.
- When the laptop is not reachable, keep showing the last loaded numbers with their time, and turn off buttons that need the laptop.
- Check with 0, 1, 12 and 45 students, and with a very long name.

## Phase 5: Guide and assignments

Pictures: `Teacher-Assign`, `Teacher-Assignments`, `Lessons-Assigned`.

- Guide: one student or the whole class, a lesson of the class grade, an optional due date, an optional note of up to 80 characters. "Guide" opens with the suggested lesson chosen: the student's lowest started lesson, or their first lesson if none is started.
- Due dates are real dates from a date field, with quick buttons for the next Friday and the next Monday.
- Do not assign the same unfinished lesson to the same student twice. Say it is already assigned.
- Student: the "From your teacher" card shows the assignment with the nearest due date, and a small link when there are more. It opens the normal lesson brief. All other lessons stay open.
- When mastery reaches 70%, the card shows it is done and the teacher sees it after sharing.
- `Teacher-Assignments` shows how many finished. Ending an assignment removes the card from the student at the next sharing.

## Phase 6: Prove it works

Use the real hub with a temporary database, and three separate browser profiles: one teacher and two students. Drive it with Playwright, which is already installed. Do the whole story and report each step as passed or failed:

1. The teacher registers with the teacher key and makes a class.
2. Two students join. The teacher approves one and declines the other.
3. The approved student answers in the 2D class, in a game and in the 3D class. The teacher sees the correct mastery.
4. Turn the hub off. The student keeps learning. Turn it on. The answers arrive once, with none missing.
5. The teacher assigns a lesson with a note. The student sees it, reaches 70%, and the teacher sees it finished.
6. The student logs out and another logs in on the same browser. Nothing of the first student is visible.
7. A learner without an account does the full setup and one lesson. No request goes to `/api/classroom`.
8. Wrong PIN five times, a PIN reset, and an expired login.
9. All three languages and all four modes on the new screens. Widths 360, 390, 820 and 1280. Keyboard only.
10. The 3D class looks and works as before.

Fix what fails and run it again. Then search the app and the landing page for "No accounts", "no account" and "stays on" and correct what is no longer true. Remove test data. Write a short guide in `docs/CLASSROOM.md`: how a teacher starts the laptop, connects phones, backs up and resets a password.
