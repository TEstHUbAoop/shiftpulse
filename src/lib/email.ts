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

export async function sendStandupEmail(
  params: SendStandupEmailParams
): Promise<SendStandupEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "ShiftPulse <standups@shiftpulse.app>";

  if (!apiKey) {
    return {
      success: false,
      status: "skipped",
      error: "RESEND_API_KEY is not configured.",
    };
  }

  const resend = new Resend(apiKey);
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

  try {
    const { error } = await resend.emails.send({
      from: fromEmail,
      to: [params.to],
      subject: `[Standup] ${params.workerName} — ${durationLabel} (${shiftDate})`,
      html,
    });

    if (error) {
      return {
        success: false,
        status: "failed",
        error: error.message,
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
