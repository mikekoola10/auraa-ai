import crypto from 'node:crypto';
import Stripe from 'stripe';
import { postEvent } from './base44.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' });

export async function createCheckoutSession(req, res) {
  try {
    const price = process.env.STRIPE_PRICE_ID;
    if (!price) return res.status(400).json({ error: 'STRIPE_PRICE_ID missing' });

    const session = await stripe.checkout.sessions.create({
      mode: process.env.ENABLE_SUBSCRIPTION === 'true' ? 'subscription' : 'payment',
      line_items: [{ price, quantity: 1 }],
      success_url: `${req.headers.origin || 'http://localhost:5173'}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.origin || 'http://localhost:5173'}/cancel`,
      client_reference_id: req.user?.id || undefined
    }, { idempotencyKey: crypto.randomUUID() });

    return res.json({ url: session.url });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

export async function stripeWebhook(req, res) {
  const sig = req.headers['stripe-signature'];
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, secret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === 'checkout.session.completed' ||
        event.type === 'customer.subscription.created' ||
        event.type === 'customer.subscription.updated' ||
        event.type === 'customer.subscription.deleted') {

      if (process.env.ENABLE_BASE44 === 'true' && process.env.BASE44_API_URL && process.env.BASE44_API_KEY) {
        const s = event.data.object;
        const payload = {
          eventType: event.type,
          userId: s.client_reference_id || s.customer || null,
          amount: s.amount_total || s.plan?.amount || null,
          currency: s.currency || s.plan?.currency || 'usd',
          productId: s.metadata?.productId || null,
          ts: Date.now()
        };
        await postEvent({
          apiUrl: process.env.BASE44_API_URL,
          apiKey: process.env.BASE44_API_KEY,
          body: payload
        });
      }
    }
    res.json({ received: true });
  } catch (e) {
    res.status(500).send(`Handler error: ${e.message}`);
  }
}