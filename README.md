# Youngs Capital — Zubair YC Help (Server)

Node.js API for the 3‑message demo using OpenAI Responses API.

## Environment
Copy `.env.example` to `.env` and fill values.

```env
OPENAI_API_KEY=sk-xxxx
ALLOWED_ORIGINS=https://your-web-app.vercel.app
PORT=8787
DEMO_MAX=3
```

## Local run
```bash
npm i
npm run dev
# server on http://localhost:8787
```

## Docker
```bash
docker build -t yc-bot-demo .
docker run -p 8787:8787 --env-file .env yc-bot-demo
```

## Deploy (Render.com - free tier)
1. Create a new **Web Service** from this `server` folder’s repo.
2. Runtime: Node 20, Build Command: `npm i`, Start Command: `npm start`.
3. Set environment variables from `.env.example` (DO NOT commit actual key).
4. Note your service URL, e.g., `https://yc-bot-demo.onrender.com`.
