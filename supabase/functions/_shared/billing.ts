type AccountUser = {
  id: string;
  email?: string;
};

type StripeResponse = {
  id?: string;
  url?: string;
  error?: { message?: string };
};

function configuredOrigin(): string | null {
  const origin = Deno.env.get("APP_ORIGIN");
  if (!origin) return null;
  try {
    const parsed = new URL(origin);
    if (parsed.origin !== origin || (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1")) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function originIsAllowed(request: Request): boolean {
  const allowedOrigin = configuredOrigin();
  return Boolean(allowedOrigin && request.headers.get("origin") === allowedOrigin);
}

export function jsonResponse(request: Request, body: unknown, status = 200): Response {
  if (!originIsAllowed(request)) return new Response("Forbidden", { status: 403 });
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": request.headers.get("origin")!,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Content-Type": "application/json",
      "Vary": "Origin"
    }
  });
}

export function preflightResponse(request: Request): Response {
  if (!originIsAllowed(request)) return new Response("Forbidden", { status: 403 });
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": request.headers.get("origin")!,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    }
  });
}

export async function requireAccountUser(request: Request): Promise<AccountUser | null> {
  const authorization = request.headers.get("authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!authorization?.startsWith("Bearer ") || !supabaseUrl || !anonKey) return null;

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, authorization }
  });
  if (!response.ok) return null;
  const user = await response.json() as AccountUser;
  return typeof user.id === "string" ? user : null;
}

export async function serviceRequest(
  path: string,
  method: "GET" | "POST",
  body?: unknown,
  prefer?: string
): Promise<unknown> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) throw new Error("Supabase service configuration is incomplete.");

  const headers: Record<string, string> = {
    apikey: serviceKey,
    authorization: `Bearer ${serviceKey}`
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;

  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const responseText = await response.text();
  if (!response.ok) {
    console.error("Supabase billing data request failed.", response.status, responseText);
    throw new Error("Billing data could not be updated.");
  }
  return responseText ? JSON.parse(responseText) as unknown : null;
}

export async function stripePost(path: string, params: URLSearchParams, idempotencyKey?: string): Promise<StripeResponse> {
  const secretKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!secretKey) throw new Error("Stripe billing is not configured.");

  const headers: Record<string, string> = {
    authorization: `Bearer ${secretKey}`,
    "content-type": "application/x-www-form-urlencoded"
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers,
    body: params
  });
  const result = await response.json() as StripeResponse;
  if (!response.ok) {
    console.error("Stripe billing request failed.", response.status, result.error?.message);
    throw new Error("The billing provider couldn't complete that request.");
  }
  return result;
}

export function appBaseUrl(): string | null {
  const origin = configuredOrigin();
  const baseUrl = Deno.env.get("APP_BASE_URL");
  if (!origin || !baseUrl) return null;
  try {
    const parsed = new URL(baseUrl);
    if (
      parsed.origin !== origin ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      !parsed.pathname.endsWith("/")
    ) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function billingIsConfigured(): boolean {
  return Boolean(
    Deno.env.get("BILLING_ENABLED") === "true" &&
    Deno.env.get("STRIPE_SECRET_KEY") &&
    Deno.env.get("STRIPE_PRICE_ID") &&
    Deno.env.get("STRIPE_WEBHOOK_SECRET") &&
    appBaseUrl()
  );
}
