# Local AI tutor runbook

The optional edge tutor runs in Ollama on a host you control. It is not required for lesson playback, bundled practice, or offline QA. The model does not run on the phone.

## Local-only setup

1. Install Node 24 and Ollama. Run `ollama pull hf.co/aisingapore/Gemma-SEA-LION-v5-E2B-GGUF:Q4_K_M` once. Ollama serves on port `11434`; keep it bound to loopback.
2. From the SIBOL project folder run `npm ci`, `npm run build`, and `node scripts/edge-hub.mjs`.
3. Open `http://localhost:8787`, enter a math lesson and ask a new question. Confirm the answer is labeled as coming from the AI server, not from a cached explanation. If it falls back, check that `ollama list` shows the model and the hub can reach port `11434`. The first question after Ollama has been idle also loads the model, so ask one warm-up question before a demo.
4. To check the same-host offline path, disconnect internet and ask a different question with the model and hub still running. Run `node scripts/edge-mode-check.mjs` to exercise reply formatting. These checks do not validate educational accuracy; have a teacher review answers.

The native macOS launcher (`scripts/setup.sh`, `scripts/launcher.mjs`) still installs and starts LM Studio. Until it is moved to Ollama, use the manual instructions.

## Optional remote clients

The launcher does not open a phone tunnel unless `EDGE_NGROK_URL` is explicitly configured in its environment. Do not expose Ollama. For an approved deployment, configure only endpoints and accounts you control, allow only the intended app origin, and check what data any remote provider receives. The default local QA setup needs no tunnel or cloud credentials.
