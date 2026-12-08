import { handleVerificationNotification } from "../../../supabase/functions/isexy-send-verification-notification/index.ts";
Deno.test("unauthorized HTTP request returns 403 before body parsing or provider access", async () => {
 const response = await handleVerificationNotification(new Request("https://example.invalid", {method:"POST",body:"invalid JSON"}), async()=>false);
 if(response.status!==403) throw new Error("expected 403");
});
Deno.test("authorized malformed verification identifier returns 400 without provider access", async () => {
 const response = await handleVerificationNotification(new Request("https://example.invalid", {method:"POST",body:JSON.stringify({verificationId:"invalid"})}),async()=>true);
 if(response.status!==400) throw new Error("expected 400");
});
