import { deliverClaimedNotification } from "../../../supabase/functions/_shared/verification-delivery.ts";

function check(value: boolean, message = "assertion failed") {
  if (!value) throw new Error(message);
}

Deno.test("concurrent duplicate claims send once", async () => {
  let claimed = false;
  let sends = 0;
  const claim = async () => {
    if (claimed) return { code: "23505" };
    claimed = true;
    return null;
  };
  const send = async () => { sends++; };
  const results = await Promise.all([
    deliverClaimedNotification(claim, send),
    deliverClaimedNotification(claim, send),
  ]);
  check(sends === 1);
  check(results.includes("accepted") && results.includes("already_claimed"));
});

Deno.test("claim denial never sends", async () => {
  let sends = 0;
  let failed = false;
  try {
    await deliverClaimedNotification(async () => ({ code: "42501" }), async () => { sends++; });
  } catch {
    failed = true;
  }
  check(failed && sends === 0);
});

Deno.test("claim transport failure never sends", async () => {
  let sends = 0;
  let failed = false;
  try {
    await deliverClaimedNotification(async () => { throw new Error("database unavailable"); }, async () => { sends++; });
  } catch {
    failed = true;
  }
  check(failed && sends === 0);
});

Deno.test("ambiguous SMTP failure does not automatically resend", async () => {
  let claimed = false;
  let sends = 0;
  let failed = false;
  const claim = async () => {
    if (claimed) return { code: "23505" };
    claimed = true;
    return null;
  };
  const send = async () => {
    sends++;
    throw new Error("timeout");
  };
  try {
    await deliverClaimedNotification(claim, send);
  } catch {
    failed = true;
  }
  const retry = await deliverClaimedNotification(claim, send);
  check(failed && retry === "already_claimed" && sends === 1);
});
