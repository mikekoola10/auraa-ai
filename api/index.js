
import 'dotenv/config';
import express from 'express';
import bodyParser from 'body-parser';
import { createCheckoutSession, stripeWebhook } from './stripeHandlers.js';
import router from './router.js';
import adapterLoader from './adapterLoader.js';
import policyLoader from './policyLoader.js';
import logger from './logger.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Load adapters and policy, then initialize the router
async function initializeRouter() {
  try {
    const adapters = await adapterLoader.loadAdapters();
    const policy = policyLoader.loadPolicy();
    router.init({ adapters, policy });
  } catch (err) {
    logger.error('Failed to initialize router:', err);
    process.exit(1);
  }
}

initializeRouter();

app.use('/api', express.json());
app.post('/api/stripe/create-checkout-session', createCheckoutSession);
app.post('/api/stripe/webhook', bodyParser.raw({ type: 'application/json' }), stripeWebhook);
app.post('/api/llm/route', async (req, res) => {
  const result = await router.route(req.body);
  res.json(result);
});
app.get('/api/health', (_req, res) => res.json({ ok: true }));

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => console.log(`API listening on ${PORT}`));
}

export default app;
