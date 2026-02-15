import { NextResponse } from "next/server";

const TABLE = "brain_states";
const MAX_ENTRIES = 240;
const MAX_MESSAGES = 160;

type PersistPayload = {
  username?: string;
  polls?: unknown;
  entries?: unknown;
  messages?: unknown;
};

function getSupabaseConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  return { supabaseUrl, serviceRoleKey };
}

function getUsername(value: string | null | undefined) {
  return value?.trim() || "";
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

async function safeJson(response: Response) {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function asErrorMessage(value: unknown) {
  if (typeof value === "string" && value.trim()) return value;
  return "Supabase request failed";
}

export async function GET(request: Request) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const username = getUsername(searchParams.get("username"));
  if (!username) {
    return NextResponse.json({ error: "username is required" }, { status: 400 });
  }

  const endpoint =
    `${config.supabaseUrl}/rest/v1/${TABLE}` +
    `?username=eq.${encodeURIComponent(username)}` +
    "&select=username,polls,entries,messages,updated_at" +
    "&limit=1";

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`
    }
  });

  const data = await safeJson(response);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data
        ? asErrorMessage((data as Record<string, unknown>).message)
        : "Supabase read failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const row = Array.isArray(data) && data.length > 0 ? data[0] : null;

  if (!row || typeof row !== "object") {
    return NextResponse.json({ state: null });
  }

  const obj = row as Record<string, unknown>;

  return NextResponse.json({
    state: {
      polls: asArray(obj.polls),
      entries: asArray(obj.entries).slice(0, MAX_ENTRIES),
      messages: asArray(obj.messages).slice(-MAX_MESSAGES),
      updatedAt: typeof obj.updated_at === "string" ? obj.updated_at : null
    }
  });
}

export async function POST(request: Request) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" },
      { status: 500 }
    );
  }

  let body: PersistPayload;
  try {
    body = (await request.json()) as PersistPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const username = getUsername(body.username);
  if (!username) {
    return NextResponse.json({ error: "username is required" }, { status: 400 });
  }

  const row = {
    username,
    polls: asArray(body.polls),
    entries: asArray(body.entries).slice(0, MAX_ENTRIES),
    messages: asArray(body.messages).slice(-MAX_MESSAGES)
  };

  const endpoint = `${config.supabaseUrl}/rest/v1/${TABLE}?on_conflict=username`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`
    },
    body: JSON.stringify([row])
  });

  const data = await safeJson(response);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data
        ? asErrorMessage((data as Record<string, unknown>).message)
        : "Supabase write failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
