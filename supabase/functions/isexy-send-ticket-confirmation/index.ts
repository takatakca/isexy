import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "../_shared/supabase.ts";
import { mayConfirmTicket, mayEmailTicketAddress } from "../_shared/ticket-confirmation-auth.ts";

import nodemailer from "npm:nodemailer@7.0.11";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface TicketEmailRequest {
  name: string;
  email: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  message: string;
}

const replaceVariables = (template: string, variables: Record<string, string>): string => {
  let result = template;
  Object.entries(variables).forEach(([key, value]) => {
    result = result.replace(new RegExp(`{{${key}}}`, "g"), value || "");
  });
  return result;
};

const getDefaultTemplate = (variables: Record<string, string>): { subject: string; html: string } => {
  const priorityColors: Record<string, string> = {
    low: "#22c55e",
    medium: "#f59e0b",
    high: "#ef4444",
    urgent: "#dc2626",
  };

  const subject = `Support Ticket #${variables.ticket_number} - ${variables.subject}`;
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f8f9fa;">
      <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #e11d48 0%, #be185d 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">ISEXY</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 14px;">Support Ticket Confirmation</p>
        </div>
        
        <!-- Main Content -->
        <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
          <h2 style="color: #1f2937; margin-top: 0;">Hello ${variables.name}! 👋</h2>
          
          <p style="color: #4b5563; line-height: 1.6;">
            Thank you for contacting ISEXY Support. We have received your support request and our team is working on it.
          </p>
          
          <!-- Ticket Details Box -->
          <div style="background: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #1f2937; margin-top: 0; margin-bottom: 15px;">📋 Ticket Details</h3>
            
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Ticket Number:</td>
                <td style="padding: 8px 0; color: #1f2937; font-weight: 600; font-size: 14px;">#${variables.ticket_number}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Subject:</td>
                <td style="padding: 8px 0; color: #1f2937; font-size: 14px;">${variables.subject}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Category:</td>
                <td style="padding: 8px 0; color: #1f2937; font-size: 14px;">${variables.category}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Priority:</td>
                <td style="padding: 8px 0;">
                  <span style="background: ${priorityColors[variables.priority] || '#6b7280'}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; text-transform: uppercase;">
                    ${variables.priority}
                  </span>
                </td>
              </tr>
            </table>
          </div>
          
          <!-- Response Time -->
          <div style="background: #ecfdf5; border-radius: 8px; padding: 15px; margin: 20px 0; text-align: center;">
            <p style="color: #059669; margin: 0; font-weight: 600;">
              ⏱️ Expected Response Time: 24-48 hours
            </p>
          </div>
          
          <p style="color: #4b5563; line-height: 1.6;">
            You can track your ticket status anytime by visiting your Ticket Tracking page in the app.
          </p>
          
          <p style="color: #4b5563; line-height: 1.6; margin-bottom: 0;">
            Best regards,<br>
            <strong style="color: #e11d48;">The ISEXY Support Team</strong>
          </p>
        </div>
        
        <!-- Footer -->
        <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
          <p style="margin: 0;">© 2024 ISEXY. All rights reserved.</p>
          <p style="margin: 5px 0 0 0;">This is an automated message. Please do not reply directly to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  return { subject, html };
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

// One confirmation per ticket (per isolate).
const confirmed = new Set<string>();

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json", "Allow": "POST, OPTIONS" },
    });
  }

  try {
    // Only the ticket number is trusted from the client. Everything else is
    // read back from the stored ticket, so this can't be used to email
    // arbitrary content to arbitrary addresses.
    const body = (await req.json()) as Partial<TicketEmailRequest>;
    const ticketNumber = String(body.ticketNumber ?? "").trim();
    if (!ticketNumber || ticketNumber.length > 80) {
      return new Response(JSON.stringify({ error: "ticketNumber is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const serviceKey = SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!bearer) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const db = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const isService = !!serviceKey && bearer === serviceKey;
    const { data: authData } = isService ? { data: { user: null } } : await db.auth.getUser(bearer);
    if (!isService && !authData?.user?.id) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: ticket, error: ticketError } = await db
      .from("support_tickets")
      .select("user_id, name, email, subject, category, priority, message, created_at")
      .eq("ticket_number", ticketNumber)
      .maybeSingle();
    if (ticketError) throw new Error("Could not read ticket");
    // Never use ticket number or email as proof of account ownership.
    const trustedStaff = isService || await isStaff(req);
    if (ticket && (!mayConfirmTicket(ticket.user_id, authData?.user?.id ?? null, trustedStaff)
      || !mayEmailTicketAddress(ticket.email, authData?.user?.email ?? null, trustedStaff))) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!ticket || Date.now() - new Date(ticket.created_at).getTime() > 10 * 60_000) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }
    if (confirmed.has(ticketNumber)) {
      return new Response(JSON.stringify({ success: true, skipped: "already_sent" }), { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }
    const email: string = ticket.email;
    const name = escapeHtml(ticket.name);
    const subject = escapeHtml(ticket.subject);
    const category = escapeHtml(ticket.category);
    const priority = escapeHtml(ticket.priority);
    const message = escapeHtml(ticket.message);

    // Do not log recipient addresses, ticket details or user identifiers.

    // Initialize Supabase client
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Try to get email template from database
    let emailSubject: string;
    let emailHtml: string;

    const variables = {
      name,
      ticket_number: ticketNumber,
      subject,
      category,
      priority,
    };

    try {
      const { data: template, error } = await supabase
        .from("email_templates")
        .select("subject, body_html")
        .eq("name", "ticket_confirmation")
        .eq("is_active", true)
        .single();

      if (error || !template) {
        console.log("Using default template - no custom template found");
        const defaultTemplate = getDefaultTemplate(variables);
        emailSubject = defaultTemplate.subject;
        emailHtml = defaultTemplate.html;
      } else {
        emailSubject = replaceVariables(template.subject, variables);
        emailHtml = replaceVariables(template.body_html, variables);
      }
    } catch (templateError) {
      console.log("Using default template - error fetching template:", templateError);
      const defaultTemplate = getDefaultTemplate(variables);
      emailSubject = defaultTemplate.subject;
      emailHtml = defaultTemplate.html;
    }

    // Use only ISEXY-scoped SMTP credentials; never fall back to another app.
    const host = Deno.env.get("ISEXY_SMTP_HOST");
    const port = Number(Deno.env.get("ISEXY_SMTP_PORT") ?? "587");
    const user = Deno.env.get("ISEXY_SMTP_USER");
    const pass = Deno.env.get("ISEXY_SMTP_PASSWORD");
    const from = Deno.env.get("ISEXY_SMTP_FROM") ?? "ISEXY <notifications@isexy.ca>";
    if (!host || !user || !pass || ![465, 587].includes(port)) {
      throw new Error("SMTP configuration unavailable");
    }
    const transport = nodemailer.createTransport({
      host, port, secure: port === 465, requireTLS: port === 587,
      auth: { user, pass },
      tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
    try {
      const receipt = await transport.sendMail({ from, to: email, subject: emailSubject, html: emailHtml });
      if (!receipt.accepted?.length || receipt.rejected?.length) {
        throw new Error("SMTP recipient not accepted");
      }
    } catch {
      // Provider errors can contain addresses or credentials; never expose them.
      throw new Error("SMTP delivery failed");
    } finally {
      transport.close();
    }
    confirmed.add(ticketNumber);
    if (confirmed.size > 10_000) confirmed.clear();

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: unknown) {
    console.error("Error in send-ticket-confirmation function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
