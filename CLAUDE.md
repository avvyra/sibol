# SIBOL project notes

SIBOL is an offline-first math practice app for Filipino learners in Grades 4–6. This edition adapts an existing prototype; retain the copyright notice in `LICENSE` and distinguish established features from new work.

- Use `npm ci`, `npm test`, and `npm run build` before handing off changes. Use `npm run preview`, not the dev server, for service worker and offline QA.
- The pilot flow is Grade 4 → Angle Types → explanation → example → practice → results. Prefer teacher-reviewed, topic-specific help and reliable offline behavior over new features.
- Core lessons and progress work without an AI server. The optional local tutor uses the edge hub and LM Studio; the model does not run on the phone. Do not enable a public tunnel by default.
- Run manual checks using `docs/qa/README.md`. Use fictional learners and never commit credentials or identifiable learner evidence.
- Some inherited technical notes describe earlier tests or deployment setups. Treat them as historical context, not instructions to reuse anyone else's endpoints or claims about the current build.
