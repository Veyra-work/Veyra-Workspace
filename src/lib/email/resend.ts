import 'server-only';
import { Resend } from 'resend';
import { getServerEnv, parseEmailAllowlist } from '@/lib/env';

export interface EmailSendResult {
  status: 'sent' | 'failed' | 'suppressed_dev_filter';
  providerMessageId?: string;
  errorMessage?: string;
}

/**
 * Sends transactional and reminder emails via Resend with strict dev safety guard.
 * When APP_EMAIL_MODE !== 'production', ONLY addresses explicitly listed in EMAIL_ALLOWLIST
 * receive outbound emails; all others are safely logged as `suppressed_dev_filter`.
 */
export async function sendVeyraEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const env = getServerEnv();
  const recipient = params.to.trim().toLowerCase();

  if (env.APP_EMAIL_MODE !== 'production') {
    const allowlist = parseEmailAllowlist(env.EMAIL_ALLOWLIST);
    if (!allowlist.has(recipient)) {
      return {
        status: 'suppressed_dev_filter',
        errorMessage: 'Suppressed in non-production mode: recipient is not in EMAIL_ALLOWLIST.',
      };
    }
  }

  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    return {
      status: 'failed',
      errorMessage: 'RESEND_API_KEY or RESEND_FROM_EMAIL is not configured.',
    };
  }

  try {
    const resend = new Resend(env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: recipient,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });

    if (error) {
      return { status: 'failed', errorMessage: error.message };
    }

    return { status: 'sent', providerMessageId: data?.id };
  } catch (err) {
    return {
      status: 'failed',
      errorMessage: err instanceof Error ? err.message : 'Unknown email dispatch error',
    };
  }
}

export function renderVeyraEmailHtml(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin:28px 0 8px;">
           <a href="${escapeAttr(params.ctaUrl)}"
              style="display:inline-block;padding:13px 26px;border-radius:999px;background:#C9A96B;color:#091319;font-family:Inter,Arial,sans-serif;font-size:14px;font-weight:600;text-decoration:none;">
             ${escapeHtml(params.ctaLabel)}
           </a>
         </div>`
      : '';

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#071015;font-family:Inter,Arial,sans-serif;color:#F4EFE3;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#102A36;border:1px solid rgba(201,169,107,0.28);border-radius:20px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px 20px;border-bottom:1px solid rgba(244,239,227,0.1);">
          <div style="font-family:Arial,sans-serif;font-size:16px;letter-spacing:0.32em;color:#F4EFE3;font-weight:500;">
            <span style="color:#C9A96B;font-weight:700;letter-spacing:0;">V</span>EYRA
            <span style="margin-left:10px;font-size:11px;letter-spacing:0.2em;color:#C9A96B;">WORKSPACE</span>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px 32px;">
          <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#C9A96B;margin-bottom:10px;">
            ${escapeHtml(params.eyebrow)}
          </div>
          <h1 style="margin:0 0 14px;font-family:Georgia,serif;font-size:28px;font-weight:500;line-height:1.18;color:#F4EFE3;">
            ${escapeHtml(params.heading)}
          </h1>
          <div style="font-size:14px;line-height:1.65;color:#D6D0C3;">
            ${params.bodyHtml}
          </div>
          ${ctaBlock}
          <p style="margin:28px 0 0;padding-top:16px;border-top:1px solid rgba(244,239,227,0.1);font-size:12px;line-height:1.5;color:#9AA2A3;">
            ${escapeHtml(
              params.footerNote ??
                'This is an automated message from VEYRA Workspace, an invitation-only internal team platform.'
            )}
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(url: string): string {
  if (!/^https?:\/\//i.test(url)) return '#';
  return escapeHtml(url);
}
