import http from "node:http";

const PORT = 4000;
let healthy = true;

const server = http.createServer((req, res) => {
  if (req.url === "/toggle") {
    healthy = !healthy;
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end(`Demo target is now ${healthy ? "healthy" : "failing"}\n`);
    return;
  }

  if (healthy) {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("OK\n");
  } else {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Simulated failure\n");
  }
});

server.listen(PORT, () => {
  console.log(`Demo target running at http://localhost:${PORT} (currently healthy)`);
  console.log(`Toggle with: GET http://localhost:${PORT}/toggle`);
});
