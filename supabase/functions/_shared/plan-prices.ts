// Plus / Gold / Platinum prices in CAD cents, the same as the Premium page
// (src/lib/subscriptionTiers.ts; checked by scripts/isexy/test/plan-prices.test.ts).
// The Stripe product and price are created on the first sale and found again
// by their fixed product id and lookup key, so nobody copies price ids by hand.
// ISEXY_STRIPE_PRICE_<TIER>_<DURATION>, when set, still wins.

export const PLAN_TIERS = ["plus", "gold", "platinum"] as const;
export const PLAN_DURATIONS = ["week", "month", "six_months"] as const;
export type PlanTier = typeof PLAN_TIERS[number];
export type PlanDuration = typeof PLAN_DURATIONS[number];

export const PLAN_AMOUNTS: Record<PlanTier, Record<PlanDuration, number>> = {
  plus: { week: 999, month: 2649, six_months: 7999 },
  gold: { week: 1499, month: 3999, six_months: 11999 },
  platinum: { week: 2399, month: 6399, six_months: 19199 },
};

const NAMES: Record<PlanTier, string> = { plus: "ISEXY Plus", gold: "ISEXY Gold", platinum: "ISEXY Platinum" };
const RECURRING: Record<PlanDuration, { interval: "week" | "month"; interval_count: number }> = {
  week: { interval: "week", interval_count: 1 },
  month: { interval: "month", interval_count: 1 },
  six_months: { interval: "month", interval_count: 6 },
};

// deno-lint-ignore no-explicit-any
type StripeLike = any;

/** The Stripe price id of a plan, created if this Stripe account has none yet. */
export async function planPriceId(stripe: StripeLike, tier: PlanTier, duration: PlanDuration): Promise<string> {
  const amount = PLAN_AMOUNTS[tier][duration];
  const recurring = RECURRING[duration];
  // The amount is part of the key: a new price in the catalog never reuses an old one.
  const lookupKey = `isexy_${tier}_${duration}_cad_${amount}`;
  const find = async (): Promise<string | null> => {
    const { data } = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price = data[0];
    if (!price) return null;
    if (price.unit_amount !== amount || price.currency !== "cad" ||
        price.recurring?.interval !== recurring.interval || price.recurring?.interval_count !== recurring.interval_count) {
      throw new Error(`Stripe price ${lookupKey} does not match the ISEXY catalog`);
    }
    return price.id;
  };

  const existing = await find();
  if (existing) return existing;

  const product = `isexy_${tier}`;
  try {
    await stripe.products.create({ id: product, name: NAMES[tier], metadata: { app: "isexy", tier } });
  } catch (error) {
    if ((error as { code?: string })?.code !== "resource_already_exists") throw error;
  }
  try {
    const created = await stripe.prices.create({
      product,
      currency: "cad",
      unit_amount: amount,
      recurring,
      lookup_key: lookupKey,
      metadata: { app: "isexy", tier, duration },
    });
    return created.id;
  } catch (error) {
    // Two first buyers at once: the lookup key is unique, use the other one's price.
    const other = await find();
    if (other) return other;
    throw error;
  }
}
