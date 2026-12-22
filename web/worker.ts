// Worker Cloudflare: menyajikan situs statis (dist/) dan menjalankan /api/*.
// Handler di api/ ditulis dengan gaya (req, res) Node, jadi dibungkus shim kecil.
import react from "./api/react";
import tts from "./api/tts";
import submit from "./api/submit";
import orders from "./api/orders";
import newsletter from "./api/newsletter";

type Handler = (req: any, res: any) => unknown;
const ROUTES: Record<string, Handler> = { react, tts, submit, orders, newsletter };

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  [key: string]: unknown;
}

async function runNodeStyle(handler: Handler, request: Request): Promise<Response> {
  const text = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
  const headers = new Headers();
  let status = 200;
  let body: BodyInit | null = null;
  const req = {
    method: request.method,
    url: new URL(request.url).pathname + new URL(request.url).search,
    headers: Object.fromEntries(request.headers),
    query: Object.fromEntries(new URL(request.url).searchParams),
    body: text,
  };
  const res = {
    setHeader(k: string, v: string) { headers.set(k, String(v)); return res; },
    status(c: number) { status = c; return res; },
    json(o: unknown) { headers.set("content-type", "application/json"); body = JSON.stringify(o); return res; },
    send(b: BodyInit) { body = b; return res; },
    end(b?: BodyInit) { if (b !== undefined) body = b; return res; },
  };
  await handler(req, res);
  return new Response(body, { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    for (const [k, v] of Object.entries(env)) if (typeof v === "string") process.env[k] = v;
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/([a-z]+)\/?$/);
    if (m && ROUTES[m[1]]) return runNodeStyle(ROUTES[m[1]], request);
    if (url.pathname.startsWith("/api/")) return Response.json({ error: "Not found" }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
