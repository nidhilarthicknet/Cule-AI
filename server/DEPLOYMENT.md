# Deploying the Cule inference service

The GitHub Pages site is a static frontend. This API and Ollama must run on a separate Metxon-controlled server that stays online. Do not expose Ollama's port 11434 publicly.

## 1. Prepare the server

Use a Linux server with sufficient RAM/VRAM for Qwen3 4B. A GPU is recommended for acceptable response times. Install Docker Engine and Docker Compose.

Clone this repository, then create the deployment environment file:

```bash
cp .env.example .env
```

Fill in the Supabase project URL, public/anon key, server-only service-role key, CORS origin and a long random admin token. Never commit `.env`. Never put the service-role key or admin token in frontend `config.js`.

## 2. Start the services

```bash
docker compose up -d --build
docker compose exec ollama ollama pull qwen3:4b
```

Create the Cule 1.1 teacher model from the Qwen3 base:

```bash
docker compose cp server/Modelfile.teacher ollama:/tmp/Modelfile.cule
docker compose exec ollama ollama create cule:1.1 -f /tmp/Modelfile.cule
```

Check model availability:

```bash
docker compose exec ollama ollama list
curl http://127.0.0.1:8000/health
```

The API reports whether the configured teacher and Gen Alpha models are installed. Gen Alpha remains unavailable until a successfully trained adapter is exported, converted/imported as an Ollama model, and named `cule-gen-alpha`. Do not create a fake alias that points to the teacher; that would misrepresent which model answered.

## 3. Expose the API safely

Put a TLS reverse proxy (for example, Caddy or Nginx) in front of localhost port 8000 and expose only HTTPS. Restrict inbound ports at the firewall. Keep Ollama reachable only on the private Docker network. Configure rate limits and monitoring before public launch.

Set the final HTTPS API base URL in the GitHub Pages `config.js`:

```js
CULE_API_URL: "https://YOUR-API-DOMAIN"
```

Then add the website URL and any auth callback URL to Supabase Authentication URL configuration.

## 4. How the models work

- Cule 1.1 is the teacher and default answer model.
- In Learn Mode, teacher exchanges with explicit training consent are written to `cule_training_queue` as `pending_review`.
- Private Mode exchanges are never inserted into that training queue.
- Queue entries are not instant weight updates. An authorized Metxon reviewer must approve examples before they are exported for a future training batch.
- Gen Alpha is a separate experimental model. It must be evaluated against held-out questions before promotion.

The API admin endpoints require the server-only `CULE_ADMIN_TOKEN` header:

- `GET /admin/training-queue?status=pending_review`
- `PATCH /admin/training-queue/{id}` with JSON `{"status":"approved"}` or `{"status":"rejected"}`
- `GET /admin/training-export` to retrieve approved records

Example:

```bash
curl -H "X-Cule-Admin-Token: $CULE_ADMIN_TOKEN" \
  "https://YOUR-API-DOMAIN/admin/training-queue?status=pending_review"
```

Never expose the admin token to the browser.

## 5. Test

```bash
curl https://YOUR-API-DOMAIN/health
```

Sign in through the Cule website and send a test message. The API validates the Supabase access token before calling Ollama. For web search, enable the Web Search toggle; the API retrieves web snippets and returns their URLs as sources.
