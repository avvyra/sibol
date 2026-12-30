<div align="center">
  <img src="public/pwa-192x192.png" alt="Sibo, the SIBOL mascot, wearing blue headphones" width="112" />
  <h1>SIBOL</h1>
  <p><strong>Math practice that keeps going when the internet drops.</strong></p>
  <p>Grades 4–6 · Filipino learners · Cerebro–TIC EdTech Challenge</p>
  <p>
    <a href="#run-locally">Run locally</a> ·
    <a href="#grade-4-pilot">Grade 4 pilot</a> ·
    <a href="docs/qa/README.md">QA guide</a>
  </p>
</div>

**SIBOL** stands for **Student-centered Inclusive Bilingual Offline Learning**. It gives Filipino learners short math lessons, worked examples, and practice with immediate feedback. Progress is saved in the browser, so a learner can return to the same lesson on the same device and browser profile.

## Grade 4 pilot

**Priority area: Teaching and learning.** We want to see whether a Grade 4 learner can finish a short catch-up lesson on a school device when the internet drops. Our first lesson is **Angle Types**:

**Read the explanation → Follow a worked example → Classify angles → Review mistakes**

We plan to have a Grade 4 teacher check the material before a one-class pilot. We’ll record who completes the lesson, where learners ask for help, and whether they can classify a new angle independently. These are proposed measures, not reported results.

## Learning modes

| Mode | What changes |
| --- | --- |
| **Standard** | The default lesson and practice experience. |
| **Kalma · Calm** | A quieter screen with fewer decorations and simpler feedback. |
| **Pakinig · Listen** | Larger practice text and read-aloud controls on supported devices. |
| **Hakbang · Step by Step** | A more prominent guide on questions with authored steps. |

Learners can switch modes in Profile. The app offers English, Filipino, and Taglish; some lesson material still needs translation and teacher review. Content is based on the Philippine DepEd MATATAG curriculum. The modes are learning preferences, not diagnoses or proven interventions.

## Run locally

Install **Node.js 24 LTS** and a current browser such as Chrome. Open a terminal in the local project folder:

```sh
npm ci
npm run dev
```

On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is blocked. Open the URL Vite prints, normally `http://localhost:5173`. Lessons and bundled practice do not require an account, an `.env` file, or an AI model.

### Test offline

```sh
npm test
npm run build
npm run preview
```

Open the preview URL, normally `http://localhost:4173`, and load the app once while connected. In Chrome DevTools, check **Application → Service Workers** and wait for the worker to control the page. Set **Network → Offline**, reload normally, and finish **Grade 4 → Angle Types**. Reload again to check that mastery was saved. The dev and preview ports use separate browser storage.

Use the [QA matrix](docs/qa/Test-Cases.csv) and [defect log](docs/qa/Defect-Log.csv) to record your run. Start with the cases marked **P0 · Demo and pilot** on the device you’ll actually use.

### Optional: run Teacher Sibo with local AI

Cached lessons and practice work without the AI hub. Fresh AI replies require a model host; **the model does not run on the phone**. If no AI provider is available, Sibo can show a bundled lesson explanation rather than answer the learner’s exact question. Voice features depend on the browser and device.

Install [Ollama](https://ollama.com), leave it running (it listens on port `11434`), and download the model once:

```sh
ollama pull hf.co/aisingapore/Gemma-SEA-LION-v5-E2B-GGUF:Q4_K_M
```

Then run:

```sh
npm run build
node scripts/edge-hub.mjs
```

Open `http://localhost:8787`, ask a new math question, and check that the reply is labeled as coming from the AI server. The macOS launcher still starts LM Studio and has not been moved to Ollama, so start the hub by hand.

## School use and privacy

Use fictional nicknames and prompts during QA. Progress is stored per browser profile and site address; it does not sync, and clearing site data removes it. Optional remote providers may receive tutor questions, speech, or reply text depending on configuration. Review what is sent and obtain school approval and any required consent before testing with learners. Keep credentials and identifiable learner evidence out of the repo.

## License

SIBOL’s Cerebro edition builds on an existing prototype. Original copyright and attribution are retained in the [MIT license](LICENSE). This edition starts from the existing prototype’s source snapshot; the new commit history records work on this edition. Third-party assets, fonts, and models retain their own terms.
