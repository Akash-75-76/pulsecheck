import { describe, it, expect } from "vitest";
import { isUrlSafe, isBlockedIPv6, safeLookup } from "../src/utils/urlSafety.js";

function rejectingLookup() {
  return async () => {
    const err = new Error("not found");
    err.code = "ENOTFOUND";
    throw err;
  };
}

function resolvingLookup(address, family = 4) {
  return async () => [{ address, family }];
}

describe("isUrlSafe — blocked addresses", () => {
  it("blocks localhost", async () => {
    const result = await isUrlSafe("http://localhost");
    expect(result.safe).toBe(false);
  });

  it("blocks 127.0.0.1", async () => {
    const result = await isUrlSafe("http://127.0.0.1");
    expect(result.safe).toBe(false);
  });

  it("blocks a 10.x private address", async () => {
    const result = await isUrlSafe("http://10.0.0.5");
    expect(result.safe).toBe(false);
  });

  it("blocks a 192.168.x private address", async () => {
    const result = await isUrlSafe("http://192.168.1.50");
    expect(result.safe).toBe(false);
  });

  it("blocks the cloud metadata address 169.254.169.254", async () => {
    const result = await isUrlSafe("http://169.254.169.254");
    expect(result.safe).toBe(false);
  });

  it("blocks ::1", async () => {
    const result = await isUrlSafe("http://[::1]");
    expect(result.safe).toBe(false);
  });

  it("blocks a non-http(s) protocol", async () => {
    const result = await isUrlSafe("ftp://example.com");
    expect(result.safe).toBe(false);
  });

  it("blocks an IPv4-mapped IPv6 address", async () => {
    const result = await isUrlSafe("http://[::ffff:127.0.0.1]");
    expect(result.safe).toBe(false);
  });

  it("blocks the deprecated IPv4-compatible IPv6 address", async () => {
    const result = await isUrlSafe("http://[::127.0.0.1]");
    expect(result.safe).toBe(false);
  });

  it("blocks a URL with a username or password", async () => {
    const result = await isUrlSafe("http://user:pass@example.com");
    expect(result.safe).toBe(false);
  });

  it("blocks a bracketed IPv6 literal without ever consulting DNS", async () => {
    const result = await isUrlSafe("http://[::1]", { lookup: rejectingLookup() });
    expect(result.safe).toBe(false);
  });
});

describe("isUrlSafe — allowed addresses", () => {
  it("allows a normal public URL (via an injected resolver, no live DNS)", async () => {
    const result = await isUrlSafe("http://public.example.com", {
      lookup: resolvingLookup("8.8.8.8", 4),
    });
    expect(result.safe).toBe(true);
  });

  it("allows a hostname that does not resolve", async () => {
    const result = await isUrlSafe("http://this-does-not-exist.invalid", {
      lookup: rejectingLookup(),
    });
    expect(result.safe).toBe(true);
  });
});

describe("isUrlSafe — ALLOW_PRIVATE_URLS", () => {
  it("allows a private address when ALLOW_PRIVATE_URLS=true and not in production", async () => {
    const originalAllow = process.env.ALLOW_PRIVATE_URLS;
    const originalEnv = process.env.NODE_ENV;
    process.env.ALLOW_PRIVATE_URLS = "true";
    process.env.NODE_ENV = "development";

    try {
      const result = await isUrlSafe("http://127.0.0.1");
      expect(result.safe).toBe(true);
    } finally {
      process.env.ALLOW_PRIVATE_URLS = originalAllow;
      process.env.NODE_ENV = originalEnv;
    }
  });

  it("ignores ALLOW_PRIVATE_URLS=true when NODE_ENV=production", async () => {
    const originalAllow = process.env.ALLOW_PRIVATE_URLS;
    const originalEnv = process.env.NODE_ENV;
    process.env.ALLOW_PRIVATE_URLS = "true";
    process.env.NODE_ENV = "production";

    try {
      const result = await isUrlSafe("http://127.0.0.1");
      expect(result.safe).toBe(false);
    } finally {
      process.env.ALLOW_PRIVATE_URLS = originalAllow;
      process.env.NODE_ENV = originalEnv;
    }
  });
});

describe("addresses that hide another address", () => {
  it.each(["2002:7f00:1::", "2001:0:4136:e378::1", "2001::1", "64:ff9b::7f00:1", "ff02::1"])("blocks %s", (ip) => {
    expect(isBlockedIPv6(ip)).toBe(true);
  });

  it.each(["2001:4860:4860::8888", "2606:4700:4700::1111"])("allows %s", (ip) => {
    expect(isBlockedIPv6(ip)).toBe(false);
  });
});

describe("safeLookup", () => {
  const lookup = (host, options) =>
    new Promise((resolve) => safeLookup(host, options, (err, ...rest) => resolve([err, ...rest])));

  it("refuses to connect when the name points to this machine", async () => {
    const [err] = await lookup("localhost", { all: true });
    expect(err.message).toMatch(/private or reserved/);
  });
});
