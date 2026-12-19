import nodemailer from "npm:nodemailer@7.0.11";

export async function sendIsexySmtp(to: string, subject: string, html: string): Promise<void> {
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
    const receipt = await transport.sendMail({ from, to: [to], subject, html });
    if (!receipt.accepted?.length || receipt.rejected?.length) throw new Error("SMTP recipient not accepted");
  } catch {
    throw new Error("SMTP delivery failed");
  } finally {
    transport.close();
  }
}
