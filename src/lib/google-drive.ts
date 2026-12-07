import { google } from "googleapis";
import { Readable } from "stream";
import type { BillingCurrency, CompletedTask } from "@/types/database";
import { formatCurrency, formatDurationMinutes } from "@/lib/fx";

export interface ShareStandupToDriveParams {
  refreshToken: string;
  bossEmail: string;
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
}

export interface ShareStandupToDriveResult {
  success: boolean;
  fileUrl: string | null;
  error?: string;
}

export async function createAndShareStandupDoc(
  params: ShareStandupToDriveParams
): Promise<ShareStandupToDriveResult> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!params.refreshToken || !clientId || !clientSecret) {
    return {
      success: false,
      fileUrl: null,
      error:
        "Google Drive OAuth credentials or refresh token are not configured.",
    };
  }

  try {
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: params.refreshToken });

    const drive = google.drive({ version: "v3", auth: oauth2Client });

    // 1. Find or create "ShiftPulse Reports" folder
    const folderName = "ShiftPulse Reports";
    const folderSearch = await drive.files.list({
      q: `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      fields: "files(id, name)",
      spaces: "drive",
    });

    let folderId = folderSearch.data.files?.[0]?.id ?? null;

    if (!folderId) {
      const folderCreate = await drive.files.create({
        requestBody: {
          name: folderName,
          mimeType: "application/vnd.google-apps.folder",
        },
        fields: "id",
      });
      folderId = folderCreate.data.id ?? null;
    }

    const shiftDate = new Date(params.endedAt).toISOString().slice(0, 10);
    const durationLabel = formatDurationMinutes(params.durationMinutes);
    const billableAmount = (params.durationMinutes / 60) * params.hourlyRate;
    const doneTasks = params.completedTasks.filter((t) => t.done);

    const docBody = [
      `SHIFTPULSE PROOF-OF-WORK STANDUP`,
      `========================================`,
      `Worker: ${params.workerName}`,
      `Client: ${params.clientName}${params.companyName ? ` (${params.companyName})` : ""}`,
      `Date: ${shiftDate}`,
      `Started: ${new Date(params.startedAt).toUTCString()}`,
      `Ended: ${new Date(params.endedAt).toUTCString()}`,
      `Logged Duration: ${durationLabel}`,
      `Billable Value: ${formatCurrency(billableAmount, params.billingCurrency)}`,
      ``,
      `COMPLETED DELIVERABLES`,
      `----------------------------------------`,
      ...(doneTasks.length > 0
        ? doneTasks.map((t) => `[x] ${t.label}`)
        : ["[x] Completed scheduled shift deliverables"]),
      ``,
      `HANDOFF & BLOCKERS`,
      `----------------------------------------`,
      params.handoffNote?.trim() || "No blockers reported.",
      ``,
      `VERIFIED PUBLIC LINK`,
      params.publicStandupUrl,
    ].join("\n");

    const fileTitle = `ShiftPulse Standup - ${params.clientName} - ${shiftDate}`;

    // 2. Create Google Doc from plain text inside ShiftPulse Reports folder
    const createdFile = await drive.files.create({
      requestBody: {
        name: fileTitle,
        mimeType: "application/vnd.google-apps.document",
        parents: folderId ? [folderId] : undefined,
      },
      media: {
        mimeType: "text/plain",
        body: Readable.from([docBody]),
      },
      fields: "id, webViewLink",
    });

    const fileId = createdFile.data.id;
    const webViewLink =
      createdFile.data.webViewLink ||
      (fileId ? `https://docs.google.com/document/d/${fileId}/view` : null);

    if (!fileId) {
      return {
        success: false,
        fileUrl: null,
        error: "Google Drive did not return a created file ID.",
      };
    }

    // 3. Share directly with the boss's email as commenter with email notification
    await drive.permissions.create({
      fileId,
      sendNotificationEmail: true,
      emailMessage: `${params.workerName} shared a ShiftPulse standup report (${durationLabel}). Verified link: ${params.publicStandupUrl}`,
      requestBody: {
        type: "user",
        role: "commenter",
        emailAddress: params.bossEmail,
      },
    });

    return {
      success: true,
      fileUrl: webViewLink,
    };
  } catch (err) {
    return {
      success: false,
      fileUrl: null,
      error:
        err instanceof Error
          ? err.message
          : "Failed to create or share Google Drive standup doc.",
    };
  }
}
