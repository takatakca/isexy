import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "../_shared/supabase.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { isexyEnv } from "../_shared/env.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MissedCallPayload {
  matchId: string;
  /** "phone" or "video" (VideoCall.tsx sends it); otherwise taken from the call session. */
  callType?: string;
  /** The video_call_sessions row that isexy.record_missed_call just marked missed. */
  callSessionId?: string;
}

/** A missed call is reported only while it is recent. */
const MISSED_CALL_MAX_AGE_MS = 5 * 60_000;


/**
 * Only a signed-in participant of the match may notify the other participant.
 * Recipient and display name come from the database, never from the request
 * (this endpoint used to let anyone message any member with any name).
 */
async function resolveCall(
  admin: {
    auth: { getUser(token: string): Promise<{ data?: { user?: { id: string } | null } }> };
    from(table: string): {
      select(cols: string): {
        eq(col: string, val: string): { maybeSingle(): Promise<{ data: Record<string, unknown> | null }> };
      };
    };
  },
  req: Request,
  matchId: unknown,
): Promise<{ ok: true; callerId: string; callerName: string; receiverId: string } | { ok: false; status: number; error: string }> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth?.user) return { ok: false, status: 401, error: "Sign in required" };
  if (typeof matchId !== "string") return { ok: false, status: 400, error: "matchId required" };
  const { data: callerData } = await admin.from("profiles").select("id, first_name").eq("user_id", auth.user.id).maybeSingle();
  const { data: matchData } = await admin.from("matches").select("profile1_id, profile2_id, is_active").eq("id", matchId).maybeSingle();
  const caller = callerData as { id: string; first_name?: string | null } | null;
  const match = matchData as { profile1_id: string; profile2_id: string; is_active?: boolean } | null;
  if (!caller || !match || match.is_active === false || (match.profile1_id !== caller.id && match.profile2_id !== caller.id)) {
    return { ok: false, status: 403, error: "Not allowed" };
  }
  const key = `${matchId}:${caller.id}`;
  if (Date.now() - (recentCalls.get(key) ?? 0) < 60_000) return { ok: false, status: 429, error: "Please wait a minute" };
  recentCalls.set(key, Date.now());
  if (recentCalls.size > 10_000) recentCalls.clear();
  return {
    ok: true,
    callerId: caller.id,
    callerName: String(caller.first_name ?? "Someone").slice(0, 40),
    receiverId: match.profile1_id === caller.id ? match.profile2_id : match.profile1_id,
  };
}

const recentCalls = new Map<string, number>();

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const payload = await req.json() as MissedCallPayload;
    const { matchId } = payload;
    const resolved = await resolveCall(supabaseClient, req, matchId);
    if (!resolved.ok) {
      return new Response(JSON.stringify({ error: resolved.error }), {
        status: resolved.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { callerId, receiverId } = resolved;
    // Escaped: used in the email subject and HTML.
    const callerName = escapeHtml(resolved.callerName);

    console.log(`[MISSED-CALL] Processing missed call notification for receiver ${receiverId}`);

    // Only a call that really rang out: the session isexy.record_missed_call
    // marked missed, placed by this caller in this match, a few minutes old at
    // most. Without it this endpoint could email/push "missed call" at will.
    const callSessionId = typeof payload.callSessionId === "string" ? payload.callSessionId : "";
    const { data: session } = callSessionId
      ? await supabaseClient
        .from("video_call_sessions")
        .select("id, call_type, status, created_at")
        .eq("id", callSessionId)
        .eq("match_id", matchId)
        .eq("caller_id", callerId)
        .maybeSingle()
      : { data: null };
    const createdAt = session?.created_at ? new Date(session.created_at).getTime() : NaN;
    if (!session || session.status !== "missed" || !(Date.now() - createdAt <= MISSED_CALL_MAX_AGE_MS)) {
      return new Response(JSON.stringify({ error: "No missed call to report" }), {
        status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callType = payload.callType === "phone" || payload.callType === "video"
      ? payload.callType
      : session?.call_type === "phone" ? "phone" : "video";
    const callLabel = callType === "phone" ? "call" : "video call";
    const appUrl = (isexyEnv("APP_URL") ?? "https://isexy.onrender.com").replace(/\/+$/, "");

    // record_missed_call already wrote the missed_calls row (one per call
    // session); insert it only if it is somehow missing.
    let { data: missedCall } = await supabaseClient
      .from("missed_calls")
      .select("id, notified_push")
      .eq("call_session_id", session.id)
      .maybeSingle();
    if (!missedCall) {
      const { data: inserted, error: insertError } = await supabaseClient
        .from("missed_calls")
        .insert({
          caller_id: callerId,
          receiver_id: receiverId,
          match_id: matchId,
          call_session_id: session.id,
        })
        .select("id, notified_push")
        .single();
      if (insertError) {
        console.error("[MISSED-CALL] Error recording missed call:", insertError);
      }
      missedCall = inserted;
    }
    if (missedCall?.notified_push) {
      // Already reported (a retry): do not notify twice.
      return new Response(JSON.stringify({ success: true, already_notified: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get receiver's details
    const { data: receiverProfile } = await supabaseClient
      .from("profiles")
      .select("user_id, first_name")
      .eq("id", receiverId)
      .single();

    if (!receiverProfile) {
      throw new Error("Receiver profile not found");
    }

    // Get user email (phone-only accounts have a placeholder address: skip those)
    const { data: userData } = await supabaseClient.auth.admin.getUserById(receiverProfile.user_id);
    const rawEmail = userData?.user?.email;
    const receiverEmail = rawEmail && !rawEmail.endsWith("@phone.isexy.ca") ? rawEmail : null;
    const receiverName = escapeHtml(String(receiverProfile.first_name ?? "there"));

    // Send email notification
    if (receiverEmail) {
      const resendApiKey = isexyEnv("RESEND_API_KEY");
      if (resendApiKey) {
        const resend = new Resend(resendApiKey);
        
        await resend.emails.send({
          from: isexyEnv("RESEND_FROM") ?? "ISEXY <notifications@isexy.ca>",
          to: [receiverEmail],
          subject: `📞 Missed ${callLabel} from ${resolved.callerName}`,
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: 'Segoe UI', sans-serif; background: #F5F8FC; margin: 0; padding: 20px; }
                .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; }
                .header { background: linear-gradient(135deg, #060D1F, #0B1B3D); padding: 30px; text-align: center; }
                .header h1 { color: #F5F8FC; margin: 0; font-size: 24px; }
                .content { padding: 30px; }
                .message { font-size: 16px; color: #333; line-height: 1.6; }
                .cta { display: inline-block; background: #1565D8; color: white; padding: 14px 28px; border-radius: 25px; text-decoration: none; font-weight: bold; margin: 20px 0; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>📞 Missed ${callLabel}</h1>
                </div>
                <div class="content">
                  <p class="message">Hi ${receiverName},</p>
                  <p class="message"><strong>${callerName}</strong> tried to reach you by ${callLabel} on ISEXY.</p>
                  <p class="message">You can call them back or send a message to set a time that works.</p>
                  <center>
                    <a href="${appUrl}/chat/${matchId}" class="cta">Reply to ${callerName}</a>
                  </center>
                </div>
              </div>
            </body>
            </html>
          `,
        });

        // Update missed call record
        if (missedCall) {
          await supabaseClient
            .from("missed_calls")
            .update({ notified_email: true })
            .eq("id", missedCall.id);
        }

        console.log("[MISSED-CALL] Email notification sent");
      }
    }

    // Send WhatsApp notification (for Cuban users)
    const { data: verification } = await supabaseClient
      .from("cuban_verifications")
      .select("whatsapp_number, whatsapp_verified")
      .eq("profile_id", receiverId)
      .eq("verification_status", "approved")
      .maybeSingle();

    if (verification?.whatsapp_number && verification.whatsapp_verified) {
      const whatsappApiToken = isexyEnv("WHATSAPP_API_TOKEN");
      const whatsappPhoneId = isexyEnv("WHATSAPP_PHONE_NUMBER_ID");

      if (whatsappApiToken && whatsappPhoneId) {
        const whatsappNumber = verification.whatsapp_number.replace(/\D/g, "");

        await fetch(
          `https://graph.facebook.com/v18.0/${whatsappPhoneId}/messages`,
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${whatsappApiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: whatsappNumber,
              type: "template",
              template: {
                name: "missed_call_notification",
                language: { code: "es" },
                components: [
                  {
                    type: "body",
                    parameters: [
                      { type: "text", text: callerName },
                    ],
                  },
                ],
              },
            }),
          }
        );

        if (missedCall) {
          await supabaseClient
            .from("missed_calls")
            .update({ notified_whatsapp: true })
            .eq("id", missedCall.id);
        }

        console.log("[MISSED-CALL] WhatsApp notification sent");
      }
    }

    // Send push notification
    await supabaseClient.functions.invoke("isexy-send-push-notification", {
      body: {
        userId: receiverId,
        title: `📞 Missed ${callLabel}`,
        body: `You missed a ${callLabel} from ${resolved.callerName}`,
        tag: `missed-call-${matchId}`,
        data: {
          type: "missed_call",
          matchId,
          callerId,
          url: `/chat/${matchId}`,
        },
      },
    });

    if (missedCall) {
      await supabaseClient
        .from("missed_calls")
        .update({ notified_push: true })
        .eq("id", missedCall.id);
    }

    return new Response(
      JSON.stringify({ success: true, message: "Missed call notifications sent" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("[MISSED-CALL] Error:", errorMessage);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
