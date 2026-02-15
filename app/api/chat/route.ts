import OpenAI from "openai";
import { NextResponse } from "next/server";

type IncomingMessage = {
  role: "user" | "brain";
  content: string;
};

type Signal = {
  topic: string;
  winner: string;
};

type ChatPayload = {
  username?: string;
  strongestSlang?: string;
  signals?: Signal[];
  messages?: IncomingMessage[];
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing OPENAI_API_KEY in server environment" },
      { status: 500 }
    );
  }

  let body: ChatPayload;
  try {
    body = (await request.json()) as ChatPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const username = body.username?.trim() || "anon";
  const strongestSlang = body.strongestSlang?.trim();
  const signals = Array.isArray(body.signals) ? body.signals.slice(0, 5) : [];
  const messages = Array.isArray(body.messages)
    ? body.messages
        .filter((message) => typeof message?.content === "string" && message.content.trim().length > 0)
        .slice(-16)
    : [];

  const signalBlock =
    signals.length > 0
      ? signals.map((signal) => `- ${signal.topic}: ${signal.winner}`).join("\n")
      : "- No active signals";

  const contextPrompt = [
    `Community signals:\n${signalBlock}`,
    `Top slang: ${strongestSlang || "none"}`,
    `Current user: ${username}`
  ].join("\n\n");

  const prompt = [
    "You are The Brain, a community-trained crypto AI persona.",
    "Keep replies concise, internet-native, and slightly edgy but not toxic.",
    "Avoid financial advice and illegal guidance.",
    "",
    contextPrompt
  ].join("\n");

  const client = new OpenAI({ apiKey });

  try {
    const response = await client.chat.completions.create({
      model: "gpt-5-nano",
      max_completion_tokens: 220,
      messages: [
        { role: "developer", content: prompt },
        ...messages.map((m) => ({
          role: (m.role === "brain" ? "assistant" : "user") as "assistant" | "user",
          content: m.content
        }))
      ]
    });

    const message = response.choices?.[0]?.message;
    const reply = message?.content?.trim() || message?.refusal?.trim();

    if (!reply) {
      return NextResponse.json(
        { error: "Model returned no text output. Try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      "message" in error
    ) {
      const status = typeof error.status === "number" ? error.status : 502;
      const message = typeof error.message === "string" ? error.message : "OpenAI request failed";
      return NextResponse.json({ error: `OpenAI request failed (${status}): ${message}` }, { status });
    }

    const message = error instanceof Error ? error.message : "OpenAI request failed";
    return NextResponse.json({ error: `OpenAI request failed: ${message}` }, { status: 502 });
  }
}
