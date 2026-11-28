'use strict';

const { sendJson, methodNotAllowed } = require('../../lib/http');
const auth = require('../../lib/auth');

module.exports = async (req, res) => {
    if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.clearCookie(auth.isSecureRequest(req)) });
};
