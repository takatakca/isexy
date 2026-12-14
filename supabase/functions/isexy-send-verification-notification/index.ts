// Edge function to send email notifications when Cuban verification status changes
import { createClient } from "../_shared/supabase.ts";
import { deliverClaimedNotification } from "../_shared/verification-delivery.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};



function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Admins/moderators (or internal service-role calls) only. */
async function isStaff(req: Request): Promise<boolean> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!token) return false;
  if (token === serviceKey) return true;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, { auth: { persistSession: false } });
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return false;
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", auth.user.id).in("role", ["admin", "moderator"]);
  return (roles?.length ?? 0) > 0;
}

export async function handleVerificationNotification(req: Request, authorize: (req: Request) => Promise<boolean> = isStaff): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, Allow: "POST, OPTIONS", "Content-Type": "application/json" } });
  }

  try {
    if (!(await authorize(req))) {
      return new Response(JSON.stringify({ error: "Staff only" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    let body: unknown;
    try { body = await req.json(); } catch { body = null; }
    const verificationId = body && typeof body === "object" && !Array.isArray(body) && "verificationId" in body ? body.verificationId : null;
    if (typeof verificationId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(verificationId)) {
      return new Response(JSON.stringify({ error: "verificationId required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
                  <li>✅ Access to verified-only matches</li>
                  <li>✅ Enhanced trust from other users</li>
                </ul>
                <p style="text-align: center;">
                  <a href="https://isexy.ca/discover" class="button">Start Matching Now →</a>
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
        message: `Verification ${status} notification accepted by SMTP` 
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
