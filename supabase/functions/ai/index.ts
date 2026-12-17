// CoachBuddy: funzione "ai" su Supabase.
// Riceve un testo (ed eventualmente fino a 4 foto) dall'app e lo passa a Claude.
// La chiave ANTHROPIC_API_KEY si imposta nei "Secrets" delle Edge Functions
// di Supabase: non sta mai nel sito né su GitHub.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

// risponde solo a chi è entrato nell'app con un codice personale valido
async function isMember(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return false;
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await sb.rpc("cb_me");
  return !error && Array.isArray(data) && data.length > 0;
}

const MODEL = "claude-opus-5-5";
const MAX_PROMPT_CHARS = 30000;
const MAX_IMAGES = 4;
const MAX_IMAGE_B64 = 3_000_000; // circa 2,2 MB per foto
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// siti da cui l'app può chiamare questa funzione
const ALLOWED_ORIGINS = [
  /^https:\/\/baggatslover\.github\.io$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

function cors(origin: string | null): Record<string, string> {
  const ok = origin && ALLOWED_ORIGINS.some((r) => r.test(origin));
  return {
    ...(ok ? { "Access-Control-Allow-Origin": origin! } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function reply(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return reply(405, { code: "method_not_allowed" }, origin);
  if (origin && !ALLOWED_ORIGINS.some((r) => r.test(origin))) {
    return reply(403, { code: "origin_not_allowed" }, origin);
  }

  let body: { ping?: boolean; prompt?: unknown; quick?: boolean; images?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply(400, { code: "invalid_argument" }, origin);
  }

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (body.ping) return reply(200, { ok: !!apiKey, images: true }, origin);
  if (!apiKey) return reply(503, { code: "not_configured" }, origin);
  if (!(await isMember(req))) return reply(401, { code: "not_member" }, origin);

  const prompt = typeof body.prompt === "string" ? body.prompt : "";
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) return reply(400, { code: "invalid_argument" }, origin);

  const images = Array.isArray(body.images) ? body.images : [];
  if (images.length > MAX_IMAGES) return reply(400, { code: "invalid_argument" }, origin);
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const im of images) {
    const media_type = im && typeof im.media_type === "string" ? im.media_type : "";
    const data = im && typeof im.data === "string" ? im.data : "";
    if (!IMAGE_TYPES.includes(media_type) || !data || data.length > MAX_IMAGE_B64) {
      return reply(400, { code: "invalid_argument" }, origin);
    }
    content.push({
      type: "image",
      source: { type: "base64", media_type: media_type as "image/jpeg", data },
    });
  }
  content.push({ type: "text", text: prompt });

  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: body.quick ? "low" : "medium" },
      messages: [{ role: "user", content }],
    });
    if (response.stop_reason === "refusal") return reply(422, { code: "refused" }, origin);
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return reply(200, { text }, origin);
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return reply(429, { code: "rate_limited" }, origin);
    if (error instanceof Anthropic.AuthenticationError) return reply(503, { code: "not_configured" }, origin);
    if (error instanceof Anthropic.BadRequestError) {
      console.error("Richiesta non valida:", error.message);
      return reply(400, { code: "invalid_argument" }, origin);
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`Errore API ${error.status}:`, error.message);
      return reply(502, { code: "upstream_error" }, origin);
    }
    console.error(error);
    return reply(500, { code: "internal" }, origin);
  }
});
