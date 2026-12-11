import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const root = join(process.cwd(), 'frontend', 'dist');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
createServer((req, res) => {
  const path = req.url === '/' ? join(root, 'preview.html') : join(root, req.url.replace(/^\//, ''));
  if (!existsSync(path)) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' });
  createReadStream(path).pipe(res);
}).listen(4173, '127.0.0.1', () => console.log('Pixora preview: http://127.0.0.1:4173'));
