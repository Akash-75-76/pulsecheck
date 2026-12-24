import http from "node:http";
import https from "node:https";
import { isUrlSafe, safeLookup } from "../utils/urlSafety.js";

const DEFAULT_TIMEOUT_MS = 10_000;

const REQUEST_OPTIONS = {
  // Many APIs refuse requests that don't say who is calling.
  headers: { "User-Agent": "PulseCheck/1.0 (+https://github.com/Akash-75-76/pulsecheck)" },
  // Looks the name up once and connects to exactly the address it approved.
  lookup: safeLookup,
  // A new connection each time, so a check always measures the whole trip.
  agent: false,
};

export async function runCheck(url, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const overallStart = Date.now();
  let activeReq = null;
  let timer;
  let timedOut = false;

  const work = (async () => {
    try {
      const safety = await isUrlSafe(url);
      if (timedOut) return; // the deadline already fired while this was resolving; never start the request
      if (!safety.safe) {
        return {
          ok: false,
          statusCode: null,
          responseTimeMs: 0,
          error: safety.reason,
        };
      }

      const protocol = new URL(url).protocol;
      const client = protocol === "https:" ? https : http;
      const startedAt = Date.now();

      return await new Promise((resolve) => {
        const req = client.get(url, REQUEST_OPTIONS, (res) => {
          const statusCode = res.statusCode;
          res.destroy();
          res.on("error", () => {});
          const ok = statusCode >= 200 && statusCode < 400;
          resolve({
            ok,
            statusCode,
            responseTimeMs: Date.now() - startedAt,
            error: ok ? null : `Unexpected status code ${statusCode}`,
          });
        });

        activeReq = req;

        req.on("error", (err) => {
          resolve({
            ok: false,
            statusCode: null,
            responseTimeMs: Date.now() - startedAt,
            error: err.message,
          });
        });
      });
    } catch (err) {
      return {
        ok: false,
        statusCode: null,
        responseTimeMs: 0,
        error: err.message,
      };
    }
  })();

  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      timedOut = true;
      if (activeReq) {
        activeReq.destroy(new Error("Request timed out"));
      }
      resolve({
        ok: false,
        statusCode: null,
        responseTimeMs: Date.now() - overallStart,
        error: "Request timed out",
      });
    }, timeoutMs);
  });

  const result = await Promise.race([work, timeout]);
  clearTimeout(timer);
  return result;
}
