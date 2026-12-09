import { deliverClaimedNotification } from "../../../supabase/functions/_shared/verification-delivery.ts";
function check(value: boolean) { if (!value) throw new Error("assertion failed"); }
Deno.test("concurrent duplicate claims send once", async () => {
 let claimed = false, sends = 0;
 const claim = async () => { if (claimed) return {code:"23505"}; claimed=true; return null; };
 const send = async () => { sends++; };
 const results = await Promise.all([deliverClaimedNotification(claim,send),deliverClaimedNotification(claim,send)]);
 check(sends===1 && results.includes("accepted") && results.includes("already_claimed"));
});
Deno.test("claim denial never sends", async () => {
 let sends=0, failed=false;
 try { await deliverClaimedNotification(async()=>({code:"42501"}),async()=>{sends++;}); } catch {failed=true;}
 check(failed && sends===0);
});
Deno.test("ambiguous SMTP failure does not automatically resend", async () => {
 let claimed=false,sends=0,failed=false;
 const claim=async()=>{if(claimed)return {code:"23505"};claimed=true;return null;};
 const send=async()=>{sends++;throw new Error("timeout");};
 try {await deliverClaimedNotification(claim,send);}catch{failed=true;}
 check(failed && await deliverClaimedNotification(claim,send)==="already_claimed" && sends===1);
});
