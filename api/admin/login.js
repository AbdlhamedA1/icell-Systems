'use strict';

/** POST /api/admin/login { user, password } -> httpOnly SameSite=Strict session cookie. */

const { sendJson, methodNotAllowed, clientIp, readJsonBody, sameOrigin } = require('../../lib/http');
const { hit, hashIp } = require('../../lib/ratelimit');
const auth = require('../../lib/auth');

module.exports = async (req, res) => {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    if (!sameOrigin(req)) return sendJson(res, 403, { ok: false, error: 'forbidden' });

    try {
        const attempts = await hit('login:' + hashIp(clientIp(req)), 900, 5);
        if (!attempts.allowed) {
            return sendJson(res, 429, { ok: false, error: 'rate_limited' }, { 'Retry-After': '900' });
        }

        let body;
        try {
            body = await readJsonBody(req, 4 * 1024);
        } catch (err) {
            return sendJson(res, 400, { ok: false, error: 'bad_request' });
        }

        const userOk = auth.checkUser(body.user);
        const passOk = auth.checkPassword(typeof body.password === 'string' ? body.password : '');
        if (!userOk || !passOk) {
            await new Promise((resolve) => setTimeout(resolve, 250));
            return sendJson(res, 401, { ok: false, error: 'invalid_credentials' });
        }

        const token = auth.createToken(String(body.user));
        sendJson(res, 200, { ok: true, user: String(body.user) }, {
            'Set-Cookie': auth.sessionCookie(token, auth.isSecureRequest(req))
        });
    } catch (err) {
        console.error('login failed:', err && err.message);
        sendJson(res, 500, { ok: false, error: 'server_error' });
    }
};
