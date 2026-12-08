import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";
const billingEnabled = import.meta.env.VITE_BILLING_ENABLED === "true";
const displayedPrice = import.meta.env.VITE_STILL_PLUS_PRICE_LABEL?.trim() || "";
const appBaseUrl = new URL(import.meta.env.BASE_URL, window.location.origin).href;
const accountDialog = document.getElementById("account-dialog");
const accountTrigger = document.getElementById("account-trigger");
const accountMenu = document.getElementById("account-menu");
const accountMessage = document.getElementById("account-message");
const accountSetupNote = document.getElementById("account-setup-note");
const accountAuthCard = document.getElementById("account-auth-card");
const accountProfileForm = document.getElementById("account-profile-form");
const subscriptionStatus = document.getElementById("subscription-status");
const subscribeButton = document.getElementById("subscribe-button");
const billingPortalButton = document.getElementById("billing-portal-button");
const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let supabase = null;
let currentUser = null;
let subscription = null;
let subscriptionLoading = false;
let subscriptionLoadError = false;
let authMode = "sign-in";
let activeView = "profile";
let showToast = () => {};

if (supabaseConfigured) {
  try {
    const parsedUrl = new URL(supabaseUrl);
    if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost" && parsedUrl.hostname !== "127.0.0.1") {
      throw new Error("The Supabase URL must use HTTPS.");
    }
    supabase = createClient(supabaseUrl, supabaseAnonKey);
  } catch (error) {
    console.error("Supabase account setup is invalid.", error);
  }
}

function setMessage(message = "", kind = "info") {
  accountMessage.textContent = message;
  accountMessage.classList.toggle("error", kind === "error");
  accountMessage.hidden = !message;
}

function accountName(user) {
  const displayName = user?.user_metadata?.display_name;
  return (typeof displayName === "string" && displayName.trim()) || user?.email || "Guest";
}

function avatarInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "G";
}

function renderAccountMenu() {
  const name = accountName(currentUser);
  const initials = avatarInitials(name);
  document.getElementById("account-avatar").textContent = initials;
  document.getElementById("account-menu-avatar").textContent = initials;
  document.getElementById("account-menu-name").textContent = name;
  document.getElementById("account-menu-email").textContent = currentUser?.email || "Local listening";
  document.getElementById("account-menu-auth").textContent = currentUser ? "Sign out" : supabase ? "Sign in" : "Set up account";

  accountSetupNote.hidden = Boolean(supabase);
  accountAuthCard.hidden = !supabase || Boolean(currentUser);
  accountProfileForm.hidden = !currentUser;
  if (currentUser) {
    document.getElementById("profile-display-name").value = currentUser.user_metadata?.display_name || "";
    document.getElementById("profile-email").value = currentUser.email || "";
  }
  renderSubscription();
}

function setView(view) {
  activeView = view === "subscription" ? "subscription" : "profile";
  document.getElementById("profile-view").hidden = activeView !== "profile";
  document.getElementById("subscription-view").hidden = activeView !== "subscription";
  document.querySelectorAll(".account-tab").forEach(tab => {
    const selected = tab.dataset.accountView === activeView;
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-selected", String(selected));
  });
  document.getElementById("account-dialog-title").textContent =
    activeView === "subscription" ? "Your subscription" : "Profile";
  setMessage();
  renderSubscription();
}

function openAccount(view = "profile") {
  accountMenu.hidden = true;
  accountTrigger.setAttribute("aria-expanded", "false");
  setView(view);
  if (!accountDialog.open) accountDialog.showModal();
}

function renderSubscription() {
  const price = document.getElementById("subscription-price");
  const badge = document.querySelector(".subscription-badge");
  const active = subscription && ["active", "trialing", "past_due"].includes(subscription.status);
  price.textContent = displayedPrice || (billingEnabled ? "Price shown at secure checkout" : "Price to be configured");
  badge.textContent = active ? "Current plan" : "Proposed plan";
  subscriptionStatus.classList.toggle("error", subscriptionLoadError);

  if (!supabase) {
    subscriptionStatus.textContent = "Connect a Supabase project before enabling accounts or billing.";
    subscribeButton.textContent = "Subscriptions coming soon";
    subscribeButton.disabled = true;
  } else if (!currentUser) {
    subscriptionStatus.textContent = "Sign in to view your account plan. Billing is disabled until setup is complete.";
    subscribeButton.textContent = "Sign in to continue";
    subscribeButton.disabled = false;
  } else if (subscriptionLoading) {
    subscriptionStatus.textContent = "Checking your subscription…";
    subscribeButton.textContent = "Checking plan";
    subscribeButton.disabled = true;
  } else if (subscriptionLoadError) {
    subscriptionStatus.textContent = "Subscription details couldn't be loaded. Check the Supabase billing migration.";
    subscribeButton.textContent = "Billing unavailable";
    subscribeButton.disabled = true;
  } else if (active) {
    const periodEnd = subscription.current_period_end ? Date.parse(subscription.current_period_end) : NaN;
    const endDate = Number.isFinite(periodEnd)
      ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(periodEnd))
      : null;
    const periodLabel = subscription.cancel_at_period_end ? "Access through" : "Renews";
    subscriptionStatus.textContent = `Still Plus · ${subscription.status}${endDate ? ` · ${periodLabel} ${endDate}` : ""}`;
    subscribeButton.textContent = "Subscription active";
    subscribeButton.disabled = true;
  } else if (!billingEnabled) {
    subscriptionStatus.textContent = "Live billing is not configured. No payment will be taken.";
    subscribeButton.textContent = "Subscriptions coming soon";
    subscribeButton.disabled = true;
  } else {
    subscriptionStatus.textContent = "You're on Still Free. Your music library remains local and private.";
    subscribeButton.textContent = "Subscribe securely";
    subscribeButton.disabled = false;
  }

  subscribeButton.hidden = Boolean(active);
  billingPortalButton.hidden = !currentUser || !subscription;
}

async function loadSubscription() {
  if (!supabase || !currentUser) {
    subscription = null;
    subscriptionLoading = false;
    subscriptionLoadError = false;
    renderSubscription();
    return;
  }
  const requestedUserId = currentUser.id;
  subscriptionLoading = true;
  subscriptionLoadError = false;
  renderSubscription();
  try {
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status,current_period_end,cancel_at_period_end")
      .eq("user_id", requestedUserId)
      .maybeSingle();
    if (error) throw error;
    if (currentUser?.id !== requestedUserId) return;
    subscription = data;
  } catch (error) {
    if (currentUser?.id !== requestedUserId) return;
    console.error("Could not load subscription details.", error);
    subscription = null;
    subscriptionLoadError = true;
  } finally {
    if (currentUser?.id === requestedUserId) {
      subscriptionLoading = false;
      renderSubscription();
    }
  }
}

function setAuthMode(mode) {
  authMode = mode === "sign-up" ? "sign-up" : "sign-in";
  const signingUp = authMode === "sign-up";
  document.getElementById("auth-heading").textContent = signingUp ? "Create your account" : "Welcome back";
  document.getElementById("auth-description").textContent = signingUp
    ? "Use your email to create a private Still account."
    : "Sign in to manage your profile and plan.";
  document.getElementById("account-auth-submit").textContent = signingUp ? "Create account" : "Sign in";
  document.getElementById("account-auth-toggle").textContent = signingUp ? "I already have an account" : "Create an account";
  document.getElementById("account-reset-password").hidden = signingUp;
  document.getElementById("account-password").autocomplete = signingUp ? "new-password" : "current-password";
  setMessage();
}

function stripeUrl(value, host) {
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" || parsed.hostname !== host) {
    throw new Error("The billing provider returned an unexpected address.");
  }
  return parsed.href;
}

async function startCheckout() {
  if (!supabase || !currentUser) {
    openAccount("profile");
    return;
  }
  if (!billingEnabled) return;
  subscribeButton.disabled = true;
  subscribeButton.textContent = "Opening secure checkout…";
  try {
    const { data, error } = await supabase.functions.invoke("create-checkout-session", { body: {} });
    if (error) throw error;
    window.location.assign(stripeUrl(data?.url, "checkout.stripe.com"));
  } catch (error) {
    console.error("Could not open subscription checkout.", error);
    showToast(error.message || "Checkout couldn't start. Try again later.");
    renderSubscription();
  }
}

async function openBillingPortal() {
  if (!supabase || !currentUser) return;
  billingPortalButton.disabled = true;
  try {
    const { data, error } = await supabase.functions.invoke("create-customer-portal", { body: {} });
    if (error) throw error;
    window.location.assign(stripeUrl(data?.url, "billing.stripe.com"));
  } catch (error) {
    console.error("Could not open billing management.", error);
    showToast(error.message || "Billing management couldn't open. Try again later.");
    billingPortalButton.disabled = false;
  }
}

export function initializeAccount(toast) {
  showToast = toast;
  renderAccountMenu();
  setAuthMode("sign-in");

  accountTrigger.addEventListener("click", () => {
    accountMenu.hidden = !accountMenu.hidden;
    accountTrigger.setAttribute("aria-expanded", String(!accountMenu.hidden));
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".account-wrap")) {
      accountMenu.hidden = true;
      accountTrigger.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      accountMenu.hidden = true;
      accountTrigger.setAttribute("aria-expanded", "false");
    }
  });
  document.querySelectorAll("[data-account-view]").forEach(button => {
    button.addEventListener("click", () => openAccount(button.dataset.accountView));
  });
  document.getElementById("account-menu-auth").addEventListener("click", async () => {
    if (!currentUser) {
      openAccount("profile");
      return;
    }
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      accountDialog.close();
    } catch (error) {
      console.error("Could not sign out.", error);
      showToast("Couldn't sign out. Try again.");
    }
  });
  document.getElementById("close-account-dialog").addEventListener("click", () => accountDialog.close());
  accountDialog.addEventListener("click", event => {
    if (event.target === event.currentTarget) accountDialog.close();
  });
  document.getElementById("account-auth-toggle").addEventListener("click", () => {
    setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in");
  });
  document.getElementById("account-auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase) return;
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    const submit = document.getElementById("account-auth-submit");
    submit.disabled = true;
    setMessage();
    try {
      if (authMode === "sign-up") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: appBaseUrl }
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("Check your email to confirm your new account.");
        } else {
          setMessage("Your account is ready.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setMessage("You're signed in.");
      }
    } catch (error) {
      console.error("Account authentication failed.", error);
      setMessage(error.message || "Sign-in couldn't complete. Check your details and try again.", "error");
    } finally {
      submit.disabled = false;
    }
  });
  document.getElementById("account-reset-password").addEventListener("click", async () => {
    if (!supabase) return;
    const email = document.getElementById("account-email").value.trim();
    if (!email) {
      setMessage("Enter your email address first.", "error");
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: appBaseUrl
      });
      if (error) throw error;
      setMessage("If an account exists for that email, you'll receive a reset link.");
    } catch (error) {
      console.error("Password reset request failed.", error);
      setMessage(error.message || "Password reset couldn't be requested. Try again.", "error");
    }
  });
  accountProfileForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!supabase || !currentUser) return;
    const displayName = document.getElementById("profile-display-name").value.trim();
    const submit = accountProfileForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { display_name: displayName }
      });
      if (error) throw error;
      currentUser = data.user;
      renderAccountMenu();
      setMessage("Profile saved.");
    } catch (error) {
      console.error("Could not update the profile.", error);
      setMessage(error.message || "Profile couldn't be saved. Try again.", "error");
    } finally {
      submit.disabled = false;
    }
  });
  document.getElementById("account-sign-out").addEventListener("click", async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      accountDialog.close();
    } catch (error) {
      console.error("Could not sign out.", error);
      setMessage("Couldn't sign out. Try again.", "error");
    }
  });
  subscribeButton.addEventListener("click", () => {
    if (!currentUser) openAccount("profile");
    else void startCheckout();
  });
  billingPortalButton.addEventListener("click", () => void openBillingPortal());

  if (!supabase) {
    if (supabaseConfigured) {
      accountSetupNote.querySelector("strong").textContent = "The Supabase settings aren't valid.";
      accountSetupNote.querySelector("p").textContent = "Check the project URL and public anon key in .env.local, then restart Still.";
    }
  } else {
    supabase.auth.onAuthStateChange((_event, session) => {
      currentUser = session?.user || null;
      subscription = null;
      subscriptionLoading = false;
      subscriptionLoadError = false;
      renderAccountMenu();
      window.setTimeout(() => void loadSubscription(), 0);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      currentUser = data.session?.user || null;
      subscription = null;
      subscriptionLoadError = false;
      renderAccountMenu();
      void loadSubscription();
    }).catch(error => {
      console.error("Could not restore the account session.", error);
      setMessage("Couldn't restore your account session. Reload the page or sign in again.", "error");
    });
  }

  const query = new URLSearchParams(window.location.search);
  const billingResult = query.get("billing");
  if (billingResult === "success" || billingResult === "cancel") {
    openAccount("subscription");
    setMessage(billingResult === "success"
      ? "Checkout returned successfully. Your plan status will update after billing confirmation."
      : "Checkout was cancelled. No payment was made.");
    query.delete("billing");
    const search = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
  } else if (query.get("account") === "subscription") {
    openAccount("subscription");
    query.delete("account");
    const search = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
  }
}
