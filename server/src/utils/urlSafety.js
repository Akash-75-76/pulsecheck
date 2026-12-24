import dnsCallback from "node:dns";
import dns from "node:dns/promises";
import net from "node:net";

const IPV4_BLOCKED_RANGES = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

function ipv4ToInt(ip) {
  const parts = ip.split(".").map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inRange(intIp, base, maskBits) {
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (intIp & mask) === (ipv4ToInt(base) & mask);
}

export function isBlockedIPv4(ip) {
  const intIp = ipv4ToInt(ip);
  return IPV4_BLOCKED_RANGES.some(([base, bits]) => inRange(intIp, base, bits));
}

function hexPairToIPv4(hi, lo) {
  const hiNum = parseInt(hi, 16);
  const loNum = parseInt(lo, 16);
  return `${(hiNum >> 8) & 0xff}.${hiNum & 0xff}.${(loNum >> 8) & 0xff}.${loNum & 0xff}`;
}

export function isBlockedIPv6(ip) {
  const lower = ip.toLowerCase();

  if (lower === "::1" || lower === "::") return true;

  const mappedDotted = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDotted) return isBlockedIPv4(mappedDotted[1]);

  const mappedHex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mappedHex) return isBlockedIPv4(hexPairToIPv4(mappedHex[1], mappedHex[2]));

  const compatibleDotted = lower.match(/^::(\d+\.\d+\.\d+\.\d+)$/);
  if (compatibleDotted) return isBlockedIPv4(compatibleDotted[1]);

  const compatibleHex = lower.match(/^::([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (compatibleHex) return isBlockedIPv4(hexPairToIPv4(compatibleHex[1], compatibleHex[2]));

  // Addresses that carry an IPv4 address inside them, or tunnel to one.
  if (/^2002:/.test(lower)) return true; // 6to4 2002::/16
  if (/^2001:0{0,4}:/.test(lower)) return true; // Teredo 2001::/32
  if (/^64:ff9b:/.test(lower)) return true; // NAT64

  if (/^ff/.test(lower)) return true; // multicast ff00::/8
  if (/^f[cd]/.test(lower)) return true; // unique local fc00::/7
  if (/^fe[89ab]/.test(lower)) return true; // link-local fe80::/10

  return false;
}

function isAllowPrivateUrls() {
  return process.env.ALLOW_PRIVATE_URLS === "true" && process.env.NODE_ENV !== "production";
}

function stripBrackets(hostname) {
  return hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1)
    : hostname;
}

export async function isUrlSafe(urlString, { lookup = dns.lookup } = {}) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return { safe: false, reason: "Invalid URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { safe: false, reason: "URL must start with http:// or https://" };
  }

  if (parsed.username || parsed.password) {
    return { safe: false, reason: "URL must not contain a username or password" };
  }

  if (isAllowPrivateUrls()) {
    return { safe: true };
  }

  const bareHost = stripBrackets(parsed.hostname);
  const literalFamily = net.isIP(bareHost);

  if (literalFamily === 4) {
    if (isBlockedIPv4(bareHost)) {
      return { safe: false, reason: "URL resolves to a private or reserved address" };
    }
    return { safe: true };
  }

  if (literalFamily === 6) {
    if (isBlockedIPv6(bareHost)) {
      return { safe: false, reason: "URL resolves to a private or reserved address" };
    }
    return { safe: true };
  }

  let addresses;
  try {
    addresses = await lookup(bareHost, { all: true, verbatim: true });
  } catch {
    return { safe: true };
  }

  if (addresses.some(isBlocked)) {
    return { safe: false, reason: "URL resolves to a private or reserved address" };
  }

  return { safe: true };
}

function isBlocked({ address, family }) {
  return family === 6 ? isBlockedIPv6(address) : isBlockedIPv4(address);
}

// Given to http.get as its own DNS lookup. isUrlSafe looks at a name first, but
// the name could point somewhere else a moment later (DNS rebinding). This runs
// at the moment of connecting, so the address that is checked is the address used.
export function safeLookup(hostname, options, callback) {
  dnsCallback.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (!isAllowPrivateUrls() && addresses.some(isBlocked)) {
      return callback(new Error("URL resolves to a private or reserved address"));
    }
    if (options.all) return callback(null, addresses);
    return callback(null, addresses[0].address, addresses[0].family);
  });
}
