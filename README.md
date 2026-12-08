# Still

Still is a local music player. Audio files, track details, and embedded artwork
stay in this browser on this device. Account identity and billing are optional
hosted services; the audio library is never uploaded.

## Run locally

1. Install Node.js 22.12 or newer.
2. From this folder, run `npm install` once.
3. Run `npm run dev` and open the local address printed in the terminal.

Use `npm run build` to create a production build in `dist/`.

Importing audio reads supported embedded tags and cover art in your browser.
Files without readable tags keep a title based on the filename and use Still's
generated artwork.

## GitHub Pages

The `main` branch deploys automatically to
<https://rishav-raj9.github.io/still-music-player/> after each push. The site is
public, even when its source repository is private. GitHub Free requires the
repository itself to be public for Pages; the app does not upload imported
audio, artwork, or playlists.

The build automatically uses the Pages project path, while local development
continues to use `/`. Supabase email-confirmation and password-reset redirects
must allow the deployed Pages URL as well as any local development URL.

## Account and billing scaffold

The Profile screen supports Supabase email/password authentication and profile
display-name updates. To enable it, create a Supabase project, copy `.env.example`
to `.env.local`, and set:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_SUPABASE_ANON_KEY
VITE_BILLING_ENABLED=false
VITE_STILL_PLUS_PRICE_LABEL=
```

The anon key is intended for browser use. Never put a Supabase service-role key
or Stripe secret key in a `VITE_` variable, source file, or chat. `.env.local` is
ignored by Git. Restart the Vite server after editing it.

Configure Supabase Authentication's site URL and redirect allowlist to include
the deployed Pages URL (`https://rishav-raj9.github.io/still-music-player/`)
and any local development address you use (for example
`http://localhost:5173/`). Deploy the billing migration and Edge Functions
when you're ready:

```powershell
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase functions deploy create-checkout-session
supabase functions deploy create-customer-portal
supabase functions deploy stripe-webhook
```

Create a recurring Still Plus price in Stripe, then set the Edge Function
secrets in the Supabase dashboard or an ignored `supabase/.env` file:
`APP_ORIGIN` (for example `https://rishav-raj9.github.io`) and `APP_BASE_URL`
(for example `https://rishav-raj9.github.io/still-music-player/`),
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`,
`STRIPE_WEBHOOK_SECRET`, and `BILLING_ENABLED=false`. Configure a Stripe webhook
to `https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe-webhook` for
`customer.subscription.created`, `customer.subscription.updated`, and
`customer.subscription.deleted`.

Checkout stays disabled by default. The plan name, price, and proposed benefits
are placeholders until you decide pricing and deliver the paid features. Only
enable checkout after configuring and testing Stripe, the webhook, your terms,
and the plan. Use Stripe test keys first. The browser only receives Supabase's
public anon key; Stripe secrets are used exclusively by Edge Functions.

For the CLI, create an ignored `supabase/.env` file with those server-side
values, then run
`supabase secrets set --project-ref YOUR_PROJECT_REF --env-file supabase/.env`.
Keep `BILLING_ENABLED=false` until the plan is ready. To enable test checkout later,
set `BILLING_ENABLED=true` in Supabase secrets and
`VITE_BILLING_ENABLED=true` in `.env.local`; use a Stripe test secret and test
price. `VITE_STILL_PLUS_PRICE_LABEL` optionally controls the price shown in the
account screen. The client flag alone cannot enable checkout—the Edge Function
also checks its server-side flag.
