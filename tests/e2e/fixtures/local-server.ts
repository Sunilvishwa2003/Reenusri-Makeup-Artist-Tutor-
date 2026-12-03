import { createServer } from "node:http";
import { once } from "node:events";

export async function startLocalFixture() {
  const server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end("<!doctype html><title>Playwright diagnostic</title><main><h1>Browser diagnostic ready</h1></main>");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Diagnostic server has no TCP address.");
  return { url: `http://127.0.0.1:${address.port}`, stop: () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())) };
}
