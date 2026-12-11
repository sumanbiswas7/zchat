import { requireEnv, webUrl } from "../env.js";

// Emails are sent with Resend's HTTP API, called over plain HTTP (no SDK needed).
// Docs: https://resend.com/docs/api-reference/emails/send-email

// Email clients ignore stylesheets and CSS variables, so the design tokens are written out as
// inline hex values here (from packages/ui/src/styles.css).
const colors = {
  surface: "#fafaf9",
  background: "#ffffff",
  muted: "#f5f5f4",
  border: "#e7e5e4",
  foreground: "#1c1917",
  mutedForeground: "#57534e",
  subtleForeground: "#78716c",
  accent: "#1c1917",
  accentForeground: "#ffffff",
};
const font = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** The sign-in page with the email and code filled in: opening it signs in. */
function signInUrl(email: string, code: string): string {
  const url = new URL("/sign-in", webUrl);
  url.searchParams.set("email", email);
  url.searchParams.set("code", code);
  return url.toString();
}

function signInHtml(code: string, url: string, minutes: number): string {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:${colors.surface};">
  <!-- Preview text shown next to the subject in the inbox. -->
  <div style="display:none;max-height:0;overflow:hidden;">Your Z-Chat sign-in code is ${code}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface};padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:${colors.background};border:1px solid ${colors.border};border-radius:16px;font-family:${font};">
        <tr><td style="padding:32px 32px 0;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="width:28px;height:28px;background:${colors.accent};border-radius:8px;color:${colors.accentForeground};font-size:14px;font-weight:700;text-align:center;line-height:28px;">Z</td>
            <td style="padding-left:8px;font-size:15px;font-weight:600;color:${colors.foreground};">Z-Chat</td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:24px 32px 0;">
          <h1 style="margin:0;font-size:20px;font-weight:600;color:${colors.foreground};">Sign in to Z-Chat</h1>
          <p style="margin:8px 0 0;font-size:14px;line-height:22px;color:${colors.mutedForeground};">Click the button to sign in on this device, or enter the code on the device where you asked for it.</p>
        </td></tr>
        <tr><td style="padding:24px 32px 0;">
          <a href="${url}" style="display:block;background:${colors.accent};color:${colors.accentForeground};text-decoration:none;text-align:center;font-size:14px;font-weight:600;line-height:44px;border-radius:10px;">Sign in to Z-Chat</a>
        </td></tr>
        <tr><td style="padding:24px 32px 0;">
          <p style="margin:0 0 8px;font-size:12px;color:${colors.subtleForeground};text-align:center;">Or use this code</p>
          <div style="background:${colors.muted};border:1px solid ${colors.border};border-radius:12px;padding:16px;text-align:center;font-family:'SF Mono',Menlo,Consolas,monospace;font-size:30px;font-weight:600;letter-spacing:8px;color:${colors.foreground};">${code}</div>
        </td></tr>
        <tr><td style="padding:24px 32px 32px;">
          <p style="margin:0;font-size:12px;line-height:18px;color:${colors.subtleForeground};">The code and button work once and expire in ${minutes} minutes. If you didn't ask to sign in, you can ignore this email.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function signInText(code: string, url: string, minutes: number): string {
  return `Sign in to Z-Chat

Your code: ${code}

Or open this link on this device:
${url}

The code and link work once and expire in ${minutes} minutes. If you didn't ask to sign in, you can ignore this email.`;
}

/**
 * Emails a sign-in code, with a button that signs in on the device the email is opened on.
 * Without RESEND_API_KEY, outside production, the code and link are printed in the API's terminal instead,
 * so sign-in works locally without an email account.
 */
export async function sendSignInEmail(to: string, code: string, minutes: number): Promise<void> {
  const url = signInUrl(to, code);
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey && process.env.NODE_ENV !== "production") {
    console.log(`\nSign-in code for ${to}: ${code}\n${url}\n(set RESEND_API_KEY to email it instead)\n`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${requireEnv("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: requireEnv("EMAIL_FROM"),
      to: [to],
      subject: `${code} is your Z-Chat sign-in code`,
      text: signInText(code, url, minutes),
      html: signInHtml(code, url, minutes),
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend couldn't send the sign-in email (${response.status}): ${await response.text()}`);
  }
}
