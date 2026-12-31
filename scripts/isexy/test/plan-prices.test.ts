import { billedTier, PLAN_DURATIONS, PLAN_TIERS, PLANS } from "../../../supabase/functions/_shared/plan-prices.ts";
import { subscriptionTiers } from "../../../src/lib/subscriptionTiers.ts";

Deno.test("the plan prices match the Premium page and are all different", () => {
  const ids = new Set<string>();
  for (const tier of PLAN_TIERS) {
    for (const duration of PLAN_DURATIONS) {
      const shown = subscriptionTiers[tier].plans.find((p) => p.duration === duration)!.totalPrice;
      if (Math.round(shown * 100) !== PLANS[tier][duration].cents) throw new Error(`${tier} ${duration}: page ${shown}`);
      ids.add(PLANS[tier][duration].price);
    }
  }
  if (ids.size !== 9) throw new Error("a price id is used twice");
});

Deno.test("after a plan change in Stripe the billed price decides the plan", () => {
  const sub = (id: string) => ({ items: { data: [{ price: { id } }] } });
  if (billedTier(sub(PLANS.gold.month.price)) !== "gold") throw new Error("gold not recognized");
  if (billedTier(sub("price_other")) !== null || billedTier(null) !== null) throw new Error("unknown price accepted");
});
