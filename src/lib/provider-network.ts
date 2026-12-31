/**
 * Outbound network policy for BYOK provider calls (SSRF guard).
 *
 * The provider URL comes from the browser but the request leaves from the
 * server, so an unrestricted URL lets a visitor reach the server's own network.
 * Three layers, because each one alone can be bypassed:
 *   1. `assertSafeBaseUrl`: scheme + literal IPs, before any request.
 *   2. `guardedLookup`: checks the address a hostname resolves to, and the
 *      socket connects to that same address (no DNS rebinding window).
 *   3. `providerFetch`: refuses redirects, which could point anywhere.
 *
 * Local providers (Ollama, vLLM, LiteLLM on localhost or LAN) are allowed
 * outside production, or when BIF_ALLOW_PRIVATE_PROVIDERS=1. Link-local and
 * cloud metadata addresses are never allowed.
 */
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch, type RequestInit, type Response } from "undici";
import { unmapIPv4 } from "@/lib/ip";

export class ProviderUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderUrlError";
  }
}

export function privateProvidersAllowed(): boolean {
  const flag = process.env.BIF_ALLOW_PRIVATE_PROVIDERS?.trim().toLowerCase();
  if (flag === "1" || flag === "true") return true;
  if (flag === "0" || flag === "false") return false;
  return process.env.NODE_ENV !== "production";
}

function blockList(v4: [string, number][], v6: [string, number][]): BlockList {
  const list = new BlockList();
  for (const [net, prefix] of v4) list.addSubnet(net, prefix, "ipv4");
  for (const [net, prefix] of v6) list.addSubnet(net, prefix, "ipv6");
  return list;
}

/** Link-local + cloud metadata: blocked even when private providers are allowed. */
const ALWAYS_BLOCKED = blockList(
  [
    ["169.254.0.0", 16],
    ["100.100.100.200", 32], // Alibaba Cloud metadata
  ],
  [
    ["fe80::", 10],
    ["fd00:ec2::254", 128], // AWS metadata over IPv6
  ],
);

/** IANA special-purpose IPv4 ranges: anything not on the public internet. */
const NON_PUBLIC_V4 = blockList(
  [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3],
  ],
  [],
);

/** IPv6 is allow-listed: only global unicast is public… */
const GLOBAL_V6 = blockList([], [["2000::", 3]]);
/** …minus ranges that tunnel to an embedded IPv4 or are documentation-only. */
const NON_PUBLIC_V6 = blockList(
  [],
  [
    ["2001::", 23],
    ["2001:db8::", 32],
    ["2002::", 16],
  ],
);

function isPublicAddress(ip: string): boolean {
  if (isIP(ip) === 4) return !NON_PUBLIC_V4.check(ip, "ipv4");
  return GLOBAL_V6.check(ip, "ipv6") && !NON_PUBLIC_V6.check(ip, "ipv6");
}

/** May the server open a connection to this address under the current policy? */
export function isAllowedAddress(address: string): boolean {
  const bare = address.split("%")[0]; // drop IPv6 zone id
  if (!isIP(bare)) return false;
  const ip = unmapIPv4(bare);
  if (ALWAYS_BLOCKED.check(ip, isIP(ip) === 4 ? "ipv4" : "ipv6")) return false;
  return privateProvidersAllowed() || isPublicAddress(ip);
}

function blockedMessage(): string {
  return privateProvidersAllowed()
    ? "this address is not allowed."
    : "local and private addresses are not allowed on this server. To use Ollama, run the app on your own computer with BIF_ALLOW_PRIVATE_PROVIDERS=1.";
}

/**
 * Normalize user-provided base URL to an OpenAI-compatible root
 * (…/v1), without a trailing slash.
 */
export function normalizeBaseUrl(raw: string): string {
  let url = raw.trim().replace(/\/+$/, "");
  url = url.replace(/\/chat\/completions$/i, "");
  url = url.replace(/\/responses$/i, "");
  url = url.replace(/\/models$/i, "");
  return url.replace(/\/+$/, "");
}

/**
 * First layer: reject what is visibly wrong in the URL itself. Hostnames that
 * resolve to a blocked address are caught later, by `guardedLookup`.
 */
export function assertSafeBaseUrl(raw: string): string {
  const normalized = normalizeBaseUrl(raw);
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new ProviderUrlError("Invalid provider base URL");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ProviderUrlError("Provider base URL must be http(s)");
  }

  // URL parsing already canonicalizes forms like 127.1, 0x7f000001, 2130706433
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const isLocalhost = /(^|\.)localhost\.?$/.test(host);
  const isLiteral = isIP(host) !== 0;

  if (
    (isLiteral && !isAllowedAddress(host)) ||
    (isLocalhost && !privateProvidersAllowed())
  ) {
    throw new ProviderUrlError(blockedMessage());
  }

  // Plain http would expose the API key, so only local / private targets get it
  if (
    parsed.protocol === "http:" &&
    !isLocalhost &&
    !(isLiteral && !isPublicAddress(unmapIPv4(host)))
  ) {
    throw new ProviderUrlError(
      "HTTP is only allowed for localhost / private LAN providers. Use https.",
    );
  }

  return normalized;
}

/** Second layer: resolve once, keep only allowed addresses, connect to those. */
const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const allowed = (addresses as LookupAddress[]).filter((a) =>
      isAllowedAddress(a.address),
    );
    if (allowed.length === 0) {
      return callback(new ProviderUrlError(blockedMessage()), "", 0);
    }
    if (options.all) return callback(null, allowed);
    callback(null, allowed[0].address, allowed[0].family);
  });
};

const agent = new Agent({ connect: { lookup: guardedLookup } });

/** The only way provider code may reach the network. */
export async function providerFetch(
  url: string,
  init: Pick<RequestInit, "method" | "headers" | "body" | "signal">,
): Promise<Response> {
  let res: Response;
  try {
    res = await undiciFetch(url, { ...init, redirect: "manual", dispatcher: agent });
  } catch (err) {
    // undici wraps connect errors as TypeError("fetch failed", { cause })
    const cause = err instanceof Error ? err.cause : undefined;
    throw cause instanceof ProviderUrlError ? cause : err;
  }
  if (res.status >= 300 && res.status < 400) {
    await res.body?.cancel();
    throw new ProviderUrlError(
      "the provider answered with a redirect, which is not followed. Use the final API URL.",
    );
  }
  return res;
}
