import 'dotenv/config';
import express from 'express';
import bodyParser from 'body-parser';
import { createCheckoutSession, stripeWebhook } from './stripeHandlers.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use('/api', express.json());
app.post('/api/stripe/create-checkout-session', createCheckoutSession);
app.post('/api/stripe/webhook', bodyParser.raw({ type: 'application/json' }), stripeWebhook);
app.get('/api/health', (_req, res) => res.json({ ok: true }));

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => console.log(`API listening on ${PORT}`));
}

export default app;