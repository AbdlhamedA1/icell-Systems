'use strict';
/**
 * Local dev server: static files + the same handlers Vercel runs.
 * npm run dev  ->  http://localhost:3000  (in-memory store, seeded samples)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const MIME = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.ico': 'image/x-icon'
};

function resolveApi(pathname) {
    const clean = pathname.replace(/\/+$/, '');
    const direct = path.join(ROOT, clean + '.js');
    if (fs.existsSync(direct)) return { file: direct, query: {} };
    const index = path.join(ROOT, clean, 'index.js');
    if (fs.existsSync(index)) return { file: index, query: {} };
    const dir = path.dirname(path.join(ROOT, clean));
    const dynamic = path.join(dir, '[id].js');
    if (fs.existsSync(dynamic)) return { file: dynamic, query: { id: decodeURIComponent(path.basename(clean)) } };
    return null;
}

http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
        const hit = resolveApi(url.pathname);
        if (!hit) { res.statusCode = 404; res.end('{"ok":false}'); return; }
        req.query = { ...Object.fromEntries(url.searchParams), ...hit.query };
        delete require.cache[require.resolve(hit.file)];
        try { await require(hit.file)(req, res); } catch (e) { console.error(e); res.statusCode = 500; res.end('{"ok":false}'); }
        return;
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    let file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || rel.includes('/lib/') || rel.includes('/scripts/') || rel.includes('/.git')) { res.statusCode = 403; res.end('forbidden'); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.statusCode = 404; res.end('not found'); return; }
    res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('iCell dev server on http://localhost:' + PORT));
