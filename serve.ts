// serve.ts — a tiny static server for playing Aurora Wing Sortie locally.
// Run `node serve.ts`, then open the address it prints. It serves only the
// game/ folder beside this file and refuses anything that climbs out of it.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const port = 8080;

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const filePath = normalize(join(gameRoot, path));
    if (!filePath.startsWith(gameRoot)) {
      response.writeHead(403, { 'content-type': 'text/plain' });
      response.end('That path leaves the airfield.');
      return;
    }
    const body = await readFile(filePath);
    response.writeHead(200, {
      'content-type': contentTypes[extname(filePath)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('Nothing parked at that address.');
  }
});

server.listen(port, () => {
  console.log(`Aurora Wing Sortie is on the strip at http://localhost:${port}`);
});
