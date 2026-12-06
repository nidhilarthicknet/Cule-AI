# Cule AI — Metxon Industries

Cule AI is the Metxon assistant web client. This repository contains the first browser UI, Supabase account integration, account-scoped chat history, privacy-mode controls, model selection, and Metxon data connector UI.

## Current implementation

- Metxon Supabase email/password sign-in using the existing Metxon Supabase project.
- Supabase session persistence on the same device/browser.
- Profile username lookup from `public.profiles`.
- Cule conversation history stored in `mettin_ai_conversations` and `mettin_ai_messages`, scoped with `assistant_key = 'cule-ai'` and protected by existing row-level security.
- Seven-day expiry for Cule conversations. The client removes expired Cule conversations when the user signs in.
- Learn Mode / Private Mode choice, saved in `cule_user_preferences` so the preference follows the signed-in account. Private Mode sends `training_consent: false`.
- Cule 1.1 is the default teacher and answers ordinary chats. Gen Alpha Search remains published as a separate web-only AI search experience that must answer from live search results and approved web resources.
- Think and Web Search request flags.
- Optional user-controlled Metxon context retrieval from RLS-protected holdings, stock observations, transactions, MetCart orders and Mettin projects.
- Cule loading animation.

## Deploy to GitHub Pages

1. In GitHub, open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` deploys the site after each push to `main`.
3. The site will be published at `https://nidhilarthicknet.github.io/Cule-AI/` after Pages finishes deployment.

## Supabase configuration

`config.js` contains the Supabase project URL and a public publishable key. Publishable keys are designed for browser use. Never put a service-role key, database password, or model-server secret in this repository.

The frontend uses the existing Metxon Supabase project and its `profiles`, `mettin_ai_conversations`, and `mettin_ai_messages` tables, plus the Cule-specific `cule_user_preferences` table. The existing chat table RLS policies restrict conversations and messages to their owner. Metxon data tables are queried only after the user enables Connect Metxon, and their existing RLS policies apply.

## Required before live AI answers

The UI is connected to Supabase authentication and chat persistence, but the model inference service is not deployed by this repository. Set `CULE_API_URL` in `config.js` to the HTTPS base URL of a Metxon-controlled inference API that implements:

`POST /chat`

Request JSON:
- `message`
- `model`: `cule-1.1` or `cule-gen-alpha`
- `mode`: `learn` or `private`
- `think` (boolean)
- `web_search` (boolean)
- `training_consent` (boolean)
- `student_observer` (boolean)
- optional `metxon_context`

The request includes the signed-in user's Supabase access token as a Bearer token. The server must validate the token, enforce ownership and consent, call the local/Metxon-hosted model service, and return JSON containing a non-empty `answer`. It must not trust client-supplied user IDs or consent flags without server-side validation.

Cule 1.1 remains the Auto/default teacher. Gen Alpha is experimental and must not be promoted to default until it passes evaluation. Student learning must be batch-based and limited to consented Learn Mode examples. Do not train on Private Mode messages.

## Important production notes

- GitHub Pages is static hosting; it does not run Ollama or Qwen.
- The Ollama Qwen model currently available in Kaggle is not a public inference server. A secure, always-on Metxon-controlled inference deployment is still required for live responses.
- The current client retrieves relevant Metxon rows and sends them to the configured inference API only when Connect Metxon is enabled. Review data minimization and privacy requirements before production.
- For robust seven-day deletion, add a server-side scheduled cleanup job. The current client performs expiry cleanup when a user signs in.
- Configure Supabase Auth redirect URLs to include the GitHub Pages URL.
- Test sign-in, RLS, chat expiry, privacy-mode behavior and model API integration before announcing public availability.

## Inference API and model deployment

A FastAPI inference service is included in `server/`. It validates the signed-in Metxon Supabase access token, calls the private Ollama model host, optionally performs web search, and returns answer text plus source URLs.

- `docker-compose.yml` starts the private Ollama runtime and Cule API.
- `server/Modelfile.teacher` defines the Cule 1.1 teacher persona on top of Qwen3 4B.
- `server/DEPLOYMENT.md` explains how to deploy the API on a Metxon-controlled server.
- `supabase/migrations/20261206_cule_training_queue_and_retention.sql` creates the consented training review queue and schedules seven-day chat deletion. This migration has been applied to the connected Metxon Supabase project.
- In Learn Mode, every Cule 1.1 teacher exchange is saved as a pending Gen Alpha learning example only after the server verifies the user's saved Learn Mode consent. Gen Alpha Search does not create teacher-answer training targets. Web snippets from either mode can be saved as pending resources for human review. Nothing is trained live; a Metxon reviewer must approve examples and resources before a future fine-tuning batch.
- Private Mode messages are not added to the training queue.

**Live inference is not deployed yet.** The GitHub Pages app cannot run Ollama, and this repository does not contain the 2.33 GB Kaggle model files or the Gen Alpha adapter. Provision the private model host, install the teacher model, complete and export the Gen Alpha training adapter, then set `CULE_API_URL` in `config.js` to the HTTPS API URL. Do not advertise the AI as live until this is done.

## Run locally

Serve this folder from a local static HTTP server (not by opening `index.html` as a file), then visit the local URL. For example:

```bash
python -m http.server 8080
```


## Gen Alpha web research and resource learning

- Selecting **Gen Alpha Search** forces live web search even if the Web Search button is off. It also retrieves relevant resources previously approved in `cule_knowledge_resources`. If no sources are retrieved, it refuses to fabricate an answer.
- Kaggle installs a separate Ollama model name, `cule-gen-alpha:latest`, from the same Qwen3 4B base. This is an **untrained research-mode model**, not a fine-tuned Gen Alpha checkpoint. Its answers are experimental and should be checked.
- In Learn Mode only, and only when the server confirms the account's saved Learn Mode preference, every Cule 1.1 question + teacher answer + any retrieved web sources enters the Gen Alpha learning review queue. New web snippets enter the pending resource library. Gen Alpha Search outputs are not used as teacher targets. Private Mode never queues chats or resources.
- Admin review endpoints: `GET /admin/training-queue`, `PATCH /admin/training-queue/{id}`, `GET /admin/knowledge-resources`, `PATCH /admin/knowledge-resources/{id}`, and `GET /admin/training-export`. All require the server-side `CULE_ADMIN_TOKEN`.
- The training export contains only reviewed resources and approved Cule 1.1 teacher targets. Gen Alpha Search draft answers are deliberately excluded as training targets to prevent it learning to imitate its unverified mistakes.
- Actual fine-tuning and evaluation are a later batch operation; no online weight updates happen during chats. Gen Alpha must pass evaluation before being promoted.


## Review and curate Gen Alpha learning data

Open `https://nidhilarthicknet.github.io/Cule-AI/admin.html` while the Kaggle server is running. Paste the temporary HTTPS API URL and the `CULE_ADMIN_TOKEN` printed by the first Kaggle setup cell. Review and approve/reject pending web resources and conversation examples, then export the approved training bundle. The admin token is temporary for that Kaggle session; do not publish or share it.


## Teacher-to-student learning behavior

- **Cule 1.1 is the default and normal chat model.** Users can ask it anything; in Learn Mode, every teacher question and answer is captured for Gen Alpha after server-side consent verification.
- **Gen Alpha Search remains published as a separate web-only search experience.** It forces live web retrieval, combines those results with approved resources, cites sources, and refuses to answer if it cannot retrieve evidence. It is not the default chat teacher.
- **Private Mode is never collected.** Switching to Learn Mode is an explicit account-level opt-in.
- Captured teacher exchanges are pending examples, not instant weight updates. A reviewer approves them; the approved bundle is then used for a scheduled fine-tuning/evaluation run. The live Gen Alpha model does not change during a conversation.
