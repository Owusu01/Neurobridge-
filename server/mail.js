import nodemailer from 'nodemailer';

const RETRY_AFTER = [30e3, 5 * 60e3, 30 * 60e3];

/**
 * Sends plain-text email through SMTP_URL. Without one, development prints the email to the
 * terminal, and production skips it (never logging it, since it can hold a reset link).
 * The result is a function that sends in the background, with .now() for a caller that wants the outcome.
 */
export function createMailer({ smtpUrl = process.env.SMTP_URL, from = process.env.MAIL_FROM, onSent = () => {}, retryAfter = RETRY_AFTER } = {}) {
  const production = process.env.NODE_ENV === 'production';
  if (!smtpUrl) {
    if (production) console.warn('SMTP_URL is not set: no email will be sent, so nobody can confirm an address.');
    return ({ to, subject, text }) => {
      if (!production) console.log(`\n--- Email to ${to}: ${subject}\n${text}\n---`);
    };
  }
  if (!from) throw new Error('Set MAIL_FROM as well as SMTP_URL, e.g. "NeuroBridge <hello@example.com>".');
  const transport = nodemailer.createTransport(smtpUrl);
  const now = async (message) => {
    await transport.sendMail({ from, ...message });
    onSent();
  };
  // Not awaited by callers: a slow or failing mail server must not break the request.
  const attempt = (message, tries) => now(message).catch((e) => {
    const permanent = e.responseCode >= 500; // refused for good, e.g. no such address
    console.error(`Email failed${permanent ? '' : `, try ${tries + 1}`}: ${e.code ?? ''} ${e.responseCode ?? ''}`); // no address in the log
    if (!permanent && tries < retryAfter.length) setTimeout(attempt, retryAfter[tries], message, tries + 1).unref();
  });
  return Object.assign((message) => { attempt(message, 0); }, { now });
}
