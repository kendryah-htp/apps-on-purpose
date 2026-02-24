// ═══════════════════════════════════════════════════════════
// APPS ON PURPOSE — STRIPE WEBHOOK
// Cloudflare Pages Function
// File: functions/webhook/stripe.js
// Endpoint: https://your-site.pages.dev/webhook/stripe
// ═══════════════════════════════════════════════════════════

export async function onRequestPost(context) {
  const { request, env } = context;

  const RESEND_API_KEY = env.RESEND_API_KEY;
  const STRIPE_WEBHOOK_SECRET = env.STRIPE_WEBHOOK_SECRET;
  const STRIPE_SECRET_KEY = env.STRIPE_SECRET_KEY;
  const GHL_WEBHOOK_URL = env.GHL_WEBHOOK_URL || '';
  const FROM_EMAIL = env.FROM_EMAIL || 're@elvt.social';
  const FROM_NAME = env.FROM_NAME || 'ELVT Social — Apps on Purpose';
  const NOTIFY_EMAIL = env.NOTIFY_EMAIL || 'kendryah@highticketpurpose.com';

  const PLAN_NAMES = {
    'price_1T3gqo0490AThCZFXMpe0xwZ': 'Starter',
    'price_1T3gqr0490AThCZFJxTNqvs6': 'Creator License',
    'price_1T3gqu0490AThCZF5tE4mu2d': 'Creator License (Activation)',
    'price_1T3gqx0490AThCZFe2kX0xWF': 'Agency',
    'price_1T3gr00490AThCZFKwMqWz6j': 'Agency (Activation)',
  };

  const body = await request.text();

  // ─── VERIFY STRIPE SIGNATURE ───
  if (STRIPE_WEBHOOK_SECRET) {
    const sig = request.headers.get('stripe-signature');
    const isValid = await verifyStripeSignature(body, sig, STRIPE_WEBHOOK_SECRET);
    if (!isValid) {
      return new Response('Invalid signature', { status: 400 });
    }
  }

  let event;
  try {
    event = JSON.parse(body);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  // ─── PURCHASE COMPLETE ───
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const customerEmail = session.customer_details?.email || session.customer_email || '';
    const customerName = session.customer_details?.name || 'Friend';
    const firstName = customerName.split(' ')[0];
    const amountPaid = ((session.amount_total || 0) / 100).toFixed(2);
    const currency = (session.currency || 'usd').toUpperCase();
    const priceId = session.metadata?.price_id || '';
    const planName = PLAN_NAMES[priceId] || session.metadata?.plan || 'Apps on Purpose';

    const tasks = [];

    if (customerEmail) {
      tasks.push(sendWelcomeEmail(customerEmail, firstName, planName, FROM_NAME, FROM_EMAIL, RESEND_API_KEY));
    }

    tasks.push(sendSaleNotification(
      customerEmail, customerName, planName, amountPaid, currency,
      NOTIFY_EMAIL, FROM_NAME, FROM_EMAIL, RESEND_API_KEY
    ));

    if (GHL_WEBHOOK_URL) {
      tasks.push(fireGHL(GHL_WEBHOOK_URL, {
        eventType: 'purchase_completed',
        platform: 'apps-on-purpose',
        email: customerEmail,
        name: customerName,
        plan: planName,
        amount: amountPaid,
        currency,
        sessionId: session.id,
        timestamp: new Date().toISOString()
      }));
    }

    await Promise.allSettled(tasks);
  }

  // ─── SUBSCRIPTION CANCELLED ───
  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object;
    if (GHL_WEBHOOK_URL) {
      await fireGHL(GHL_WEBHOOK_URL, {
        eventType: 'subscription_cancelled',
        platform: 'apps-on-purpose',
        stripeCustomerId: sub.customer,
        timestamp: new Date().toISOString()
      });
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

// ─── STRIPE SIGNATURE VERIFICATION (Web Crypto) ───
async function verifyStripeSignature(payload, sigHeader, secret) {
  try {
    const parts = sigHeader.split(',');
    const tPart = parts.find(p => p.startsWith('t='));
    const v1Part = parts.find(p => p.startsWith('v1='));
    if (!tPart || !v1Part) return false;

    const timestamp = tPart.slice(2);
    const signature = v1Part.slice(3);
    const signedPayload = `${timestamp}.${payload}`;

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const computed = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signedPayload));
    const computedHex = Array.from(new Uint8Array(computed))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    return computedHex === signature;
  } catch {
    return false;
  }
}

// ─── WELCOME EMAIL ───
async function sendWelcomeEmail(to, firstName, planName, fromName, fromEmail, apiKey) {
  const isCreator = planName.includes('Creator');
  const isAgency = planName.includes('Agency');

  const bonusBlock = isCreator
    ? `<div style="background:#1A1208;border-left:3px solid #C9A96E;padding:20px 24px;margin:24px 0;"><p style="margin:0 0 6px;font-size:12px;color:#C9A96E;letter-spacing:0.1em;text-transform:uppercase;">Creator License Active</p><p style="margin:0;font-size:14px;color:#D4C5B0;line-height:1.7;">You can now sell Apps on Purpose as your own product and keep 100% of your sales. Your branded storefront is ready.</p></div>`
    : isAgency
    ? `<div style="background:#1A1208;border-left:3px solid #C9A96E;padding:20px 24px;margin:24px 0;"><p style="margin:0 0 6px;font-size:12px;color:#C9A96E;letter-spacing:0.1em;text-transform:uppercase;">Agency Access Active</p><p style="margin:0;font-size:14px;color:#D4C5B0;line-height:1.7;">Your onboarding call will be scheduled within 24 hours. You have 3 team seats and 10 client storefronts.</p></div>`
    : '';

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#0E0A06;font-family:'Helvetica Neue',Arial,sans-serif;">
<div style="max-width:580px;margin:0 auto;padding:48px 20px;">
  <div style="text-align:center;margin-bottom:40px;">
    <p style="font-size:10px;letter-spacing:0.28em;text-transform:uppercase;color:#C9A96E;margin:0 0 12px;">ELVT Social</p>
    <h1 style="font-size:34px;font-weight:300;color:#FAF6F0;margin:0;">Apps <em style="color:#C9A96E;font-style:italic;">on Purpose</em>™</h1>
  </div>
  <div style="background:#150F08;border:1px solid rgba(201,169,110,0.15);padding:40px;">
    <p style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#C9A96E;margin:0 0 20px;">Welcome, ${firstName} ✦</p>
    <p style="font-size:18px;font-weight:300;color:#FAF6F0;line-height:1.6;margin:0 0 16px;">You're officially in.</p>
    <p style="font-size:14px;color:#D4C5B0;line-height:1.8;margin:0 0 28px;">Your <strong style="color:#FAF6F0;">${planName}</strong> membership is active. Here's your 3-step launch plan:</p>
    <div style="margin-bottom:28px;">
      <div style="display:flex;gap:0;margin-bottom:16px;">
        <div style="min-width:36px;height:36px;background:#C9A96E;color:#0E0A06;font-weight:700;font-size:14px;display:inline-flex;align-items:center;justify-content:center;margin-right:16px;flex-shrink:0;">1</div>
        <div><p style="margin:4px 0 4px;font-size:14px;color:#FAF6F0;font-weight:500;">Open MakeMyApp GPT</p><p style="margin:0;font-size:13px;color:#D4C5B0;">Answer 5 questions → get your complete app concept in 2 minutes.</p></div>
      </div>
      <div style="display:flex;gap:0;margin-bottom:16px;">
        <div style="min-width:36px;height:36px;background:#C9A96E;color:#0E0A06;font-weight:700;font-size:14px;display:inline-flex;align-items:center;justify-content:center;margin-right:16px;flex-shrink:0;">2</div>
        <div><p style="margin:4px 0 4px;font-size:14px;color:#FAF6F0;font-weight:500;">Build your 5-screen app in Canva</p><p style="margin:0;font-size:13px;color:#D4C5B0;">Use templates + GPT copy. Most members launch in under 60 minutes.</p></div>
      </div>
      <div style="display:flex;gap:0;">
        <div style="min-width:36px;height:36px;background:#C9A96E;color:#0E0A06;font-weight:700;font-size:14px;display:inline-flex;align-items:center;justify-content:center;margin-right:16px;flex-shrink:0;">3</div>
        <div><p style="margin:4px 0 4px;font-size:14px;color:#FAF6F0;font-weight:500;">Share your affiliate link & earn</p><p style="margin:0;font-size:13px;color:#D4C5B0;">50% recurring commission — $48.50/month per referral, no cap.</p></div>
      </div>
    </div>
    ${bonusBlock}
    <div style="text-align:center;margin:32px 0 24px;">
      <a href="https://contenthub.elvt.social" style="display:inline-block;background:#C9A96E;color:#0E0A06;padding:16px 40px;text-decoration:none;font-weight:700;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;">Access Your Dashboard →</a>
    </div>
    <p style="font-size:13px;color:#D4C5B0;line-height:1.8;margin:0;">Questions? <a href="mailto:support@elvt.social" style="color:#C9A96E;text-decoration:none;">support@elvt.social</a> — weekdays 9AM–6PM EST.</p>
  </div>
  <div style="text-align:center;margin-top:28px;">
    <p style="font-size:11px;color:rgba(250,246,240,0.25);margin:0;">ELVT Social — High Ticket Purpose &nbsp;·&nbsp; © 2026</p>
  </div>
</div>
</body></html>`;

  return resendSend(apiKey, {
    from: `${fromName} <${fromEmail}>`,
    to: [to],
    subject: `Welcome to Apps on Purpose™ — You're in, ${firstName} ✦`,
    html
  });
}

// ─── SALE NOTIFICATION ───
async function sendSaleNotification(email, name, plan, amount, currency, notifyEmail, fromName, fromEmail, apiKey) {
  return resendSend(apiKey, {
    from: `${fromName} <${fromEmail}>`,
    to: [notifyEmail],
    subject: `[AOP] ✦ New Sale — ${plan} $${amount}`,
    html: `<div style="font-family:sans-serif;padding:32px;background:#0E0A06;color:#FAF6F0;max-width:480px;">
      <h2 style="color:#C9A96E;margin:0 0 24px;font-weight:300;font-size:24px;">New Sale ✦</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:8px 0;color:rgba(250,246,240,0.45);">Name</td><td style="padding:8px 0;">${name}</td></tr>
        <tr><td style="padding:8px 0;color:rgba(250,246,240,0.45);">Email</td><td style="padding:8px 0;">${email}</td></tr>
        <tr><td style="padding:8px 0;color:rgba(250,246,240,0.45);">Plan</td><td style="padding:8px 0;">${plan}</td></tr>
        <tr><td style="padding:8px 0;color:rgba(250,246,240,0.45);">Amount</td><td style="padding:8px 0;color:#C9A96E;font-weight:700;">$${amount} ${currency}</td></tr>
        <tr><td style="padding:8px 0;color:rgba(250,246,240,0.45);">Time</td><td style="padding:8px 0;">${new Date().toLocaleString('en-US',{timeZone:'America/New_York'})} EST</td></tr>
      </table>
    </div>`
  });
}

// ─── RESEND ───
async function resendSend(apiKey, payload) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}

// ─── GHL ───
async function fireGHL(url, payload) {
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}
