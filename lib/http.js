'use strict';

/**
 * Small HTTP helpers shared by the API functions.
 * Handlers use the plain Node signature (req, res) so they run unchanged
 * on Vercel and in the local dev server (scripts/dev.js).
 */

function sendJson(res, status, body, extraHeaders) {
    const payload = JSON.stringify(body);
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (extraHeaders) {
        for (const [key, value] of Object.entries(extraHeaders)) {
            res.setHeader(key, value);
        }
    }
    res.end(payload);
}

function methodNotAllowed(res, allowed) {
    res.setHeader('Allow', allowed.join(', '));
    sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
}

function clientIp(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
        return forwarded.split(',')[0].trim();
    }
    if (Array.isArray(forwarded) && forwarded.length > 0) {
        return String(forwarded[0]).split(',')[0].trim();
    }
    return (req.socket && req.socket.remoteAddress) || 'unknown';
}

/**
 * Vercel parses JSON bodies for us. This keeps a manual path for the local
 * dev server and for any runtime that does not pre-parse.
 */
function readJsonBody(req, limitBytes) {
    const max = limitBytes || 10 * 1024;
    return new Promise((resolve, reject) => {
        if (req.body !== undefined && req.body !== null) {
            if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
                resolve(req.body);
                return;
            }
            const text = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
            resolve(parseJson(text, max, reject));
            return;
        }
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > max) {
                reject(new Error('payload_too_large'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => resolve(parseJson(Buffer.concat(chunks).toString('utf8'), max, reject)));
        req.on('error', reject);
    });
}

function parseJson(text, max, reject) {
    if (!text || text.trim() === '') return {};
    if (Buffer.byteLength(text, 'utf8') > max) {
        reject(new Error('payload_too_large'));
        return {};
    }
    try {
        const parsed = JSON.parse(text);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
        reject(new Error('invalid_json'));
        return {};
    }
}

/**
 * Cheap cross-site request guard for state changing calls. The admin cookie is
 * SameSite=Strict, so this is belt and braces, not the only defence.
 */
function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    const host = req.headers.host;
    if (!host) return false;
    try {
        return new URL(origin).host === host;
    } catch (err) {
        return false;
    }
}

function idFromRequest(req) {
    if (req.query && typeof req.query.id === 'string' && req.query.id) {
        return req.query.id;
    }
    const path = (req.url || '').split('?')[0].replace(/\/+$/, '');
    const last = path.split('/').pop() || '';
    return decodeURIComponent(last);
}

module.exports = {
    sendJson,
    methodNotAllowed,
    clientIp,
    readJsonBody,
    sameOrigin,
    idFromRequest
};
