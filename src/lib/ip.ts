import { isIP } from "node:net";

/** The 8 hex groups of an IPv6 address. Caller guarantees `isIP(ip) === 6`. */
export function ipv6Groups(ip: string): string[] {
  const [head, tail] = new URL(`http://[${ip}]`).hostname
    .slice(1, -1)
    .split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = Array<string>(8 - left.length - right.length).fill("0");
  return [...left, ...zeros, ...right];
}

/** Unwrap an IPv4-mapped IPv6 address (::ffff:a.b.c.d); others pass through. */
export function unmapIPv4(ip: string): string {
  if (isIP(ip) !== 6) return ip;
  const groups = ipv6Groups(ip);
  if (groups.slice(0, 6).join(":") !== "0:0:0:0:0:ffff") return ip;
  const [hi, lo] = groups.slice(6).map((g) => parseInt(g, 16));
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join(".");
}
