import { serviceRequest } from "../_shared/billing.ts";

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

async function verifyStripeSignature(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map(value => value.trim().split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${payload}`)
  ));
  const expected = Array.from(signature, byte => byte.toString(16).padStart(2, "0")).join("");
  return signatures.reduce((matched, candidate) => constantTimeEqual(candidate, expected) || matched, false);
}

Deno.serve(async request => {
  if (request.method !== "POST") return new Response("Method not allowed.", { status: 405 });
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const signature = request.headers.get("stripe-signature");
  if (!webhookSecret || !signature) return new Response("Webhook isn't configured.", { status: 503 });

  const payload = await request.text();
  if (!await verifyStripeSignature(payload, signature, webhookSecret)) {
    return new Response("Invalid webhook signature.", { status: 400 });
  }

  try {
    const event = JSON.parse(payload) as {
      type?: string;
      data?: { object?: Record<string, unknown> };
    };
    if (!event.type?.startsWith("customer.subscription.")) return new Response("Event ignored.", { status: 200 });

    const subscription = event.data?.object;
    const customerId = subscription?.customer;
    const subscriptionId = subscription?.id;
    const items = subscription?.items as { data?: Array<{ price?: { id?: string } }> } | undefined;
    const priceId = items?.data?.[0]?.price?.id;
    if (typeof customerId !== "string" || typeof subscriptionId !== "string" || typeof priceId !== "string") {
      return new Response("Subscription event is incomplete.", { status: 400 });
    }

    const customerRows = await serviceRequest(
      `billing_customers?stripe_customer_id=eq.${encodeURIComponent(customerId)}&select=user_id&limit=1`,
      "GET"
    ) as Array<{ user_id: string }>;
    const userId = customerRows[0]?.user_id;
    if (!userId) {
      console.error("Stripe subscription event has no Still account mapping.", customerId);
      return new Response("Account mapping not found.", { status: 200 });
    }

    const currentPeriodEnd = subscription?.current_period_end;
    await serviceRequest(
      "subscriptions?on_conflict=user_id",
      "POST",
      {
        user_id: userId,
        stripe_subscription_id: subscriptionId,
        stripe_price_id: priceId,
        status: typeof subscription?.status === "string" ? subscription.status : "unknown",
        current_period_end: typeof currentPeriodEnd === "number"
          ? new Date(currentPeriodEnd * 1000).toISOString()
          : null,
        cancel_at_period_end: subscription?.cancel_at_period_end === true,
        updated_at: new Date().toISOString()
      },
      "resolution=merge-duplicates,return=minimal"
    );
    return new Response("Subscription updated.", { status: 200 });
  } catch (error) {
    console.error("Could not process Stripe webhook.", error);
    return new Response("Webhook processing failed.", { status: 500 });
  }
});
