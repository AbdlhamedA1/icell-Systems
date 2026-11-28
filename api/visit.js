'use strict';

/** POST /api/visit { page: "home" | "reviews", first: boolean } - anonymous page view counter. */

const { sendJson, methodNotAllowed, readJsonBody, sameOrigin, clientIp } = require('../lib/http');
const { hit, hashIp } = require('../lib/ratelimit');
const settings = require('../lib/settings');

const PAGES = ['home', 'reviews'];

module.exports = async (req, res) => {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    if (!sameOrigin(req)) return sendJson(res, 403, { ok: false });
    const agent = String(req.headers['user-agent'] || '');
    if (/bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget/i.test(agent)) return sendJson(res, 200, { ok: true });

    try {
        const limit = await hit('visit:' + hashIp(clientIp(req)), 3600, 120);
        if (!limit.allowed) return sendJson(res, 200, { ok: true });
        let body = {};
        try {
            body = await readJsonBody(req, 1024);
        } catch (err) {
            return sendJson(res, 400, { ok: false });
        }
        const page = PAGES.includes(body.page) ? body.page : 'home';
        await settings.recordVisit(page, body.first === true);
        sendJson(res, 200, { ok: true });
    } catch (err) {
        console.error('visit failed:', err && err.message);
        sendJson(res, 200, { ok: true });
    }
};
