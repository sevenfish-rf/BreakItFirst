/**
 * Smoke test for the rate limiter and the provider URL guard (no API key).
 *
 * Calls the real route handlers, and real local HTTP servers for the network
 * checks, so a bypass at any layer shows up here.
 *
 * Run: npm run smoke:guards
 */

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import dns from "node:dns";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { POST as analyze } from "../src/app/api/analyze/route";
import { POST as models } from "../src/app/api/models/route";
import { callProvider, listProviderModels } from "../src/lib/provider-client";
import { assertSafeBaseUrl, isAllowedAddress } from "../src/lib/provider-network";
import { getClientIp } from "../src/lib/rate-limit";

const env = process.env as Record<string, string | undefined>;
const ok = (name: string) => console.log(`  ✓ ${name}`);

function post(path: string, body: unknown, headers: Record<string, string>) {
  return new Request(`http://app.test${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function countAllowed(
  handler: (r: Request) => Promise<Response>,
  headersFor: (i: number) => Record<string, string>,
  total: number,
) {
  let allowed = 0;
  for (let i = 0; i < total; i++) {
    // Invalid provider fields: consumes a slot, never starts a provider call
    const body = {
      idea: "A weekly pet sitting marketplace for neighbours in one city",
      category: "Marketplace",
    };
    const res = await handler(post("/api/x", body, headersFor(i)));
    if (res.status !== 429) allowed++;
  }
  return allowed;
}

async function rateLimit() {
  const ipOf = (xff: string) =>
    getClientIp(new Request("http://x", { headers: { "x-forwarded-for": xff } }));

  env.BIF_TRUSTED_PROXY_HOPS = "1";
  assert.equal(
    await countAllowed(analyze, () => ({
      "x-forwarded-for": "198.51.100.1",
      "x-session-id": randomUUID(),
    }), 30),
    8,
  );
  ok("30 requests, one IP, rotating session id → 8 allowed");

  assert.equal(
    await countAllowed(analyze, (i) => ({
      "x-forwarded-for": `9.9.9.${i}, 198.51.100.2`,
      "x-real-ip": `9.9.9.${i}`,
    }), 30),
    8,
  );
  ok("forged X-Forwarded-For prefix / X-Real-IP → still 8");

  assert.equal(
    await countAllowed(analyze, () => ({ "x-forwarded-for": "198.51.100.3" }), 3),
    3,
  );
  ok("another IP keeps its own quota");

  assert.equal(
    await countAllowed(models, () => ({
      "x-forwarded-for": "198.51.100.1",
      "x-session-id": randomUUID(),
    }), 60),
    40,
  );
  ok("models route: 60 requests → 40 allowed");

  assert.equal(ipOf("2001:db8:1:2::1"), ipOf("2001:db8:1:2:ffff::9"));
  assert.notEqual(ipOf("2001:db8:1:2::1"), ipOf("2001:db8:1:3::1"));
  assert.equal(ipOf("::ffff:1.2.3.4"), "1.2.3.4");
  assert.equal(ipOf("1.2.3.4:5678"), "1.2.3.4");
  assert.equal(ipOf("garbage"), ipOf("other garbage"));
  ok("IPv6 counted per /64; ports, mapped and invalid values normalized");

  env.BIF_TRUSTED_PROXY_HOPS = "2";
  assert.equal(ipOf("6.6.6.6, 1.2.3.4, 10.0.0.1"), "1.2.3.4");
  delete env.BIF_TRUSTED_PROXY_HOPS;
  assert.equal(
    await countAllowed(analyze, (i) => ({ "x-forwarded-for": `9.9.9.${i}` }), 30),
    8,
  );
  ok("no trusted proxy: header ignored, forged IPs → 8 allowed");
}

async function urlGuard() {
  const rejects = (url: string) =>
    assert.throws(() => assertSafeBaseUrl(url), { name: "ProviderUrlError" }, url);

  const local = [
    "http://127.0.0.1:11434/v1",
    "http://localhost:11434/v1",
    "http://[::1]:11434/v1",
    "http://192.168.1.10:8000/v1",
    "https://10.0.0.5/v1",
  ];
  const never = [
    "http://169.254.169.254/v1",
    "https://169.254.169.254/v1",
    "http://[::ffff:169.254.169.254]/v1",
    "http://[fe80::1]/v1",
    "http://100.100.100.200/v1",
    "http://example.com/v1",
    "ftp://example.com",
    "nonsense",
  ];

  env.BIF_ALLOW_PRIVATE_PROVIDERS = "1";
  for (const url of local) assert.equal(assertSafeBaseUrl(url), url);
  never.forEach(rejects);
  ok("private allowed: Ollama / LAN pass, metadata and plain http do not");

  env.BIF_ALLOW_PRIVATE_PROVIDERS = "0";
  for (const url of [
    ...local,
    ...never,
    "https://127.1/v1",
    "https://2130706433/v1",
    "https://0x7f000001/v1",
    "https://0.0.0.0/v1",
    "https://[::ffff:127.0.0.1]/v1",
    "https://[fd00::1]/v1",
    "https://[64:ff9b::7f00:1]/v1",
    "https://[2002:7f00:1::]/v1",
    "https://localhost./v1",
    "https://foo.localhost/v1",
  ]) rejects(url);
  for (const url of ["https://api.openai.com/v1", "https://8.8.8.8/v1", "https://[2606:4700::1111]/v1"])
    assert.equal(assertSafeBaseUrl(url), url);
  assert.equal(isAllowedAddress("not-an-ip"), false);
  ok("private blocked: loopback, LAN and encoded forms rejected, public passes");

  delete env.BIF_ALLOW_PRIVATE_PROVIDERS;
  const nodeEnv = env.NODE_ENV;
  env.NODE_ENV = "production";
  rejects(local[0]);
  env.NODE_ENV = "development";
  assert.equal(assertSafeBaseUrl(local[0]), local[0]);
  env.NODE_ENV = nodeEnv;
  ok("default: local providers work in dev, not in production");
}

async function network() {
  let hits = 0;
  const target = createServer((_req, res) => {
    hits++;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ data: [{ id: "llama3" }], choices: [{ message: { content: "ok" } }] }));
  });
  const redirector = createServer((_req, res) => {
    res.writeHead(307, { location: `${base(target)}/models` }).end();
  });
  const base = (s: typeof target) =>
    `http://127.0.0.1:${(s.address() as AddressInfo).port}/v1`;
  for (const s of [target, redirector])
    await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const port = (target.address() as AddressInfo).port;
  const messages = [{ role: "user" as const, content: "hi" }];
  const realLookup = dns.lookup;

  try {
    env.BIF_ALLOW_PRIVATE_PROVIDERS = "1";
    assert.deepEqual(
      await listProviderModels({ baseUrl: base(target), apiKey: "" }),
      [{ id: "llama3" }],
    );
    assert.equal(
      await callProvider({ baseUrl: base(target), apiKey: "", model: "m", messages }),
      "ok",
    );
    ok("local provider works end to end when allowed");

    hits = 0;
    await assert.rejects(
      listProviderModels({ baseUrl: base(redirector), apiKey: "" }),
      /redirect/,
    );
    await assert.rejects(
      callProvider({ baseUrl: base(redirector), apiKey: "", model: "m", messages }),
      /redirect/,
    );
    assert.equal(hits, 0);
    ok("redirects are refused, target never contacted");

    // A public-looking hostname whose DNS record points at loopback
    env.BIF_ALLOW_PRIVATE_PROVIDERS = "0";
    let lookups = 0;
    dns.lookup = ((_h: string, _o: unknown, cb: (...a: unknown[]) => void) => {
      lookups++;
      cb(null, [{ address: "127.0.0.1", family: 4 }]);
    }) as unknown as typeof dns.lookup;
    await assert.rejects(
      listProviderModels({ baseUrl: `https://rebind.example:${port}/v1`, apiKey: "" }),
      /Provider URL rejected: local and private/,
    );
    assert.ok(lookups > 0, "stub resolver was used");
    assert.equal(hits, 0);
    ok("hostname resolving to loopback is blocked at connect time");
  } finally {
    dns.lookup = realLookup;
    target.close();
    redirector.close();
  }
}

async function main() {
  console.info = () => undefined;
  console.warn = () => undefined;
  await rateLimit();
  await urlGuard();
  await network();
  console.log("\n✅ smoke-abuse-guards: all checks passed");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
