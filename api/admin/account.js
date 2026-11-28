'use strict';

/**
 * POST /api/admin/account { currentPassword, newUser, newPassword }
 * Changes the dashboard username and password. The current password is required,
 * other sessions are signed out, and this session gets a fresh cookie.
 */

const { sendJson, methodNotAllowed, readJsonBody, sameOrigin, clientIp } = require('../../lib/http');
const { hit, hashIp } = require('../../lib/ratelimit');
const auth = require('../../lib/auth');
const settings = require('../../lib/settings');

module.exports = async (req, res) => {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    if (!sameOrigin(req)) return sendJson(res, 403, { ok: false, error: 'forbidden' });
    const session = await auth.requireSession(req);
    if (!session) return sendJson(res, 401, { ok: false, error: 'unauthorized' });

    try {
        const attempts = await hit('account:' + hashIp(clientIp(req)), 900, 8);
        if (!attempts.allowed) return sendJson(res, 429, { ok: false, error: 'rate_limited' }, { 'Retry-After': '900' });

        let body;
        try {
            body = await readJsonBody(req, 4 * 1024);
        } catch (err) {
            return sendJson(res, 400, { ok: false, error: 'bad_request' });
        }

        const creds = await auth.currentCredentials();
        const check = await auth.verifyLogin(creds.user, typeof body.currentPassword === 'string' ? body.currentPassword : '');
        if (!check.ok) {
            await new Promise((resolve) => setTimeout(resolve, 250));
            return sendJson(res, 403, { ok: false, error: 'wrong_password' });
        }

        const newUser = typeof body.newUser === 'string' ? body.newUser.trim() : '';
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (!/^[A-Za-z0-9._@-]{3,40}$/.test(newUser)) return sendJson(res, 400, { ok: false, error: 'bad_user' });
        if (newPassword.length < 10 || newPassword.length > 200) return sendJson(res, 400, { ok: false, error: 'weak_password' });
        if (newPassword.toLowerCase() === newUser.toLowerCase()) return sendJson(res, 400, { ok: false, error: 'weak_password' });

        const hash = auth.hashPassword(newPassword);
        await settings.saveAdmin(newUser, hash);
        const token = auth.createToken(newUser, settings.fingerprint(newUser, hash));
        sendJson(res, 200, { ok: true, user: newUser }, { 'Set-Cookie': auth.sessionCookie(token, auth.isSecureRequest(req)) });
    } catch (err) {
        console.error('account change failed:', err && err.message);
        sendJson(res, 500, { ok: false, error: 'server_error' });
    }
};
