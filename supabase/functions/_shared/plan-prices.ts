// The live Stripe prices of Plus / Gold / Platinum (account TAKATAK.CA, CAD),
// checked in Stripe on 2026-12-31. A price id is public, not a secret.
// ISEXY_STRIPE_PRICE_<TIER>_<DURATION>, when set, wins over this list.
// Amounts are those of the Premium page (scripts/isexy/test/plan-prices.test.ts).
// To change an amount: create a new Stripe price, then edit both files.
import { isexyEnv } from "./env.ts";

export const PLAN_TIERS = ["plus", "gold", "platinum"] as const;
export const PLAN_DURATIONS = ["week", "month", "six_months"] as const;
export type PlanTier = typeof PLAN_TIERS[number];
export type PlanDuration = typeof PLAN_DURATIONS[number];

export const PLANS: Record<PlanTier, Record<PlanDuration, { price: string; cents: number }>> = {
  plus: {
    week: { price: "price_1TTyfQDTp0s6enQIN5wiimqJ", cents: 999 },
    month: { price: "price_1TTyfRDTp0s6enQIdpX4NaeW", cents: 2649 },
    six_months: { price: "price_1TTyfTDTp0s6enQIa44WJCsQ", cents: 7999 },
  },
  gold: {
    week: { price: "price_1TTyfUDTp0s6enQIuntJuUWz", cents: 1499 },
    month: { price: "price_1TTyfVDTp0s6enQIdHH89EZX", cents: 3999 },
    six_months: { price: "price_1TTyfWDTp0s6enQId9fevArM", cents: 11999 },
  },
  platinum: {
    week: { price: "price_1TTyfXDTp0s6enQILal0yxgb", cents: 2399 },
    month: { price: "price_1TTyfYDTp0s6enQIkTqRRpoX", cents: 6399 },
    six_months: { price: "price_1TTyfZDTp0s6enQIcjYHwV7V", cents: 19199 },
  },
};

export function planPriceId(tier: PlanTier, duration: PlanDuration): string {
  return isexyEnv(`STRIPE_PRICE_${tier.toUpperCase()}_${duration.toUpperCase()}`) ?? PLANS[tier][duration].price;
}

/**
 * The plan a subscription is billed for now. A member who changes plan in
 * Stripe's billing page keeps the metadata of the first checkout, so the
 * price decides; null when it is not a plan price.
 */
export function billedTier(
  sub: { items?: { data?: { price?: { id?: string } | null }[] } } | null | undefined,
): PlanTier | null {
  const price = sub?.items?.data?.[0]?.price?.id;
  if (!price) return null;
  for (const tier of PLAN_TIERS) {
    if (PLAN_DURATIONS.some((duration) => planPriceId(tier, duration) === price)) return tier;
  }
  return null;
}
