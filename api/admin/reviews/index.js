'use strict';

/** GET /api/admin/reviews?status=pending|approved|rejected|all - admin session required. */

const { sendJson, methodNotAllowed } = require('../../../lib/http');
const auth = require('../../../lib/auth');
const store = require('../../../lib/store');

const ALLOWED = ['pending', 'approved', 'rejected', 'all'];

module.exports = async (req, res) => {
    if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

    const session = await auth.requireSession(req);
    if (!session) return sendJson(res, 401, { ok: false, error: 'unauthorized' });

    try {
        const requested = req.query && typeof req.query.status === 'string' ? req.query.status : 'pending';
        const status = ALLOWED.includes(requested) ? requested : 'pending';
        const [reviews, counts] = await Promise.all([store.listByStatus(status), store.counts()]);
        sendJson(res, 200, { ok: true, status, reviews, counts, user: session.u });
    } catch (err) {
        console.error('admin list failed:', err && err.message);
        sendJson(res, 500, { ok: false, error: 'server_error' });
    }
};
