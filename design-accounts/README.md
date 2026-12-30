# SIBOL: full approved design (30 December 2026, 2:45 PM)

This folder replaces every earlier design folder: `design-current`, the old `design-accounts` and `design-reference/screens`. If two pictures disagree, this folder wins.

- `screens/`: a picture of every screen. Match these.
- `html/`: the wording, order and class names behind each picture. Do not copy these files into the app. `{{ }}`, `sc-if` and `sc-for` are the design tool, not React.
- `art/`: the final animations, icons and plants. Copy these into the app.
- `art.css`: how the new art is sized and placed.
- `accounts.css`: styles for login, register and the dashboard (`ac-` classes).
- `RULES.md`: what may and may not change.
- `PROMPTS.md`: the eight phases.

## The new art

The art comes from the team's `assets/sibol` branch, repaired. Use the files in `art/`, not the ones on that branch: those have broken frames, never rest and are much bigger.

- `gabo-*.webp`, `owl-*.webp`: animated pictures, 256 x 256, see-through background. The rest between moves is already inside the file.
- `*-still.webp`: the same pose without movement.
- `icon-*.webp`: topics, learning modes, class, nothing found. `icon-folder` is spare.
- `plant-0` to `plant-3`: mastery 0 to 39%, 40 to 69%, 70 to 99%, 100%.

| File | Where |
|---|---|
| `gabo-wave` | Welcome, Lessons, Profile, student login |
| `gabo-point` | Grade step, "Read both cards", join a class |
| `gabo-read` | Preparing questions, Browse |
| `gabo-write` | Practice |
| `gabo-geometry` | Lesson brief |
| `gabo-idea` | Wrong answer, review, nothing found, wrong PIN, laptop not found |
| `gabo-celebrate` | Correct answer, results, mastery step, nothing due |
| `gabo-listen`, `gabo-steps` | Listen mode, Step by Step mode |
| `gabo-idle` | Waiting for approval. The still version is on the round help button |
| `gabo-calm-still` | Calm mode, always still |
| `owl-*` | Teacher screens only: `teach`, `wave`, `board`, `read`, `think`, `star` |

Games keep the cat with the controller that is in the app now. The cat is the learner's buddy. The owl is the teacher.

**Still pictures only** on question screens in class and in games, in Calm mode, and when the device asks for less motion.

The name stays Teacher Gabo everywhere until the team decides.

## Follow these instead of the pictures

1. Welcome and setup have no floating numbers, even though some pictures show them.
2. Tapping an option only selects it. The button says "Submit Answer". The pictures still show "Answer", "Plant" and similar.
3. Every name, score, date, lesson, message and class code is a sample. Use real data. Keep the app's own messages from Gabo.
4. "3 lessons on this device will move": count the real lessons. Hide the box when there are none.
5. "Good morning" follows the time of day.
6. The pictures show one class. Show a class picker only when a teacher has more than one.
7. Profile: use the header and blue board of `Profile`, `Profile-Grade` and `Profile-Language`, with and without an account. This replaces the calmer header that `Profile-Class` and `Profile-Join` show. Their class card still applies.
8. Keep "Enter 3D Class" and leave the 3D class itself unchanged.

## Movement between pages and on buttons

Small and quick. Nothing bounces, zooms or slides across the screen.

| What | Standard, Listen, Step by Step | Calm | Less motion |
|---|---|---|---|
| Changing tab or page | new page fades in and rises 6px, 180ms, ease-out | fade only, 180ms | none |
| Bottom menu | the blue shape behind the chosen icon fades and grows from 92%, 180ms | fade only | none |
| Tabs and filters inside a page | color change 150ms, new content fades in 150ms | the same | color changes at once |
| Any button | presses to 97% in 80ms, returns in 140ms, no overshoot | color change only | color change only |
| Setup steps | new step fades in and moves 12px from the right (from the left for Back), 200ms | fade only | none |
| Dialogs and sheets | background fades, sheet rises 16px, 200ms | fade only | none |

The bottom menu, header buttons and background stay still while the page changes. A quick second tap never waits for an animation.

## Fixed rules for the numbers

- Mastery is the app's own value, 0 to 1. Average mastery = the average of started lessons, as in `summarizeLessons`.
- Class mastery = the average of the students who have started at least one lesson.
- Needs help = average below 40%, or no answer for 7 days, or no lesson started.
- Hardest for the class = lowest average among lessons started by at least 4 students, or by everyone when fewer than 4 have started.
- An assignment is finished when mastery of that lesson reaches 70%.

## Screens

### 1. Welcome and setup

- `Main`: Welcome
- `Setup-Grade`: Setup 1: grade
- `Setup-Grade-Picked`: Setup 1: grade picked
- `Setup-Name`: Setup 2: name
- `Setup-Name-Typed`: Setup 2: name typed
- `Setup-Mode`: Setup 3: learning mode
- `Setup-Hello`: Setup 4: meet Gabo
- `Setup-Mastery`: Setup 5: mastery

### 2. Main tabs

- `Lessons-New`: Lessons: new learner
- `Lessons`: Lessons
- `Lessons-Closed`: Lessons: all topics closed
- `Lessons-Started`: Lessons: started filter
- `Browse`: Browse all topics
- `Practice`: Practice
- `Games`: Games
- `Profile-New`: Profile: new learner
- `Profile`: Profile
- `Profile-Achievements`: Profile: all achievements
- `Profile-Grade`: Profile: grade level open
- `Profile-Confirm`: Profile: change grade warning
- `Profile-Language`: Profile: language open
- `Profile-Mode`: Profile: learning mode open

### 3. Lesson and answers

- `Class-Question`: Class 3: question
- `Class-Picked`: Class 3: answer picked
- `Class-Wrong`: Wrong answer
- `Class-Correct-Flash`: Correct: first moment
- `Class-Correct`: Correct answer
- `Brief`: Lesson brief 1: overview
- `Brief-Steps`: Lesson brief 2: steps
- `Brief-Ready`: Lesson brief: class unlocked
- `Preparing`: Preparing questions
- `Class-Explain`: Class 1: explanation
- `Class-Example`: Class 2: example
- `Class-Results`: Class 4: results
- `Class-Review`: Class 4: results with review
- `Ask`: Ask Teacher Gabo
- `Ask-Question`: Ask: typing a question
- `Ask-Listening`: Ask: listening
- `Ask-Thinking`: Ask: thinking
- `Ask-Answer`: Ask: answer

### 4. Games

- `Store-Setup`: Store Game: set up
- `Store-Play`: Store Game: question
- `Store-Wrong`: Store Game: wrong answer
- `Store-Correct`: Store Game: correct answer
- `Store-Results`: Store Game: results
- `Game-Preparing`: Games: preparing
- `Garden-Setup`: Garden Game: set up
- `Garden-Play`: Garden Game: question
- `Garden-Wrong`: Garden Game: wrong answer
- `Garden-Correct`: Garden Game: correct answer
- `Garden-Results`: Garden Game: results
- `House-Setup`: House Builder: set up
- `House-Play`: House Builder: question
- `House-Wrong`: House Builder: wrong answer
- `House-Correct`: House Builder: correct answer
- `House-Results`: House Builder: results
- `Fiesta-Setup`: Fiesta Booth: set up
- `Fiesta-Play`: Fiesta Booth: question
- `Fiesta-Wrong`: Fiesta Booth: wrong answer
- `Fiesta-Correct`: Fiesta Booth: correct answer
- `Fiesta-Results`: Fiesta Booth: results

### 5. Learning modes

- `Switch-Calm`: Switching mode: Calm
- `Switch-Listen`: Switching mode: Listen
- `Switch-Steps`: Switching mode: Steps
- `Calm-Lessons`: Calm: lessons
- `Calm-Games`: Calm: games
- `Calm-Question`: Calm: question
- `Calm-Wrong`: Calm: wrong answer
- `Calm-Correct`: Calm: correct answer
- `Listen-Lessons`: Listen: lessons
- `Listen-Question`: Listen: question
- `Listen-Wrong`: Listen: wrong answer
- `Listen-Correct`: Listen: correct answer
- `Steps-Lessons`: Steps: lessons
- `Steps-Card`: Step by Step: step card
- `Steps-Card-Wrong`: Step by Step: try again
- `Steps-Question`: Steps: question
- `Steps-Wrong`: Steps: wrong answer
- `Steps-Correct`: Steps: correct answer

### 6. Offline, empty and Tagalog

- `Offline`: Offline notice
- `Back-Online`: Back online notice
- `Filter-Empty`: Lessons: empty filter
- `Practice-Empty`: Practice: nothing due
- `Search-Empty`: Search: no results
- `Lessons-Filipino`: Lessons in Filipino
- `Practice-Filipino`: Practice in Filipino
- `Games-Filipino`: Games in Filipino
- `Profile-Filipino`: Profile in Filipino
- `Lessons-Taglish`: Lessons in Taglish

### 7. Landing page

- `Landing`: Landing page: desktop
- `Landing-Phone`: Landing page: phone

### 9. Login and register

- `Role`: Who is using SIBOL?
- `Student-Login`: Student: log in
- `Student-Login-Wrong`: Student: wrong PIN
- `Student-Register`: Student: join a class
- `Student-Waiting`: Student: waiting for approval
- `Login-Offline`: Log in: laptop not found
- `Teacher-Login`: Teacher: log in
- `Teacher-Register`: Teacher: create an account
- `Teacher-New-Class`: Teacher: make a class
- `Teacher-Class-Ready`: Teacher: class code
- `Lessons-Assigned`: Lessons: from your teacher
- `Profile-Class`: Profile: your class
- `Profile-Join`: Profile: no account yet
- `Brief-Assigned`: Lesson from your teacher

### 10. Teacher dashboard

- `Teacher-Overview`: Dashboard: students
- `Teacher-Student`: Dashboard: one student
- `Teacher-Assign`: Dashboard: guide a student
- `Teacher-Assignments`: Dashboard: assignments
- `Teacher-Class`: Dashboard: class and approvals
- `Teacher-Empty`: Dashboard: no students yet
- `Teacher-Loading`: Dashboard: loading
- `Teacher-Offline`: Dashboard: laptop not found
- `Teacher-Overview-Tablet`: Dashboard: students, tablet
- `Teacher-Overview-Phone`: Dashboard: students, phone
- `Teacher-Student-Phone`: Dashboard: one student, phone

### 11. Animations and icons

- `Animations`: Animations, icons and plants
