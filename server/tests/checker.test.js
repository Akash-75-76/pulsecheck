import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";
import { runCheck } from "../src/services/checker.js";
import * as urlSafety from "../src/utils/urlSafety.js";

function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

function closeServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

describe("runCheck", () => {
  const originalAllowPrivate = process.env.ALLOW_PRIVATE_URLS;

  beforeAll(() => {
    process.env.ALLOW_PRIVATE_URLS = "true";
  });

  afterAll(() => {
    if (originalAllowPrivate === undefined) {
      delete process.env.ALLOW_PRIVATE_URLS;
    } else {
      process.env.ALLOW_PRIVATE_URLS = originalAllowPrivate;
    }
  });

  it("treats a 200 response as up and measures response time", async () => {
    const { server, url } = await startServer((req, res) => {
      res.writeHead(200);
      res.end("ok");
    });

    const result = await runCheck(url);
    await closeServer(server);

    expect(result.ok).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(result.responseTimeMs).toBeGreaterThanOrEqual(0);
    expect(result.error).toBeNull();
  });

  it("treats a 3xx response as up and does not follow the redirect", async () => {
    let redirectTargetHit = false;
    const { server: targetServer, url: targetUrl } = await startServer((req, res) => {
      redirectTargetHit = true;
      res.writeHead(200);
      res.end("should not be reached");
    });

    const { server, url } = await startServer((req, res) => {
      res.writeHead(302, { Location: targetUrl });
      res.end();
    });

    const result = await runCheck(url);
    await closeServer(server);
    await closeServer(targetServer);

    expect(result.ok).toBe(true);
    expect(result.statusCode).toBe(302);
    expect(redirectTargetHit).toBe(false);
  });

  it("treats a 500 response as a failure", async () => {
    const { server, url } = await startServer((req, res) => {
      res.writeHead(500);
      res.end("error");
    });

    const result = await runCheck(url);
    await closeServer(server);

    expect(result.ok).toBe(false);
    expect(result.statusCode).toBe(500);
  });

  it("treats a timeout as a failure without crashing", async () => {
    const { server, url } = await startServer(() => {
      // never respond
    });

    const result = await runCheck(url, { timeoutMs: 50 });
    await closeServer(server);

    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toBeTypeOf("string");
  });

  it("treats a network error (closed port) as a failure without crashing", async () => {
    const { server } = await startServer((req, res) => res.end());
    const { port } = server.address();
    await closeServer(server);

    const result = await runCheck(`http://127.0.0.1:${port}`);

    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toBeTypeOf("string");
  });

  it("checks an uppercase HTTPS URL using the https client, not http", async () => {
    const { server, url } = await startServer((req, res) => {
      res.writeHead(200);
      res.end("ok");
    });
    const upperCaseUrl = url.replace(/^http:/, "HTTPS:");

    const result = await runCheck(upperCaseUrl, { timeoutMs: 1000 });
    await closeServer(server);

    expect(result.error).not.toMatch(/protocol .* not supported/i);
  });

  it("enforces a hard total timeout even when the server trickles header bytes without ever completing them", async () => {
    const { server, url } = await startServer((req, res) => {
      const socket = res.socket;
      const headerBytes = Array.from("HTTP/1.1 200 OK\r\n");
      let i = 0;
      const interval = setInterval(() => {
        if (i < headerBytes.length) {
          socket.write(headerBytes[i]);
          i++;
        }
        // deliberately never send the blank line that ends the headers
      }, 100);
      req.on("close", () => clearInterval(interval));
      socket.on("close", () => clearInterval(interval));
    });

    const start = Date.now();
    const result = await runCheck(url, { timeoutMs: 300 });
    const elapsed = Date.now() - start;
    await closeServer(server);

    expect(result.ok).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  it("closes the connection once the status code is known, instead of continuing to read the body", async () => {
    let serverSawClose = false;
    let closedAt = null;

    const { server, url } = await startServer((req, res) => {
      res.writeHead(200);
      const chunk = "x".repeat(64 * 1024);
      const interval = setInterval(() => res.write(chunk), 5);
      res.on("close", () => {
        serverSawClose = true;
        closedAt = Date.now();
        clearInterval(interval);
      });
    });

    const result = await runCheck(url, { timeoutMs: 2000 });
    const returnedAt = Date.now();

    await new Promise((resolve) => setTimeout(resolve, 500));
    server.closeAllConnections();
    await closeServer(server);

    expect(result.ok).toBe(true);
    expect(serverSawClose).toBe(true);
    expect(closedAt - returnedAt).toBeLessThan(500);
  });

  it("stops before starting the HTTP request if the deadline fires during the isUrlSafe lookup", async () => {
    let serverSawRequest = false;
    const { server, url } = await startServer((req, res) => {
      serverSawRequest = true;
      res.writeHead(200);
      res.end("should not be reached");
    });

    const spy = vi
      .spyOn(urlSafety, "isUrlSafe")
      .mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve({ safe: true }), 500)));

    const result = await runCheck(url, { timeoutMs: 50 });
    // Let the slow isUrlSafe actually resolve before checking the server never saw a request.
    await new Promise((resolve) => setTimeout(resolve, 600));
    await closeServer(server);
    spy.mockRestore();

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/timed out/i);
    expect(serverSawRequest).toBe(false);
  });

  it("blocks an unsafe URL before ever reaching the server", async () => {
    const { server, url } = await startServer((req, res) => {
      res.writeHead(200);
      res.end("should not be reached if blocked");
    });

    const originalAllow = process.env.ALLOW_PRIVATE_URLS;
    delete process.env.ALLOW_PRIVATE_URLS;

    const result = await runCheck(url);

    process.env.ALLOW_PRIVATE_URLS = originalAllow;
    await closeServer(server);

    expect(result.ok).toBe(false);
    expect(result.statusCode).toBeNull();
    expect(result.error).toMatch(/private or reserved/i);
  });
});
