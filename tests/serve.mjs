// A small file server for this folder. `npm start` opens it on port 4173; the checks use any free port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };

export const serve = (port = 0) => new Promise(ready => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    const size = fs.statSync(file).size, type = types[path.extname(file)] || 'application/octet-stream', part = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    if (!part) { res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' }); return fs.createReadStream(file).pipe(res); }
    const from = +part[1], to = part[2] ? +part[2] : size - 1; // Safari asks for films in pieces
    res.writeHead(206, { 'content-type': type, 'content-length': to - from + 1, 'content-range': `bytes ${from}-${to}/${size}`, 'accept-ranges': 'bytes' }); fs.createReadStream(file, { start: from, end: to }).pipe(res);
  }).listen(port, () => ready({ server, url: `http://localhost:${server.address().port}/` }));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Night desk on', (await serve(4173)).url);
