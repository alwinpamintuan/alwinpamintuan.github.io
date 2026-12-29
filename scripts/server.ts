import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import type { AddressInfo } from 'node:net';
import { siteBase } from '../src/lib/urls.ts';

export const testPort = 4322;

/** Local artifact server used by exports and audits, never deployed. */
export async function serveDist(port = 0, directory = 'dist') {
  const root = resolve(directory);
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.webm': 'video/webm',
    '.avif': 'image/avif',
    '.gif': 'image/gif',
    '.woff2': 'font/woff2',
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xml': 'application/xml',
    '.txt': 'text/plain',
  };
  const server = createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
      if (path === siteBase.slice(0, -1)) {
        res.writeHead(301, { Location: siteBase }).end();
        return;
      }
      if (path.endsWith('/')) path += 'index.html';
      const file = resolve(root, `.${path}`);
      if (!file.startsWith(`${root}${sep}`)) {
        res.writeHead(403).end();
        return;
      }
      const body = await readFile(file);
      const type = mime[extname(file)] ?? 'application/octet-stream';
      res.setHeader('Content-Type', type);
      if (type.startsWith('text/') || type === 'image/svg+xml') {
        res.setHeader('Vary', 'Accept-Encoding');
        if (req.headers['accept-encoding']?.split(',').some((encoding) => encoding.trim() === 'gzip')) {
          res.setHeader('Content-Encoding', 'gzip');
          res.end(gzipSync(body));
          return;
        }
      }
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}${siteBase.slice(0, -1)}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        // Browser preconnections can outlive a fixture even after all its requests finish.
        server.closeAllConnections();
      }),
  };
}
