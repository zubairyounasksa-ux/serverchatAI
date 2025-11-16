import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { nanoid } from 'nanoid';
import OpenAI from 'openai';

const app = express();
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const DEMO_MAX = Number(process.env.DEMO_MAX ?? 3);
const PORT = Number(process.env.PORT || 8787);

// Allowed origins: comma-separated list in env (e.g., https://your-domain.com,https://preview.your-domain.com)
function buildCorsOptions() {
  const env = process.env.ALLOWED_ORIGINS || '';
  const allowed = env.split(',').map(s => s.trim()).filter(Boolean);
  return {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowed.length === 0 || allowed.includes(origin)) return cb(null, true);
      return cb(new Error('Origin not allowed: ' + origin));
    },
    credentials: true
  };
}

// In-memory session store for demo counts (use Redis in production)
const demoStore = new Map(); // sessionId -> { used: number, createdAt: number }

app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '1mb' }));

// Basic rate-limit (per IP)
app.use('/api/', rateLimit({ windowMs: 60_000, max: 180 }));

// Health
app.get('/health', (_, res) => res.json({ ok: true, name: 'Zubair YC Help', demoMax: DEMO_MAX }));

// Issue a demo session
app.post('/api/session', (req, res) => {
  const sessionId = nanoid();
  demoStore.set(sessionId, { used: 0, createdAt: Date.now() });
  res.json({ sessionId, remaining: DEMO_MAX });
});

// Chat endpoint (enforces 3-message demo)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId, locale = 'en' } = req.body || {};
    if (!message || typeof message !== 'string') return res.status(400).json({ error: 'message is required' });
    if (!sessionId || typeof sessionId !== 'string') return res.status(400).json({ error: 'sessionId is required' });

    const sess = demoStore.get(sessionId);
    if (!sess) return res.status(400).json({ error: 'invalid session' });

    if (sess.used >= DEMO_MAX) {
      return res.status(402).json({
        error: 'demo_limit_reached',
        message: `Free demo finished. You used ${DEMO_MAX}/${DEMO_MAX} messages.`
      });
    }

    const systemPolicy = `
You are "Zubair YC Help", the assistant for Youngs Capital.
- Be clear and concise. If unsure, say so.
- Do not promise returns or provide insider information.
- If the user requests personal investment advice, add a brief risk disclaimer.
- Avoid asking for CNIC/IBAN/complete phone/email; direct users to secure account pages.
- Language: reply in Urdu if user writes in Urdu; else English.
    `.trim();

    const response = await client.responses.create({
      model: "gpt-5.1-mini",
      input: [
        { role: "system", content: systemPolicy },
        { role: "user", content: message }
      ],
      metadata: { app: "yc-bot-demo", sessionId, demo: true }
    });

    const text = response.output_text ?? "I could not generate a reply.";
    // increment usage after success
    sess.used += 1;
    demoStore.set(sessionId, sess);

    res.json({
      name: "Zubair YC Help",
      reply: text,
      remaining: Math.max(DEMO_MAX - sess.used, 0),
      model: response.model
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Chat failed" });
  }
});

app.listen(PORT, () => console.log(`Zubair YC Help demo server on :${PORT}`));
