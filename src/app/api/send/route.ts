import nodemailer, { type Transporter } from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";

// Test sends only. Nothing here can reach a founder:
//  - With SMTP configured (your own mailbox, via env), the recipient is ALWAYS
//    the owner's TEST_INBOX/SMTP_USER; the address in the request is ignored.
//  - Without SMTP, mail goes to an Ethereal test inbox, which never delivers
//    anywhere and returns a preview link.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const hits = new Map<string, number[]>();
let ethereal: { transporter: Transporter<SMTPTransport.SentMessageInfo>; user: string } | null = null;

function rateLimited(ip: string, now: number): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 12;
}

async function etherealTransport() {
  if (!ethereal) {
    const account = await nodemailer.createTestAccount();
    ethereal = {
      user: account.user,
      transporter: nodemailer.createTransport({ host: account.smtp.host, port: account.smtp.port, secure: account.smtp.secure, auth: { user: account.user, pass: account.pass } }),
    };
  }
  return ethereal;
}

export async function POST(request: Request) {
  const now = Date.now();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip, now)) return Response.json({ error: "Too many test sends. Try again in a few minutes." }, { status: 429 });

  let input: { to?: string; subject?: string; body?: string; fromName?: string; intendedFor?: { name?: string; email?: string } };
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const subject = String(input.subject ?? "").slice(0, 200).trim();
  const body = String(input.body ?? "").slice(0, 6000).trim();
  const fromName = String(input.fromName ?? "Overlap test").slice(0, 80).replace(/[<>"]/g, "");
  const intended = `${String(input.intendedFor?.name ?? "the founder").slice(0, 80)} <${String(input.intendedFor?.email ?? "unknown").slice(0, 120)}>`;
  if (!subject || !body) return Response.json({ error: "Subject and body are required." }, { status: 400 });

  const banner = `[Test send from Overlap] This email was written for ${intended}. It was sent only to you; nothing reached them.\n\n`;
  const smtpReady = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

  try {
    if (smtpReady) {
      const owner = process.env.TEST_INBOX || process.env.SMTP_USER!;
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: Number(process.env.SMTP_PORT ?? 587) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      const info = await transporter.sendMail({ from: `"${fromName}" <${process.env.SMTP_USER}>`, to: owner, subject: `[TEST] ${subject}`, text: banner + body });
      return Response.json({ mode: "smtp", deliveredTo: owner, messageId: info.messageId });
    }

    const to = String(input.to ?? "").trim();
    if (!EMAIL.test(to)) return Response.json({ error: "Add your own email as the test inbox first." }, { status: 400 });
    const { transporter, user } = await etherealTransport();
    const info = await transporter.sendMail({ from: `"${fromName}" <${user}>`, to, subject: `[TEST] ${subject}`, text: banner + body });
    return Response.json({ mode: "ethereal", deliveredTo: to, previewUrl: nodemailer.getTestMessageUrl(info) || null, messageId: info.messageId });
  } catch (error) {
    ethereal = null;
    return Response.json({ error: `Could not send the test email: ${error instanceof Error ? error.message : "unknown error"}` }, { status: 502 });
  }
}
