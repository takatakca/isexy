import { PLAN_AMOUNTS, PLAN_DURATIONS, PLAN_TIERS, planPriceId } from "../../../supabase/functions/_shared/plan-prices.ts";
import { subscriptionTiers } from "../../../src/lib/subscriptionTiers.ts";

// deno-lint-ignore no-explicit-any
function fakeStripe(prices: any[] = [], hidden = 0) {
  const products = new Set<string>();
  let created = 0;
  return {
    prices: {
      // deno-lint-ignore no-explicit-any
      list: ({ lookup_keys }: any) => Promise.resolve({ data: hidden-- > 0 ? [] : prices.filter((p) => p.lookup_key === lookup_keys[0]) }),
      // deno-lint-ignore no-explicit-any
      create: (p: any) => {
        if (prices.some((x) => x.lookup_key === p.lookup_key)) return Promise.reject(new Error("lookup key in use"));
        created++;
        prices.push({ ...p, id: `price_${prices.length + 1}` });
        return Promise.resolve(prices[prices.length - 1]);
      },
    },
    products: {
      // deno-lint-ignore no-explicit-any
      create: (p: any) => {
        if (products.has(p.id)) return Promise.reject({ code: "resource_already_exists" });
        products.add(p.id);
        return Promise.resolve(p);
      },
    },
    products_: products,
    created: () => created,
  };
}

Deno.test("Stripe charges exactly what the Premium page shows", () => {
  for (const tier of PLAN_TIERS) {
    for (const duration of PLAN_DURATIONS) {
      const shown = subscriptionTiers[tier].plans.find((p) => p.duration === duration)!.totalPrice;
      if (Math.round(shown * 100) !== PLAN_AMOUNTS[tier][duration]) throw new Error(`${tier} ${duration}: page ${shown}`);
    }
  }
});

Deno.test("nine prices on three products are created once, then reused", async () => {
  const stripe = fakeStripe();
  const ids = new Set<string>();
  for (let i = 0; i < 2; i++) {
    for (const tier of PLAN_TIERS) for (const d of PLAN_DURATIONS) ids.add(await planPriceId(stripe, tier, d));
  }
  if (ids.size !== 9 || stripe.created() !== 9 || stripe.products_.size !== 3) throw new Error("prices duplicated");
});

Deno.test("two first buyers at once share one price", async () => {
  const existing = { id: "price_other", lookup_key: "isexy_gold_month_cad_3999", unit_amount: 3999, currency: "cad", recurring: { interval: "month", interval_count: 1 } };
  if (await planPriceId(fakeStripe([existing], 1), "gold", "month") !== "price_other") throw new Error("race not handled");
});

Deno.test("a price that does not match the catalog is never charged", async () => {
  const wrong = { id: "p", lookup_key: "isexy_plus_week_cad_999", unit_amount: 1, currency: "cad", recurring: { interval: "week", interval_count: 1 } };
  let refused = false;
  try { await planPriceId(fakeStripe([wrong]), "plus", "week"); } catch { refused = true; }
  if (!refused) throw new Error("wrong amount accepted");
});
