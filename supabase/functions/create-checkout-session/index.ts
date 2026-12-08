import {
  appBaseUrl,
  billingIsConfigured,
  jsonResponse,
  originIsAllowed,
  preflightResponse,
  requireAccountUser,
  serviceRequest,
  stripePost
} from "../_shared/billing.ts";

Deno.serve(async request => {
  if (request.method === "OPTIONS") return preflightResponse(request);
  if (!originIsAllowed(request)) return new Response("Forbidden", { status: 403 });
  if (request.method !== "POST") return jsonResponse(request, { error: "Method not allowed." }, 405);

  try {
    const user = await requireAccountUser(request);
    if (!user) return jsonResponse(request, { error: "Sign in to continue." }, 401);
    if (!billingIsConfigured()) {
      return jsonResponse(request, { error: "Stripe billing isn't configured yet." }, 503);
    }

    const existingSubscriptions = await serviceRequest(
      `subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status&limit=1`,
      "GET"
    ) as Array<{ status: string }>;
    if (existingSubscriptions.some(item => ["active", "trialing", "past_due", "unpaid", "incomplete"].includes(item.status))) {
      return jsonResponse(request, { error: "You already have an active subscription. Open billing management instead." }, 409);
    }

    const customerRows = await serviceRequest(
      `billing_customers?user_id=eq.${encodeURIComponent(user.id)}&select=stripe_customer_id&limit=1`,
      "GET"
    ) as Array<{ stripe_customer_id: string }>;
    let customerId = customerRows[0]?.stripe_customer_id;

    if (!customerId) {
      const customerParams = new URLSearchParams({
        "metadata[still_user_id]": user.id
      });
      const customer = await stripePost("customers", customerParams, `still-customer-${user.id}`);
      if (!customer.id) throw new Error("The billing provider didn't return a customer ID.");
      customerId = customer.id;
      await serviceRequest(
        "billing_customers?on_conflict=user_id",
        "POST",
        { user_id: user.id, stripe_customer_id: customerId },
        "resolution=merge-duplicates,return=minimal"
      );
    }

    const priceId = Deno.env.get("STRIPE_PRICE_ID")!;
    const returnUrl = appBaseUrl()!;
    const checkoutParams = new URLSearchParams({
      mode: "subscription",
      customer: customerId,
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      success_url: `${returnUrl}?billing=success`,
      cancel_url: `${returnUrl}?billing=cancel`,
      "subscription_data[metadata][still_user_id]": user.id
    });
    const session = await stripePost("checkout/sessions", checkoutParams);
    if (!session.url) throw new Error("The billing provider didn't return a checkout URL.");
    return jsonResponse(request, { url: session.url });
  } catch (error) {
    console.error("Could not start a subscription checkout.", error);
    return jsonResponse(request, { error: "Checkout couldn't start. Check the billing setup and try again." }, 500);
  }
});
