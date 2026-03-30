import { NextResponse } from "next/server";
import { chromium } from "playwright";
import OpenAI from "openai";
import { z } from "zod";
import { normalizePrototypeUrl } from "@/lib/url-normalize";
import { assertUrlSafeForFetch } from "@/lib/url-safety";

/** Needs Node + local Chromium; use a container-friendly deploy target (see .env.example). */
export const runtime = "nodejs";
export const maxDuration = 120;

const bodySchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Provide a valid `url`.")
    .transform((s) => normalizePrototypeUrl(s))
    .pipe(z.string().url("Provide a valid `url`.")),
});

const analysisSchema = z.object({
  paragraph: z.string(),
  suggestions: z.array(z.string()),
  vibePrompt: z.string(),
});

const MAX_PAGE_HEIGHT_PX = 8000;
const VIEWPORT_WIDTH = 1280;
const GOTO_TIMEOUT_MS = 45_000;

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  return trimmed;
}

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = bodySchema.safeParse(json);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "Provide a valid `url`." }, { status: 400 });
  }

  const { url } = parsedBody.data;
  const unsafeReason = await assertUrlSafeForFetch(url);
  if (unsafeReason) {
    return NextResponse.json({ error: unsafeReason }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server missing OPENAI_API_KEY." },
      { status: 500 },
    );
  }

  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

  let png: Buffer;
  try {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    try {
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: GOTO_TIMEOUT_MS,
      });
      await new Promise((r) => setTimeout(r, 2000));
      const height = Math.min(
        Math.max(
          await page.evaluate(() => document.documentElement.scrollHeight),
          720,
        ),
        MAX_PAGE_HEIGHT_PX,
      );
      await page.setViewportSize({ width: VIEWPORT_WIDTH, height });
      png = await page.screenshot({ type: "png" });
    } finally {
      await browser.close();
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Screenshot failed.";
    return NextResponse.json(
      { error: `Could not capture page: ${message}` },
      { status: 502 },
    );
  }

  const base64 = png.toString("base64");
  const openai = new OpenAI({ apiKey });

  const system = `You are a senior product designer reviewing a static screenshot of a web prototype.
Respond with ONLY valid JSON (no markdown) matching this shape:
{"paragraph":"string","suggestions":["string",...],"vibePrompt":"string"}

Rules:
- paragraph: One continuous paragraph of feedback (no line breaks or newline characters in the string). Write about 5 concise sentences covering visual hierarchy, typography, color, spacing, and interaction affordances as a single flowing block of prose.
- suggestions: 4-8 concise bullets for improving visual design and interaction (clarity, affordances, states, motion hints, accessibility).
- vibePrompt: one copy-paste prompt for AI coding tools (Cursor, v0, Lovable, etc.) that references improving the UI/UX of THIS screen; be specific and actionable, not generic.`;

  let content: string;
  try {
    const completion = await openai.chat.completions.create({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Prototype URL (context only): ${url}\nAnalyze the screenshot.`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${base64}`,
                detail: "high",
              },
            },
          ],
        },
      ],
    });
    content = completion.choices[0]?.message?.content ?? "";
    if (!content) {
      throw new Error("Empty model response.");
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Model request failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  let analysis: z.infer<typeof analysisSchema>;
  try {
    const raw = stripJsonFence(content);
    analysis = analysisSchema.parse(JSON.parse(raw));
  } catch {
    return NextResponse.json(
      { error: "Model returned invalid JSON. Try again." },
      { status: 502 },
    );
  }

  return NextResponse.json(analysis);
}
