import { isIP } from "node:net";
import { supabaseAdmin } from "@/features/Supabase";
import { SIGNUP_EMAIL_MAX, SIGNUP_GENRES, SIGNUP_NAME_MAX } from "@/lib/signup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;
const TIMEOUT_MS = 5000;
const SUCCESS_MESSAGE = "You're on the list";

type SignupRow = {
  email: string;
  name: string;
  genres: string[];
  city_slug: string;
  source_page: string;
};

function reply(
  status: 200 | 400 | 405 | 500,
  message: string,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify({ message }), {
    status: status === 200 || status === 400 || status === 405 ? status : 500,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

const badRequest = (message = "Invalid request.") => reply(400, message);
const success = () => reply(200, SUCCESS_MESSAGE);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Resolve the visitor IP for Turnstile.
 *
 * Trust assumption: Apache is the only hop in front of Node, the origin is
 * locked to Cloudflare, and Apache writes the real client IP as the last
 * X-Forwarded-For hop after mod_remoteip consumes CF-Connecting-IP. Revisit
 * this if the proxy chain changes. Earlier X-Forwarded-For entries are
 * client-controlled and must not be used.
 */
function getClientIp(headers: Headers): string | null {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp && isIP(cfIp)) return cfIp;

  const forwarded = headers.get("x-forwarded-for");
  if (!forwarded) return null;
  const hops = forwarded.split(",");
  const lastHop = hops[hops.length - 1]?.trim() ?? "";
  if (lastHop && isIP(lastHop)) return lastHop;
  return null;
}

async function readLimitedBody(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function verifyTurnstile(token: unknown, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.error("[signup] turnstile configuration missing");
    return false;
  }
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return false;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret,
          response: token,
          remoteip: ip,
        }).toString(),
        cache: "no-store",
        signal: controller.signal,
      }
    );
    if (!response.ok) {
      console.error(
        "[signup] turnstile failed count=1 status=" + String(response.status)
      );
      return false;
    }
    const result: unknown = await response.json();
    if (isRecord(result) && result.success === true) return true;
    const rawCodes =
      isRecord(result) && Array.isArray(result["error-codes"])
        ? result["error-codes"]
        : [];
    const codes = rawCodes
      .filter((code): code is string => typeof code === "string")
      .join(",");
    console.error("[signup] turnstile failed count=1 codes=" + codes);
    return false;
  } catch {
    if (controller.signal.aborted) {
      console.error("[signup] turnstile failed count=1 timeout");
    }
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const length = (value: string): number => Array.from(value).length;

/** Mirrors the CHECK constraints in the signups migration. */
function validateFields(body: Record<string, unknown>): SignupRow | null {
  const {
    email,
    name,
    genres,
    city_slug: citySlug,
    source_page: sourcePage,
  } = body;
  if (
    typeof email !== "string" ||
    typeof name !== "string" ||
    !Array.isArray(genres) ||
    typeof citySlug !== "string" ||
    typeof sourcePage !== "string"
  ) {
    return null;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = name.trim();
  if (
    length(normalizedEmail) < 3 ||
    length(normalizedEmail) > SIGNUP_EMAIL_MAX ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)
  ) {
    return null;
  }
  if (
    length(normalizedName) < 1 ||
    length(normalizedName) > SIGNUP_NAME_MAX ||
    normalizedName.includes("\u0000")
  ) {
    return null;
  }

  const allowed: readonly string[] = SIGNUP_GENRES;
  if (
    genres.length > 10 ||
    !genres.every(
      (genre: unknown): genre is string =>
        typeof genre === "string" && allowed.includes(genre)
    )
  ) {
    return null;
  }
  if (!/^[a-z0-9][a-z0-9.-]{0,79}$/.test(citySlug)) return null;
  if (length(sourcePage) > 200 || !/^\/[A-Za-z0-9/._-]*$/.test(sourcePage)) {
    return null;
  }

  return {
    email: normalizedEmail,
    name: normalizedName,
    genres,
    city_slug: citySlug,
    source_page: sourcePage,
  };
}

async function handlePost(request: Request): Promise<Response> {
  // 1. Size and content type, before parsing.
  const contentType = (request.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") return badRequest();

  const contentLength = request.headers.get("content-length");
  if (
    contentLength !== null &&
    (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_BODY_BYTES)
  ) {
    return badRequest();
  }

  let text: string | null;
  try {
    text = await readLimitedBody(request);
  } catch {
    return badRequest();
  }
  if (text === null) return badRequest();

  // 2. Parse JSON, then honeypot.
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return badRequest();
  }
  if (!isRecord(parsed)) return badRequest();

  if (
    parsed.website !== undefined &&
    parsed.website !== null &&
    parsed.website !== ""
  ) {
    console.info("[signup] honeypot count=1");
    return success();
  }

  // 3. Client IP from CF-Connecting-IP, else Apache's last X-Forwarded-For hop.
  const ip = getClientIp(request.headers);
  if (!ip) {
    console.error("[signup] missing client ip count=1");
    return badRequest();
  }

  // 4. Turnstile.
  if (!(await verifyTurnstile(parsed.turnstileToken, ip))) {
    return badRequest("Verification failed. Please try again.");
  }

  // 5. Fields.
  const row = validateFields(parsed);
  if (!row) return badRequest("Please check your name, email and genres.");

  // 6. One write, no prior read.
  if (!supabaseAdmin) {
    console.error("[signup] database configuration missing");
    return reply(500, "Something went wrong. Please try again.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const { data, error } = await supabaseAdmin
      .from("signups")
      .upsert(row, { onConflict: "email", ignoreDuplicates: true })
      .select("id")
      .abortSignal(controller.signal);

    if (error) {
      const code =
        typeof error.code === "string" && /^[A-Z0-9]{1,10}$/.test(error.code)
          ? error.code
          : "unknown";
      console.error(
        controller.signal.aborted
          ? "[signup] insert timeout count=1"
          : "[signup] insert failed count=1 code=" + code
      );
      return reply(500, "Something went wrong. Please try again.");
    }

    const created = Array.isArray(data) && data.length > 0;
    console.info(
      created
        ? "[signup] created=1 duplicate=0"
        : "[signup] created=0 duplicate=1"
    );
    return success();
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    return await handlePost(request);
  } catch {
    console.error("[signup] unexpected error count=1");
    return reply(500, "Something went wrong. Please try again.");
  }
}

function methodNotAllowed(): Response {
  return reply(405, "Method not allowed.", { Allow: "POST" });
}

function headNotAllowed(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: "POST", "Cache-Control": "no-store" },
  });
}

export {
  methodNotAllowed as GET,
  headNotAllowed as HEAD,
  methodNotAllowed as PUT,
  methodNotAllowed as PATCH,
  methodNotAllowed as DELETE,
  methodNotAllowed as OPTIONS,
};
