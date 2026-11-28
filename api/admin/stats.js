'use strict';

/** GET /api/admin/stats - visit counters for the dashboard. Admin session required. */

const { sendJson, methodNotAllowed } = require('../../lib/http');
const auth = require('../../lib/auth');
const settings = require('../../lib/settings');

module.exports = async (req, res) => {
    if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
    const session = await auth.requireSession(req);
    if (!session) return sendJson(res, 401, { ok: false, error: 'unauthorized' });
    try {
        sendJson(res, 200, { ok: true, stats: await settings.visitStats(14) });
    } catch (err) {
        console.error('stats failed:', err && err.message);
        sendJson(res, 500, { ok: false, error: 'server_error' });
    }
};
