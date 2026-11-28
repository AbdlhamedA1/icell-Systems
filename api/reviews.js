'use strict';

/**
 * Public reviews endpoint.
 *   GET  /api/reviews  -> approved reviews only, newest first, plus a summary
 *   POST /api/reviews  -> accepts a visitor review and stores it as "pending"
 */

const { sendJson, methodNotAllowed, clientIp, readJsonBody } = require('../lib/http');
const { validateReview, looksAutomated } = require('../lib/validate');
const { hit, hashIp } = require('../lib/ratelimit');
const store = require('../lib/store');

const PUBLIC_LIMIT = 24;

async function handleGet(res) {
    const [reviews, summary] = await Promise.all([store.listApproved(PUBLIC_LIMIT), store.summary()]);
    sendJson(res, 200, { ok: true, reviews, summary });
}

async function handlePost(req, res) {
    let body;
    try {
        body = await readJsonBody(req, 10 * 1024);
    } catch (err) {
        const tooLarge = err && err.message === 'payload_too_large';
        sendJson(res, tooLarge ? 413 : 400, { ok: false, error: tooLarge ? 'too_large' : 'bad_request' });
        return;
    }

    // Hidden field or an instant submit: answer like a success, store nothing.
    if (looksAutomated(body, body.elapsedMs)) {
        sendJson(res, 201, { ok: true });
        return;
    }

    const validated = validateReview(body);
    if (!validated.ok) {
        sendJson(res, 400, { ok: false, error: 'validation', fields: validated.errors });
        return;
    }

    const ipHash = hashIp(clientIp(req));

    const shortWindow = await hit('review:short:' + ipHash, 30, 1);
    if (!shortWindow.allowed) {
        sendJson(res, 429, { ok: false, error: 'rate_limited' }, { 'Retry-After': '30' });
        return;
    }
    const hourly = await hit('review:hour:' + ipHash, 3600, 5);
    if (!hourly.allowed) {
        sendJson(res, 429, { ok: false, error: 'rate_limited' }, { 'Retry-After': '600' });
        return;
    }

    await store.createReview({
        ...validated.data,
        ipHash,
        ua: String(req.headers['user-agent'] || '').slice(0, 300)
    });

    sendJson(res, 201, { ok: true });
}

module.exports = async (req, res) => {
    try {
        if (req.method === 'GET') return await handleGet(res);
        if (req.method === 'POST') return await handlePost(req, res);
        methodNotAllowed(res, ['GET', 'POST']);
    } catch (err) {
        console.error('reviews endpoint failed:', err && err.message);
        sendJson(res, 500, { ok: false, error: 'server_error' });
    }
};
