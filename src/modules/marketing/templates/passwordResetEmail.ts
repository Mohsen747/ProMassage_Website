import type { EmailContent, PasswordResetEmailArgs } from "@/modules/marketing/types/email";

// Password reset email template. Pure rendering — no provider, no I/O — so the
// markup can be asserted in tests without sending anything.

type PasswordResetTemplateArgs = Omit<PasswordResetEmailArgs, "to">;

export function renderPasswordResetEmail({
  firstName,
  resetUrl,
}: PasswordResetTemplateArgs): EmailContent {
  return {
    subject: "Reset your ProMassage Academy password",
    html: passwordResetHtml({ firstName, resetUrl }),
  };
}

function passwordResetHtml({ firstName, resetUrl }: PasswordResetTemplateArgs): string {
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi,";
  return `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1c1917;">
    <p style="font-size:12px;letter-spacing:0.15em;text-transform:uppercase;color:#50766d;font-weight:600;margin:0 0 16px;">ProMassage Academy</p>
    <h1 style="font-size:22px;margin:0 0 16px;color:#1a221c;">Reset your password</h1>
    <p style="margin:0 0 16px;line-height:1.6;">${greeting}</p>
    <p style="margin:0 0 24px;line-height:1.6;">We received a request to reset the password for your ProMassage Academy account. Click the button below to choose a new one. This link expires in 1 hour and can only be used once.</p>
    <p style="margin:0 0 24px;">
      <a href="${resetUrl}" style="display:inline-block;background:#4E6F5C;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">Reset password</a>
    </p>
    <p style="margin:0 0 8px;line-height:1.6;font-size:13px;color:#57534e;">If the button doesn't work, paste this link into your browser:</p>
    <p style="margin:0 0 24px;word-break:break-all;font-size:13px;color:#4E6F5C;">${resetUrl}</p>
    <p style="margin:0;line-height:1.6;font-size:13px;color:#57534e;">If you didn't request this, you can safely ignore this email — your password won't change.</p>
  </div>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
