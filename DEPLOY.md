# Apps on Purpose™ — DEPLOY TO CLOUDFLARE + GITHUB
## Target: $1,000/day | ELVT Social

---

## STEP 1 — Push to GitHub (5 min)

1. Create a new repo at github.com/new
   - Name: `apps-on-purpose` (or any name)
   - Private or Public — your choice
   - Do NOT initialize with README

2. Open Terminal and run:
```bash
cd path/to/aop-cloudflare
git init
git add .
git commit -m "Apps on Purpose — initial deploy"
git branch -M main
git remote add origin https://github.com/kendryah-htp/apps-on-purpose.git
git push -u origin main
```

---

## STEP 2 — Connect to Cloudflare Pages (5 min)

1. Go to **dash.cloudflare.com** → Workers & Pages → Create → Pages
2. Click **"Connect to Git"** → Select your GitHub repo
3. Settings:
   - **Build command:** (leave blank)
   - **Build output directory:** `.` (just a dot)
4. Click **Save and Deploy**

Cloudflare gives you: `apps-on-purpose.pages.dev`

Custom domain (optional):
- Pages → Custom domains → Add domain → `aop.elvt.social`
- Add CNAME in your DNS: `aop` → `apps-on-purpose.pages.dev`

---

## STEP 3 — Add Environment Variables in Cloudflare (3 min)

Pages → Your project → Settings → Environment Variables → Add variable

| Variable | Value |
|---|---|
| `RESEND_API_KEY` | `re_AjeZMouE_42a2JX1iAjSjjSuqSWVtbxL6` |
| `FROM_EMAIL` | `re@elvt.social` |
| `FROM_NAME` | `ELVT Social — Apps on Purpose` |
| `NOTIFY_EMAIL` | `kendryah@highticketpurpose.com` |
| `STRIPE_SECRET_KEY` | your Stripe live secret key (sk_live_...) |
| `STRIPE_WEBHOOK_SECRET` | get this in Step 4 |
| `GHL_WEBHOOK_URL` | your GHL webhook (optional, add later) |

After adding → **Redeploy** (Deployments tab → Retry deploy)

---

## STEP 4 — Connect Stripe Webhook (5 min)

1. **dashboard.stripe.com** → Developers → Webhooks → Add endpoint
2. **Endpoint URL:**
   ```
   https://apps-on-purpose.pages.dev/webhook/stripe
   ```
3. **Events to select:**
   - `checkout.session.completed`
   - `customer.subscription.deleted`
4. Save → Copy the **Signing secret** (`whsec_...`)
5. Paste it as `STRIPE_WEBHOOK_SECRET` in Cloudflare env vars → Redeploy

---

## STEP 5 — Update Stripe Success URLs (3 min)

For each payment link in **Payments → Payment Links**:
- After payment → Confirmation page → Custom URL:

```
Starter:         https://apps-on-purpose.pages.dev?success=1&plan=Starter
Creator License: https://apps-on-purpose.pages.dev?success=1&plan=Creator+License
Agency:          https://apps-on-purpose.pages.dev?success=1&plan=Agency
```

The webhook fires the email automatically — the success URL just shows the banner.

---

## WHAT FIRES ON EVERY SALE (zero manual work)

```
Customer pays on Stripe
    ↓
Stripe webhook → /webhook/stripe (Cloudflare Function)
    ↓
Simultaneously, in under 2 seconds:
  ✅ Branded welcome email → customer's inbox
  ✅ Sale alert → kendryah@highticketpurpose.com
  ✅ GHL webhook → contact tagged in your CRM
```

---

## ADMIN CREDENTIALS (confirm)

| Method | Details |
|---|---|
| **Hidden trigger** | Tiny 🔑 icon, bottom-right corner of landing page (nearly invisible, opacity 12%) |
| **Password 1** | `1991` |
| **Password 2** | `ELVT2026` |
| **Password 3** | `kendryah` |
| **Unlocks** | API Keys panel + Platform Settings in dashboard |
| **API key notification** | When any key is saved, `kendryah@highticketpurpose.com` is notified automatically |

---

## TO HIT $1K/DAY

| Path | What it takes |
|---|---|
| **Starter only ($97/mo)** | 11 new members/day |
| **Creator License mix** | 6-7 sales/day (avg $150 per transaction with activations) |
| **Agency tier** | 2-3 agency sales/day ($697 avg with activation) |

**Fastest lever:** Get your affiliate army active. Every member with a Creator License is a sales rep earning 50%. 20 active affiliates driving 1 sale each = $970/day before your own direct sales.

---

## YOUR LIVE STRIPE LINKS (already wired in HTML)

| Plan | Stripe Link |
|---|---|
| Starter $97/mo | https://buy.stripe.com/7sYcMXduobOTh13g1E7ok0L |
| Creator License $97/mo + $197 | https://buy.stripe.com/fZucMX9e82ej3adcPs7ok0M |
| Agency $197/mo + $497 | https://buy.stripe.com/6oUfZ9bmgbOT1258zc7ok0N |

---

## SUPPORT
support@elvt.social | Weekdays 9AM–6PM EST
