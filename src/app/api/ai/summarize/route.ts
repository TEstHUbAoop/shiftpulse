import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const SummarizeSchema = z.object({
  clientName: z.string().max(120).optional().default("Client"),
  rolePack: z.string().max(80).optional().default("Remote Professional"),
  durationMinutes: z.number().min(0).max(1440).optional().default(0),
  presenceScore: z.number().min(0).max(100).optional().default(100),
  tasks: z
    .array(
      z.object({
        label: z.string().max(240),
        done: z.boolean(),
      })
    )
    .max(40)
    .optional()
    .default([]),
  checkins: z
    .array(
      z.object({
        note: z.string().max(300),
        timestamp: z.string().max(64).optional(),
        proof_url: z.string().max(500).nullable().optional(),
      })
    )
    .max(40)
    .optional()
    .default([]),
  toolsUsed: z.array(z.string().max(60)).max(20).optional().default([]),
  rawNotes: z.string().max(3000).optional().default(""),
  tone: z.enum(["executive", "concise"]).optional().default("executive"),
});

type SummarizeInput = z.infer<typeof SummarizeSchema>;

function formatMinutesLabel(mins: number): string {
  const rounded = Math.max(0, Math.round(mins));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function buildSmartFallbackSummary(input: SummarizeInput): {
  summary: string;
  suggestedDeliverables: string[];
} {
  const doneTasks = input.tasks.filter((t) => t.done).map((t) => t.label.trim()).filter(Boolean);
  const pendingTasks = input.tasks.filter((t) => !t.done).map((t) => t.label.trim()).filter(Boolean);
  const checkinNotes = input.checkins.map((c) => c.note.trim()).filter(Boolean);
  const tools = input.toolsUsed.map((t) => t.trim()).filter(Boolean);
  const rawLines = input.rawNotes
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((s) => s.length >= 6);

  // Extract clean deliverables if the user only dictated/typed rough notes or pulse check-ins
  const suggestedDeliverables: string[] = [];
  if (doneTasks.length === 0) {
    const candidates = [...checkinNotes, ...rawLines].slice(0, 4);
    for (const item of candidates) {
      const cleaned = item.charAt(0).toUpperCase() + item.slice(1).replace(/\.$/, "");
      if (cleaned.length <= 120 && !suggestedDeliverables.includes(cleaned)) {
        suggestedDeliverables.push(cleaned);
      }
    }
  }

  const effectiveDone = doneTasks.length > 0 ? doneTasks : suggestedDeliverables;
  const sections: string[] = [];

  if (input.tone === "concise") {
    const headline =
      effectiveDone.length > 0
        ? `Completed ${effectiveDone.length} key item${effectiveDone.length === 1 ? "" : "s"} for ${input.clientName}: ${effectiveDone.join("; ")}.`
        : `Completed scheduled ${input.rolePack} shift for ${input.clientName}${input.durationMinutes > 0 ? ` (${formatMinutesLabel(input.durationMinutes)})` : ""}.`;
    sections.push(headline);

    if (tools.length > 0) {
      sections.push(`Apps & tools used: ${tools.join(", ")}.`);
    }
    if (checkinNotes.length > 0) {
      sections.push(
        `Verified progress: ${checkinNotes.length} timestamped Pulse Check-in${checkinNotes.length === 1 ? "" : "s"} (${input.presenceScore}% active presence).`
      );
    }
    if (pendingTasks.length > 0) {
      sections.push(`Up next: ${pendingTasks.join("; ")}.`);
    } else if (rawLines.length > 0 && doneTasks.length > 0) {
      sections.push(`Notes: ${rawLines.slice(0, 2).join(" ")}`);
    } else {
      sections.push(
        `Everything above is wrapped up for ${input.clientName} — let me know if anything needs a quick follow-up next shift.`
      );
    }
    return { summary: sections.join("\n"), suggestedDeliverables };
  }

  // Executive tone
  const durationBit =
    input.durationMinutes > 0
      ? ` (${formatMinutesLabel(input.durationMinutes)} logged, ${input.presenceScore}% active)`
      : "";
  sections.push(`Shift wrap-up for ${input.clientName}${durationBit}:`);

  if (effectiveDone.length > 0) {
    sections.push(
      `Completed:\n${effectiveDone.map((item) => `• ${item}`).join("\n")}`
    );
  } else {
    sections.push(
      `Completed:\n• Handled scheduled ${input.rolePack} tasks and kept active queues moving.`
    );
  }

  if (checkinNotes.length > 0) {
    sections.push(
      `Progress check-ins:\n${checkinNotes.slice(0, 4).map((c) => `• ${c}`).join("\n")}`
    );
  }

  if (tools.length > 0) {
    sections.push(`Tools used: ${tools.join(", ")}.`);
  }

  if (pendingTasks.length > 0) {
    sections.push(`Next shift focus: ${pendingTasks.join("; ")}.`);
  } else if (rawLines.length > 0 && doneTasks.length > 0) {
    sections.push(`Notes: ${rawLines.slice(0, 2).join(" ")}`);
  } else {
    sections.push(
      `Everything logged above is ready on your end — feel free to flag any priority changes for the next shift.`
    );
  }

  return {
    summary: sections.join("\n\n"),
    suggestedDeliverables,
  };
}

function buildPrompt(input: SummarizeInput): string {
  const done = input.tasks.filter((t) => t.done).map((t) => `- ${t.label}`).join("\n") || "None listed yet";
  const pending = input.tasks.filter((t) => !t.done).map((t) => `- ${t.label}`).join("\n") || "None";
  const checkins =
    input.checkins
      .map((c) => `- ${c.note}${c.proof_url ? ` (proof: ${c.proof_url})` : ""}`)
      .join("\n") || "None";
  const tools = input.toolsUsed.length > 0 ? input.toolsUsed.join(", ") : "Not specified";
  const toneGuide =
    input.tone === "concise"
      ? "Write a crisp 3 to 4 sentence standup summary."
      : "Write a clean, structured executive client handoff note with short bullet points for Accomplishments, Tools Used (if provided), and Next Priorities.";

  return [
    "You are an executive assistant for a remote professional writing an end-of-shift proof-of-work standup for their international client.",
    toneGuide,
    "Rules: Write like a real human remote professional addressing their client directly. Be factual using ONLY the data provided. Do NOT invent completed work. Never use robotic phrases like 'Handoff Status: All items are updated and ready for client review. No open blockers.' Do NOT use markdown bold asterisks (**), hashtags, or em-dashes. Keep it under 150 words.",
    "",
    `Client: ${input.clientName}`,
    `Role: ${input.rolePack}`,
    `Duration: ${formatMinutesLabel(input.durationMinutes)} | Active Presence: ${input.presenceScore}%`,
    `Tools/Apps Used: ${tools}`,
    `Completed Deliverables:\n${done}`,
    `Pending / Next Shift:\n${pending}`,
    `Timestamped Pulse Check-ins:\n${checkins}`,
    `Rough Worker Notes:\n${input.rawNotes.trim() || "None"}`,
    "",
    'Return strictly valid JSON with keys: {"summary": string, "suggestedDeliverables": string[]} where suggestedDeliverables has up to 4 concise action items extracted from check-ins or rough notes ONLY if Completed Deliverables was empty (otherwise []).',
  ].join("\n");
}

function parseAiJson(raw: string): { summary: string; suggestedDeliverables: string[] } | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    const parsed = JSON.parse(cleaned) as {
      summary?: unknown;
      suggestedDeliverables?: unknown;
    };
    if (typeof parsed.summary === "string" && parsed.summary.trim().length > 10) {
      const deliverables = Array.isArray(parsed.suggestedDeliverables)
        ? parsed.suggestedDeliverables
            .filter((item): item is string => typeof item === "string" && item.trim().length > 2)
            .slice(0, 4)
        : [];
      return {
        summary: parsed.summary.trim(),
        suggestedDeliverables: deliverables,
      };
    }
  } catch {
    // Fallback if model returned plain text instead of JSON
    const trimmed = raw.trim();
    if (trimmed.length > 15 && !trimmed.startsWith("{")) {
      return { summary: trimmed, suggestedDeliverables: [] };
    }
  }
  return null;
}

async function callGemini(prompt: string, apiKey: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 450,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? parseAiJson(text) : null;
}

async function callOpenAI(prompt: string, apiKey: string) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.3,
      max_tokens: 450,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "You write concise, factual executive shift standups and return valid JSON.",
        },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  return text ? parseAiJson(text) : null;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = SummarizeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid shift data." }, { status: 400 });
  }

  const input = parsed.data;
  const prompt = buildPrompt(input);

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const result = await callGemini(prompt, geminiKey);
      if (result) {
        return NextResponse.json({ ...result, engine: "gemini" });
      }
    } catch {
      // Fall through to OpenAI or smart engine
    }
  }

  if (openAiKey) {
    try {
      const result = await callOpenAI(prompt, openAiKey);
      if (result) {
        return NextResponse.json({ ...result, engine: "openai" });
      }
    } catch {
      // Fall through to smart engine
    }
  }

  const fallback = buildSmartFallbackSummary(input);
  return NextResponse.json({ ...fallback, engine: "smart" });
}
