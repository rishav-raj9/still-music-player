import {
  appBaseUrl,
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

    const customerRows = await serviceRequest(
      `billing_customers?user_id=eq.${encodeURIComponent(user.id)}&select=stripe_customer_id&limit=1`,
      "GET"
    ) as Array<{ stripe_customer_id: string }>;
    const customerId = customerRows[0]?.stripe_customer_id;
    if (!customerId) return jsonResponse(request, { error: "No billing account was found for this profile." }, 404);

    const returnUrl = appBaseUrl();
    if (!returnUrl) return jsonResponse(request, { error: "The app return address isn't configured." }, 503);
    const portal = await stripePost("billing_portal/sessions", new URLSearchParams({
      customer: customerId,
      return_url: `${returnUrl}?account=subscription`
    }));
    if (!portal.url) throw new Error("The billing provider didn't return a portal URL.");
    return jsonResponse(request, { url: portal.url });
  } catch (error) {
    console.error("Could not open billing management.", error);
    return jsonResponse(request, { error: "Billing management couldn't open. Check the billing setup and try again." }, 500);
  }
});
