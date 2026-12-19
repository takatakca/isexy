import { handleVerificationNotification } from "../../../supabase/functions/isexy-send-verification-notification/index.ts";

const url = "https://example.invalid/notify";
function check(value: boolean, message: string) {
  if (!value) throw new Error(message);
}
function post(body: string, contentType = "application/json"): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body,
  });
}

Deno.test("unauthorized POST returns 403 before body parsing or provider access", async () => {
  const response = await handleVerificationNotification(post("{"), async () => false);
  check(response.status === 403, "expected 403");
});

Deno.test("OPTIONS is a body-free CORS preflight and does not authorize", async () => {
  let authorized = false;
  const response = await handleVerificationNotification(
    new Request(url, { method: "OPTIONS" }),
    async () => { authorized = true; return false; },
  );
  check(response.status === 204, "expected 204");
  check(response.headers.get("Access-Control-Allow-Methods") === "POST, OPTIONS", "POST must be allowlisted");
  check(!authorized, "preflight must not invoke authorization");
});

Deno.test("non-POST methods are rejected before authorization", async () => {
  let authorized = false;
  const response = await handleVerificationNotification(
    new Request(url, { method: "GET" }),
    async () => { authorized = true; return true; },
  );
  check(response.status === 405, "expected 405");
  check(response.headers.get("Allow") === "POST, OPTIONS", "Allow header must describe supported methods");
  check(!authorized, "GET must not invoke authorization");
});

Deno.test("authorized requests require application/json", async () => {
  const response = await handleVerificationNotification(post("{}", "text/plain"), async () => true);
  check(response.status === 415, "expected 415");
});

Deno.test("authorized malformed JSON returns 400 without provider access", async () => {
  const response = await handleVerificationNotification(post("{"), async () => true);
  check(response.status === 400, "expected 400");
});

Deno.test("JSON scalar, null and array bodies are rejected", async () => {
  for (const body of ["null", "[]", "\"string\"", "42"]) {
    const response = await handleVerificationNotification(post(body), async () => true);
    check(response.status === 400, `expected 400 for ${body}`);
  }
});

Deno.test("oversized request body returns 413 before JSON parsing", async () => {
  const response = await handleVerificationNotification(post("x".repeat(4097)), async () => true);
  check(response.status === 413, "expected 413");
});

Deno.test("malformed and non-canonical UUID values return 400", async () => {
  const ids = [
    "invalid",
    "00000000-0000-0000-0000-000000000000",
    "123e4567-e89b-12d3-0456-026614174000",
  ];
  for (const verificationId of ids) {
    const response = await handleVerificationNotification(
      post(JSON.stringify({ verificationId })),
      async () => true,
    );
    check(response.status === 400, `expected 400 for ${verificationId}`);
  }
});
