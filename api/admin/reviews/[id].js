'use strict';

/**
 * PATCH  /api/admin/reviews/:id  { status: "approved" | "rejected" }
 * DELETE /api/admin/reviews/:id
 * Admin session required.
 */

const { sendJson, methodNotAllowed, readJsonBody, sameOrigin, idFromRequest } = require('../../../lib/http');
const auth = require('../../../lib/auth');
const store = require('../../../lib/store');

const MODERATION_STATUSES = ['approved', 'rejected'];

module.exports = async (req, res) => {
    if (req.method !== 'PATCH' && req.method !== 'DELETE') return methodNotAllowed(res, ['PATCH', 'DELETE']);

    const session = await auth.requireSession(req);
    if (!session) return sendJson(res, 401, { ok: false, error: 'unauthorized' });
    if (!sameOrigin(req)) return sendJson(res, 403, { ok: false, error: 'forbidden' });

    const id = idFromRequest(req);
    if (!id) return sendJson(res, 400, { ok: false, error: 'missing_id' });

    try {
        if (req.method === 'DELETE') {
            const removed = await store.removeReview(id);
            return sendJson(res, removed ? 200 : 404, removed ? { ok: true } : { ok: false, error: 'not_found' });
        }

        let body;
        try {
            body = await readJsonBody(req, 2 * 1024);
        } catch (err) {
            return sendJson(res, 400, { ok: false, error: 'bad_request' });
        }
        const status = typeof body.status === 'string' ? body.status : '';
        if (!MODERATION_STATUSES.includes(status)) return sendJson(res, 400, { ok: false, error: 'invalid_status' });

        const updated = await store.setStatus(id, status, session.u);
        sendJson(res, updated ? 200 : 404, updated ? { ok: true, review: updated } : { ok: false, error: 'not_found' });
    } catch (err) {
        console.error('admin mutate failed:', err && err.message);
        sendJson(res, 500, { ok: false, error: 'server_error' });
    }
};
