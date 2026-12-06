# Kaggle GPU runner for Cule AI

## Server notebook

Open [cule_ai_server.ipynb](./cule_ai_server.ipynb) in Kaggle. This notebook starts the Cule 1.1 teacher model, the FastAPI application in `/server`, and a temporary HTTPS Cloudflare tunnel.

### One-time Kaggle setup

1. Import this notebook into Kaggle from the GitHub repository.
2. In notebook Settings, choose **GPU T4 x2** (or the GPU option available to your account) and enable **Internet**.
3. In **Add-ons → Secrets**, create:
   - `SUPABASE_URL`: `https://brahcvovidgjjzpkxsms.supabase.co`
   - `SUPABASE_ANON_KEY`: the project's publishable/anon key (the same public key used by the web app)
   - `SUPABASE_SERVICE_ROLE_KEY`: the service-role secret from Supabase
4. Enable notebook access for all three secrets.
5. Run all cells in order. Do not add secret values to notebook source or GitHub.

### Connect the website

When the notebook prints a URL ending in `.trycloudflare.com`:

1. Open [Cule AI](https://nidhilarthicknet.github.io/Cule-AI/).
2. Sign in with the Metxon account.
3. Open **Settings → AI server**.
4. Paste the printed HTTPS URL, select **Save URL**, then **Test connection**.
5. Keep the Kaggle session running while chatting.

The API URL is stored in that browser's local storage. It must be entered again on another device and whenever Kaggle creates a new tunnel URL.

## Runtime limitations

- Kaggle is a temporary development/testing runtime, not an always-on production host.
- Ending or idling out the Kaggle session stops the API and tunnel.
- This notebook currently serves **Cule 1.1**. Gen Alpha is not activated because a successfully trained adapter/model has not yet been produced and installed.
- Ollama listens only on localhost; only the FastAPI service is exposed through the tunnel.
- Chat requests require a valid Supabase user access token. Private Mode exchanges are not sent to the training queue. Learn Mode examples are queued only when the signed-in user's saved preference is Learn Mode and the request explicitly carries consent.
