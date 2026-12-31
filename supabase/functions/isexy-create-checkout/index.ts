import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "../_shared/supabase.ts";
import { isexyEnv } from "../_shared/env.ts";
import { ensureStripeCustomerId } from "../_shared/stripe-customer.ts";
import { corsHeaders, gateRefusal, json, signedInMember } from "../_shared/payments.ts";
import { isexyAppUrl } from "../_shared/app-url.ts";
import { PLAN_DURATIONS, PLAN_TIERS, type PlanDuration, type PlanTier, planPriceId } from "../_shared/plan-prices.ts";

// Plus / Gold / Platinum checkout, in CAD at the prices of _shared/plan-prices.ts.
// The plan itself is applied by isexy-stripe-webhook once Stripe confirms the payment.

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const refused = gateRefusal();
    if (refused) return refused;

    const member = await signedInMember(req);
    if (!member) return json({ error: "Not authenticated" }, 401);

    const body = await req.json().catch(() => ({}));
    const tier = body?.tier as PlanTier;
    const duration = (body?.duration === "6months" ? "six_months" : body?.duration) as PlanDuration;
    if (!PLAN_TIERS.includes(tier)) return json({ error: "Invalid tier" }, 400);
    if (!PLAN_DURATIONS.includes(duration)) return json({ error: "Invalid duration" }, 400);

    const db = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );
    const { data: profile } = await db
      .from("profiles")
      .select("id, first_purchase_promo_used")
      .eq("user_id", member.id)
      .maybeSingle();
    if (!profile?.id) return json({ error: "Finish your profile first." }, 400);

    // A second checkout would start a second subscription and bill both: a
    // paying member changes plan from My Subscription.
    const { data: current, error: currentError } = await db
      .from("subscriptions")
      .select("id")
      .eq("profile_id", profile.id)
      .not("stripe_subscription_id", "is", null)
      .in("status", ["active", "trialing", "past_due"])
      .limit(1);
    if (currentError) throw new Error("Your current plan could not be checked. Please try again.");
    if (current?.length) {
      return json({ error: "You already have a plan. Change it from My Subscription.", code: "already_subscribed" }, 409);
    }

    // First-week offer: weekly plans, members who never subscribed, and only
    // when the owner created the Stripe coupon (ISEXY_STRIPE_COUPON_FIRST_WEEK).
    const coupon = isexyEnv("STRIPE_COUPON_FIRST_WEEK");
    let discounts: { coupon: string }[] | undefined;
    if (body?.promo === true && duration === "week" && coupon && profile.first_purchase_promo_used !== true) {
      const { count } = await db.from("subscriptions").select("id", { count: "exact", head: true }).eq("profile_id", profile.id);
      if (!count) discounts = [{ coupon }];
    }

    const stripe = new Stripe(isexyEnv("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2025-08-27.basil" });
    const customerId = await ensureStripeCustomerId(stripe, member);

    const priceId = isexyEnv(`STRIPE_PRICE_${tier.toUpperCase()}_${duration.toUpperCase()}`) ??
      await planPriceId(stripe, tier, duration);

    const metadata: Record<string, string> = {
      app: "isexy",
      purchase_type: "subscription",
      user_id: member.id,
      profile_id: profile.id,
      tier,
      duration,
    };

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      metadata,
      subscription_data: { metadata },
      ...(discounts ? { discounts } : {}),
      success_url: isexyAppUrl("/my-subscription?checkout=success"),
      cancel_url: isexyAppUrl("/premium?checkout=cancelled"),
    });

    return json({ url: session.url });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("[CREATE-CHECKOUT]", errorMessage);
    return json({ error: errorMessage }, 500);
  }
});
