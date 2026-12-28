# Local AI tutor runbook

The optional edge tutor runs in LM Studio on a host you control. It is not required for lesson playback, bundled practice, or offline QA. The model does not run on the phone.

## Local-only setup on Apple Silicon

1. Install Node 24 and LM Studio. In LM Studio, download the Apple Silicon build of `google/gemma-4-e2b`, load it, and start the local server on port `1234`. Keep that server bound to loopback.
2. From the SIBOL project folder run `npm ci`, `npm run build`, and `node scripts/edge-hub.mjs`.
3. Open `http://localhost:8787`, enter a math lesson and ask a new question. Confirm the answer is labeled as coming from the AI server, not from a cached explanation. If it falls back, check that the model is loaded and the hub can reach port `1234`.
4. To check the same-host offline path, disconnect internet and ask a different question with the model and hub still running. Run `node scripts/edge-mode-check.mjs` to exercise reply formatting. These checks do not validate educational accuracy; have a teacher review answers.

For the optional native launcher, run `sh scripts/setup.sh` on Apple Silicon. It builds the launcher locally when the Xcode Command Line Tools are available. You can use the manual instructions without the native app.

## Optional remote clients

The launcher does not open a phone tunnel unless `EDGE_NGROK_URL` is explicitly configured in its environment. Do not expose LM Studio. For an approved deployment, configure only endpoints and accounts you control, allow only the intended app origin, and check what data any remote provider receives. The default local QA setup needs no tunnel or cloud credentials.
