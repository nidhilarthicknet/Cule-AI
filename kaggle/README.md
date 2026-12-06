# Kaggle GPU runner for Cule AI

## Important: import the notebook into Kaggle first

**Do not open the downloaded .ipynb file on your PC and expect GPU/Internet settings to appear.** Those are Kaggle runtime settings, not settings inside the downloaded file.

1. Open https://www.kaggle.com/code and sign in.
2. Choose New Notebook. In the notebook editor, use File → Import Notebook (or the notebook import/upload option shown by Kaggle) and select kaggle/cule_ai_server.ipynb from your computer. You can download just that file from the GitHub file page first.
3. Once the notebook is open inside Kaggle, open the right-side Settings / Session options panel.
4. Under Accelerator, select an available GPU (prefer GPU T4 x2 if offered; otherwise select an available GPU). Save/apply the setting.
5. Turn Internet on in the same settings panel and save/apply it.
6. Restart the Kaggle session if prompted. Run the notebook cells from the top.
7. The first setup cell checks that Kaggle actually granted GPU and Internet. If either is unavailable, it stops and tells you which Kaggle setting to fix.

If the GPU option is missing or disabled, check your Kaggle account's phone verification, GPU quota/usage, and any competition or notebook restrictions. If Internet is unavailable, check Kaggle account verification and notebook settings. These permissions cannot be switched on by editing the downloaded file or from GitHub.

## Kaggle Secrets

In the Kaggle notebook editor, open Add-ons → Secrets and create the following secrets, enabling notebook access for each:

- SUPABASE_URL: https://brahcvovidgjjzpkxsms.supabase.co
- SUPABASE_ANON_KEY: the project's publishable/anon key (the same public key used by the web app)
- SUPABASE_SERVICE_ROLE_KEY: the service-role secret from Supabase

Never paste the service-role key into notebook code, GitHub, or the webpage.

## Start Cule AI

Run all cells in order. The notebook installs Ollama, downloads Qwen3 4B, creates the Cule 1.1 teacher model, starts the FastAPI service and opens a temporary HTTPS Cloudflare tunnel.

When it prints a URL ending in .trycloudflare.com:

1. Open https://nidhilarthicknet.github.io/Cule-AI/.
2. Sign in with your Metxon account.
3. Open Settings → AI server.
4. Paste the printed HTTPS URL, click Save URL, then Test connection.
5. Keep the Kaggle session running while chatting.

The API URL is saved only in that browser's local storage. Enter it again on another device and whenever Kaggle generates a new tunnel URL.

## Runtime limitations

- Kaggle is a temporary development/testing runtime, not an always-on production host. Ending or idling out the session stops the API and tunnel.
- This notebook currently serves Cule 1.1. Gen Alpha is not activated because a successfully trained adapter/model has not yet been produced and installed.
- Ollama listens only on localhost; only the authenticated FastAPI service is exposed through the tunnel.
- Chat requests require a valid Supabase user access token. Private Mode exchanges are not sent to the training queue. Learn Mode examples are queued only when the user's saved preference is Learn Mode and the request explicitly carries consent.
