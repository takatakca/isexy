import { handleVerificationNotification } from "../../../supabase/functions/isexy-send-verification-notification/index.ts";
Deno.test("unauthorized HTTP request returns 403 before body parsing or provider access", async () => {
 const response = await handleVerificationNotification(new Request("https://example.invalid", {method:"POST",body:"invalid JSON"}), async()=>false);
 if(response.status!==403) throw new Error("expected 403");
});
Deno.test("authorized malformed verification identifier returns 400 without provider access", async () => {
 const response = await handleVerificationNotification(new Request("https://example.invalid", {method:"POST",body:JSON.stringify({verificationId:"invalid"})}),async()=>true);
 if(response.status!==400) throw new Error("expected 400");
});

Deno.test("preflight advertises POST and OPTIONS without authorization", async () => {
 const response = await handleVerificationNotification(new Request("https://example.invalid", {method:"OPTIONS"}), async()=>{throw new Error("unexpected auth")});
 if(response.status!==200 || response.headers.get("Access-Control-Allow-Methods")!=="POST, OPTIONS") throw new Error("expected preflight");
});
Deno.test("unsupported methods fail before authorization", async () => {
 for(const method of ["GET","PUT","DELETE"]) {
  const response = await handleVerificationNotification(new Request("https://example.invalid", {method}), async()=>{throw new Error("unexpected auth")});
  if(response.status!==405 || response.headers.get("Allow")!=="POST, OPTIONS") throw new Error("expected 405");
 }
});
Deno.test("authorized invalid bodies and noncanonical UUIDs fail before provider access", async () => {
 for(const body of ["{","null","[]","42","{}","{\"verificationId\":\"------------------------------------\"}","{\"verificationId\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"}"]) {
  const response = await handleVerificationNotification(new Request("https://example.invalid", {method:"POST",body}), async()=>true);
  if(response.status!==400) throw new Error("expected 400");
 }
});
