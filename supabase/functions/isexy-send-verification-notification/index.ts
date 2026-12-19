// Edge function to send email notifications when Cuban verification status changes
import { createClient } from "../_shared/supabase.ts";
import { deliverClaimedNotification } from "../_shared/verification-delivery.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const MAX_REQUEST_BYTES = 4096;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type JsonBodyResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; status: 400 | 413 | 415; error: string };

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...extraHeaders, "Content-Type": "application/json" },
  });
}

async function readJsonBody(req: Request): Promise<JsonBodyResult> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return { ok: false, status: 415, error: "application/json required" };
  }

  const declaredLength = req.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) {
      return { ok: false, status: 400, error: "Invalid content length" };
    }
    if (Number(declaredLength) > MAX_REQUEST_BYTES) {
      return { ok: false, status: 413, error: "Request body too large" };
    }
  }

  if (!req.body) return { ok: false, status: 400, error: "Invalid JSON" };

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        try { await reader.cancel(); } catch { /* request is already rejected */ }
        return { ok: false, status: 413, error: "Request body too large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Invalid request body" };
  } finally {
    try { reader.releaseLock(); } catch { /* stream may already be closed */ }
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON" };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: "Invalid JSON" };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}



function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Admins/moderators (or internal service-role calls) only. */
async function isStaff(req: Request): Promise<boolean> {
  const authorization = req.headers.get("Authorization") ?? "";
  const bearer = /^Bearer\s+(\S+)$/i.exec(authorization);
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!bearer || !serviceKey) return false;
  const token = bearer[1];
  if (token === serviceKey) return true;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, { auth: { persistSession: false } });
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return false;
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", auth.user.id).in("role", ["admin", "moderator"]);
  return (roles?.length ?? 0) > 0;
}

export async function handleVerificationNotification(req: Request, authorize: (req: Request) => Promise<boolean> = isStaff): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "POST, OPTIONS" });
  }

  try {
    if (!(await authorize(req))) {
      return jsonResponse({ error: "Staff only" }, 403);
    }
    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok) {
      return jsonResponse({ error: parsedBody.error }, parsedBody.status);
    }
    const verificationId = parsedBody.value.verificationId;
    if (typeof verificationId !== "string" || !UUID_PATTERN.test(verificationId)) {
      return jsonResponse({ error: "verificationId must be a valid UUID" }, 400);
    }
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: decision, error: decisionError } = await supabase.from("cuban_verifications")
      .select("profile_id, verification_status, rejection_reason").eq("id", verificationId).maybeSingle();
    if (decisionError || !decision || !["approved", "rejected"].includes(decision.verification_status)) {
      return new Response(JSON.stringify({ error: "Saved decision required" }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const profileId = decision.profile_id;
    const status = decision.verification_status;
    const rejectionReason = escapeHtml(decision.rejection_reason);
    // Get profile and user details
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("user_id, first_name")
      .eq("id", profileId)
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get user email
    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(
      profile.user_id
    );

    if (userError || !userData.user?.email) {
      return new Response(
        JSON.stringify({ error: "User email not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userEmail = userData.user.email;
    const firstName = escapeHtml(profile.first_name);

    // Prepare email content based on status
    let subject: string;
    let htmlContent: string;

    if (status === "approved") {
      subject = "🎉 Your ISEXY Verification is Approved!";
      htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #E91E63, #FF5722); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
              .badge { background: #4CAF50; color: white; padding: 10px 20px; border-radius: 20px; display: inline-block; }
              .button { background: #E91E63; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; display: inline-block; margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Congratulations, ${firstName}! 🎉</h1>
              </div>
              <div class="content">
                <p style="font-size: 18px;">Your Cuban verification has been <span class="badge">APPROVED</span>!</p>
                <p>You now have access to all ISEXY features:</p>
                <ul>
                  <li>✅ Verified badge on your profile</li>
                  <li>✅ Priority visibility in searches</li>
                  <li>✅ Connect with other members through the ISEXY community</li>
                  <li>✅ Enhanced trust from other users</li>
                </ul>
                <p style="text-align: center;">
                  <a href="https://isexy.ca/discover" class="button">Explore the Community →</a>
                </p>
                <p style="margin-top: 30px; color: #666; font-size: 14px;">
                  ¡Bienvenido a la familia ISEXY!
                </p>
              </div>
            </div>
          </body>
        </html>
      `;
    } else if (status === "rejected") {
      subject = "ISEXY Verification Update";
      htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: #607D8B; color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
              .reason-box { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
              .button { background: #E91E63; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; display: inline-block; margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Verification Update</h1>
              </div>
              <div class="content">
                <p>Hello ${firstName},</p>
                <p>We've reviewed your Cuban verification application. Unfortunately, we were unable to approve it at this time.</p>
                ${rejectionReason ? `
                <div class="reason-box">
                  <strong>Reason:</strong><br>
                  ${rejectionReason}
                </div>
                ` : ''}
                <p>You can submit a new verification request with updated documents:</p>
                <ul>
                  <li>📸 Clear photos of your Carnet de Identidad (front and back)</li>
                  <li>🎥 Video verification following the instructions</li>
                  <li>🎤 Audio verification in Spanish</li>
                </ul>
                <p style="text-align: center;">
                  <a href="https://isexy.ca/cuban-signup" class="button">Resubmit Verification →</a>
                </p>
                <p style="margin-top: 30px; color: #666; font-size: 14px;">
                  If you have questions, please contact our support team.
                </p>
              </div>
            </div>
          </body>
        </html>
      `;
    } else {
      return new Response(
        JSON.stringify({ error: "Invalid status. Use 'approved' or 'rejected'" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Durable claim must exist before enabling this function in production.
    const outcome = await deliverClaimedNotification(async () => {
      const { error } = await supabase.from("verification_notification_claims")
        .insert({ verification_id: verificationId, decision_status: status });
      return error;
    }, async () => {
      const { sendIsexySmtp } = await import("../_shared/isexy-smtp.ts");
      await sendIsexySmtp(userEmail, subject, htmlContent);
    });
    if (outcome === "already_claimed") {
      return new Response(JSON.stringify({ success: false, skipped: "already_claimed" }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Verification ${status} notification accepted by SMTP relay` 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error sending verification notification");
    return new Response(
      JSON.stringify({ error: "Could not send verification notification" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}

if (import.meta.main) Deno.serve((req) => handleVerificationNotification(req));
