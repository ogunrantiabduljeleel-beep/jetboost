// Sends email through any SMTP service (Gmail app password now, Resend/Brevo/etc. once you have a domain).
import nodemailer from 'nodemailer';
export const outbox: { to: string; subject: string; text: string }[] = []; // used by tests and local development
export const mailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
export async function sendMail(to: string, subject: string, text: string) {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP is not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS)');
    outbox.push({ to, subject, text }); console.log(`\n[Email is not configured, so it is shown here instead]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`); return;
  }
  const port = Number(process.env.SMTP_PORT) || 465;
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
}
