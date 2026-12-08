import nodemailer from "nodemailer";
import { Resend } from "resend";
import type { BillingCurrency, CompletedTask } from "@/types/database";
import { formatDurationMinutes, formatCurrency } from "@/lib/fx";

export interface SendStandupEmailParams {
  to: string;
  workerName: string;
  clientName: string;
  companyName: string | null;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  billingCurrency: BillingCurrency;
  hourlyRate: number;
  completedTasks: CompletedTask[];
  handoffNote: string | null;
  publicStandupUrl: string;
  driveFileUrl: string | null;
}

export interface SendStandupEmailResult {
  success: boolean;
  status: "sent" | "skipped" | "failed";
  error?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatResendError(rawMessage: string, toEmail: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("testing emails") ||
    lower.includes("verify a domain") ||
    lower.includes("own email address")
  ) {
    return `Resend sandbox mode only delivers to your own account email. Add SMTP_USER & SMTP_PASS (free Gmail App Password) OR a verified Resend domain in Vercel so all Pro users can email ${toEmail} and any external domain.`;
  }
  return rawMessage;
}

async function dispatchHtmlEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<SendStandupEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "ShiftPulse <onboarding@resend.dev>";
  const resendHasVerifiedDomain =
    Boolean(apiKey) && !fromEmail.toLowerCase().includes("onboarding@resend.dev");

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpFrom =
    process.env.SMTP_FROM?.trim() ||
    (smtpUser ? `ShiftPulse <${smtpUser}>` : "");

  // 1. Prefer verified custom Resend domain when configured
  if (resendHasVerifiedDomain && apiKey) {
    try {
      const resend = new Resend(apiKey);
      const { error } = await resend.emails.send({
        from: fromEmail,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      });
      if (error) {
        return {
          success: false,
          status: "failed",
          error: formatResendError(error.message, params.to),
        };
      }
      return { success: true, status: "sent" };
    } catch (err) {
      return {
        success: false,
        status: "failed",
        error: err instanceof Error ? err.message : "Failed to dispatch email.",
      };
    }
  }

  // 2. Otherwise use free Gmail / custom SMTP (delivers to ANY client email domain!)
  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: smtpFrom,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
      return { success: true, status: "sent" };
    } catch (err) {
      return {
        success: false,
        status: "failed",
        error:
          err instanceof Error
            ? `SMTP delivery error: ${err.message}`
            : "SMTP delivery failed.",
      };
    }
  }

  // 3. Fallback to Resend sandbox (owner email only)
  if (apiKey) {
    try {
      const resend = new Resend(apiKey);
      const { error } = await resend.emails.send({
        from: fromEmail,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      });
      if (error) {
        return {
          success: false,
          status: "failed",
          error: formatResendError(error.message, params.to),
        };
      }
      return { success: true, status: "sent" };
    } catch (err) {
      return {
        success: false,
        status: "failed",
        error: err instanceof Error ? err.message : "Failed to dispatch email.",
      };
    }
  }

  return {
    success: false,
    status: "skipped",
    error: "No outbound email provider configured (set SMTP_USER/SMTP_PASS or RESEND_API_KEY).",
  };
}

export async function sendStandupEmail(
  params: SendStandupEmailParams
): Promise<SendStandupEmailResult> {
  const shiftDate = new Date(params.endedAt).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const billableAmount = (params.durationMinutes / 60) * params.hourlyRate;
  const durationLabel = formatDurationMinutes(params.durationMinutes);
  const doneTasks = params.completedTasks.filter((t) => t.done);

  const tasksHtml =
    doneTasks.length > 0
      ? doneTasks
          .map(
            (t) =>
              `<li style="margin: 0 0 8px 0; color: #101828; font-size: 14px; line-height: 1.5;">
                <span style="color: #067647; font-weight: 600; margin-right: 6px;">&#10003;</span>
                ${escapeHtml(t.label)}
              </li>`
          )
          .join("")
      : `<li style="color: #475467; font-size: 14px;">Completed scheduled shift deliverables.</li>`;

  const driveButtonHtml = params.driveFileUrl
    ? `<a href="${escapeHtml(params.driveFileUrl)}" style="display: inline-block; margin-left: 12px; padding: 10px 16px; background-color: #FFFFFF; color: #101828; border: 1px solid #D0D5DD; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: 600;">Open Google Drive Doc</a>`
    : "";

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin: 0; padding: 32px 16px; background-color: #F8F9FA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif; color: #101828;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E4E7EC; border-radius: 8px; overflow: hidden;">
      <tr>
        <td style="padding: 24px 28px; border-bottom: 1px solid #E4E7EC;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #067647; font-weight: 700; margin-bottom: 6px;">
            ShiftPulse Proof-of-Work Standup
          </div>
          <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: #101828;">
            ${escapeHtml(params.workerName)} &middot; ${escapeHtml(shiftDate)}
          </h1>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: #475467;">
            Prepared for ${escapeHtml(params.clientName)}${params.companyName ? ` (${escapeHtml(params.companyName)})` : ""}
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding: 20px 28px; background-color: #F8F9FA; border-bottom: 1px solid #E4E7EC;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td width="50%">
                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #475467;">Logged Duration</div>
                <div style="font-size: 18px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #101828; margin-top: 4px;">
                  ${escapeHtml(durationLabel)}
                </div>
              </td>
              <td width="50%">
                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #475467;">Billable Value</div>
                <div style="font-size: 18px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #067647; margin-top: 4px;">
                  ${escapeHtml(formatCurrency(billableAmount, params.billingCurrency))}
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding: 24px 28px;">
          <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #475467; font-weight: 600; margin-bottom: 12px;">
            Completed Deliverables (${doneTasks.length})
          </div>
          <ul style="list-style: none; padding: 0; margin: 0 0 20px 0;">
            ${tasksHtml}
          </ul>
          ${
            params.handoffNote
              ? `<div style="padding: 14px 16px; background-color: #F8F9FA; border: 1px solid #E4E7EC; border-radius: 6px; margin-bottom: 24px;">
                  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #475467; font-weight: 600; margin-bottom: 6px;">Handoff &amp; Blockers</div>
                  <div style="font-size: 14px; color: #101828; line-height: 1.5; white-space: pre-wrap;">${escapeHtml(params.handoffNote)}</div>
                </div>`
              : ""
          }
          <div style="margin-top: 8px;">
            <a href="${escapeHtml(params.publicStandupUrl)}" style="display: inline-block; padding: 10px 18px; background-color: #101828; color: #FFFFFF; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: 600;">
              View Verified Standup Report
            </a>
            ${driveButtonHtml}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding: 16px 28px; border-top: 1px solid #E4E7EC; font-size: 12px; color: #667085;">
          Sent automatically by ShiftPulse Async Proof-of-Work &middot; No login required to view report.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return dispatchHtmlEmail({
    to: params.to,
    subject: `[Standup] ${params.workerName} — ${durationLabel} (${shiftDate})`,
    html,
  });
}

export interface SendPeriodDigestEmailParams {
  to: string;
  workerName: string;
  clientName: string;
  companyName: string | null;
  periodLabel: string;
  totalShifts: number;
  totalMinutes: number;
  avgPresenceScore: number;
  totalCheckins: number;
  billingCurrency: BillingCurrency;
  totalBillable: number;
  deliverables: string[];
  dailyNotes: {
    date: string;
    duration: string;
    presence: number;
    tasks: string[];
    note: string;
  }[];
  reportLinks: { date: string; url: string; duration: string; presence: number }[];
}

export async function sendPeriodDigestEmail(
  params: SendPeriodDigestEmailParams
): Promise<SendStandupEmailResult> {
  const durationLabel = formatDurationMinutes(params.totalMinutes);

  const shiftsRowsHtml = params.reportLinks
    .map(
      (r) =>
        `<tr>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E4E7EC; font-size: 13px; color: #101828;">${escapeHtml(r.date)}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E4E7EC; font-size: 13px; font-family: monospace; color: #101828;">${escapeHtml(r.duration)}</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E4E7EC; font-size: 13px; font-family: monospace; color: #067647; font-weight: 600;">${r.presence}% Active</td>
          <td style="padding: 8px 12px; border-bottom: 1px solid #E4E7EC; text-align: right; font-size: 12px;">
            <a href="${escapeHtml(r.url)}" style="color: #0284C7; font-weight: 600; text-decoration: none;">Inspect &amp; Approve</a>
          </td>
        </tr>`
    )
    .join("");

  const deliverablesHtml =
    params.deliverables.length > 0
      ? params.deliverables
          .slice(0, 15)
          .map(
            (d) =>
              `<li style="margin: 0 0 6px 0; font-size: 13px; color: #101828;">&#10003; ${escapeHtml(d)}</li>`
          )
          .join("")
      : `<li style="font-size: 13px; color: #475467;">Completed scheduled shift deliverables.</li>`;

  const dailyNotesHtml = params.dailyNotes
    .map((d) => {
      const tasksList =
        d.tasks.length > 0
          ? `<ul style="margin: 6px 0 0 0; padding-left: 18px;">${d.tasks
              .slice(0, 8)
              .map(
                (t) =>
                  `<li style="font-size: 12px; color: #334155; margin-bottom: 3px;">${escapeHtml(t)}</li>`
              )
              .join("")}</ul>`
          : "";
      const noteBlock = d.note
        ? `<div style="margin-top: 6px; font-size: 12px; color: #475569; white-space: pre-wrap; line-height: 1.5;">${escapeHtml(d.note.slice(0, 600))}</div>`
        : "";
      return `<tr>
        <td style="padding: 12px 14px; border-bottom: 1px solid #E2E8F0; vertical-align: top;">
          <div style="font-size: 13px; font-weight: 700; color: #0F172A;">${escapeHtml(d.date)}
            <span style="font-weight: 500; font-family: monospace; color: #64748B; margin-left: 8px;">${escapeHtml(d.duration)} · ${d.presence}% active</span>
          </div>
          ${tasksList}
          ${noteBlock}
        </td>
      </tr>`;
    })
    .join("");

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin: 0; padding: 32px 16px; background-color: #F3F5F8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif; color: #0F172A;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 640px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
      <tr>
        <td style="padding: 24px 28px; background-color: #0F172A; color: #FFFFFF;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #34D399; font-weight: 700;">
            ShiftPulse ${escapeHtml(params.periodLabel)} Digest
          </div>
          <h1 style="margin: 6px 0 0 0; font-size: 20px; font-weight: 700; color: #FFFFFF;">
            ${escapeHtml(params.workerName)} &middot; ${escapeHtml(params.companyName || params.clientName)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding: 20px 28px; background-color: #F8FAFC; border-bottom: 1px solid #E2E8F0;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td width="33%">
                <div style="font-size: 11px; color: #64748B; text-transform: uppercase;">Total Logged</div>
                <div style="font-size: 18px; font-weight: 700; font-family: monospace; color: #0F172A; margin-top: 4px;">${escapeHtml(durationLabel)} (${params.totalShifts} shifts)</div>
              </td>
              <td width="33%">
                <div style="font-size: 11px; color: #64748B; text-transform: uppercase;">Active Presence</div>
                <div style="font-size: 18px; font-weight: 700; font-family: monospace; color: #059669; margin-top: 4px;">${params.avgPresenceScore}% Verified</div>
              </td>
              <td width="33%">
                <div style="font-size: 11px; color: #64748B; text-transform: uppercase;">Billable Total</div>
                <div style="font-size: 18px; font-weight: 700; font-family: monospace; color: #0F172A; margin-top: 4px;">${escapeHtml(formatCurrency(params.totalBillable, params.billingCurrency))}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding: 24px 28px;">
          <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #475569; margin-bottom: 10px;">
            Accumulated Shift Log (${params.totalShifts} Tamper-Locked Shifts)
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #E2E8F0; border-radius: 8px; border-collapse: collapse; margin-bottom: 24px;">
            ${shiftsRowsHtml}
          </table>

          <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #059669; margin-bottom: 10px;">
            Daily Summary &mdash; Everything Completed Each Day (${params.totalCheckins} Pulse Check-ins)
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #E2E8F0; border-radius: 8px; border-collapse: collapse; margin-bottom: 22px;">
            ${dailyNotesHtml}
          </table>

          <div style="padding: 14px 16px; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #475569; margin-bottom: 8px;">
              Consolidated Period Highlights
            </div>
            <ul style="list-style: none; padding: 0; margin: 0;">
              ${deliverablesHtml}
            </ul>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding: 16px 28px; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B;">
          Tamper-locked by ShiftPulse Server Timestamps. Zero spyware, no login required to inspect or approve shifts.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return dispatchHtmlEmail({
    to: params.to,
    subject: `[${params.periodLabel} Report] ${params.workerName} (${durationLabel}, ${params.avgPresenceScore}% Active)`,
    html,
  });
}

export async function sendNotificationEmail(params: {
  to: string;
  subject: string;
  heading: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): Promise<SendStandupEmailResult> {
  const cta =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin-top: 20px;"><a href="${escapeHtml(params.ctaUrl)}" style="display: inline-block; padding: 10px 18px; background-color: #0F172A; color: #FFFFFF; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 600;">${escapeHtml(params.ctaLabel)}</a></div>`
      : "";

  const html = `<!DOCTYPE html><html><body style="margin:0;padding:32px 16px;background:#F3F5F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;color:#0F172A;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
      <tr><td style="padding:20px 26px;background:#0F172A;color:#34D399;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">ShiftPulse</td></tr>
      <tr><td style="padding:26px;">
        <h1 style="margin:0 0 10px 0;font-size:18px;color:#0F172A;">${escapeHtml(params.heading)}</h1>
        <div style="font-size:14px;line-height:1.6;color:#334155;white-space:pre-wrap;">${escapeHtml(params.body)}</div>
        ${cta}
      </td></tr>
    </table></body></html>`;

  return dispatchHtmlEmail({
    to: params.to,
    subject: params.subject,
    html,
  });
}
