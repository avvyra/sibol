# Accounts and teacher dashboard: approved design (30 December 2026)

Only the new screens. Everything else in the app keeps its current look.

- `screens/`: a picture of every new screen. Match these.
- `html/`: the wording, order and class names behind each picture. Do not copy these files into the app.
- `accounts.css`: the styles for the new screens (`ac-` classes). Reuse the values. The `sb-` classes already exist in the app.
- `RULES.md`: what may and may not change.
- `PROMPTS.md`: the six phases to build.

## Screens

| Group | Pictures |
|---|---|
| Who is using SIBOL | `Role` |
| Student | `Student-Login`, `Student-Login-Wrong`, `Student-Register`, `Student-Waiting`, `Login-Offline` |
| Teacher account | `Teacher-Login`, `Teacher-Register`, `Teacher-New-Class`, `Teacher-Class-Ready` |
| Added to the student app | `Lessons-Assigned`, `Profile-Class`, `Profile-Join` |
| Dashboard, laptop | `Teacher-Overview`, `Teacher-Student`, `Teacher-Assign`, `Teacher-Assignments`, `Teacher-Class` |
| Dashboard states | `Teacher-Empty`, `Teacher-Loading`, `Teacher-Offline` |
| Dashboard, small screens | `Teacher-Overview-Tablet`, `Teacher-Overview-Phone`, `Teacher-Student-Phone` |

`Lessons-Assigned` changes one thing on Lessons: the "From your teacher" card. `Profile-Class` and `Profile-Join` have a calmer header than the Profile in the app: use it for Profile with and without an account.

## Follow these instead of the pictures

1. Every name, score, date, lesson, message and class code is a sample. Use real data.
2. The quote on Lessons and "Practice makes math easier" are samples too. Keep the app's own messages.
3. "3 lessons on this device will move": count the real lessons. Hide the box when there are none.
4. "Good morning" follows the time of day.
5. The pictures show one class. A teacher may have several: show a class picker only when there is more than one.

## Fixed rules for the numbers

- Mastery is the app's own value, 0 to 1. Average mastery = the average of started lessons, as in `summarizeLessons`.
- Class mastery = the average of the students who have started at least one lesson.
- Needs help = average below 40%, or no answer for 7 days, or no lesson started.
- Hardest for the class = lowest average among lessons started by at least 4 students, or by everyone when fewer than 4 have started.
- An assignment is finished when mastery of that lesson reaches 70%.
