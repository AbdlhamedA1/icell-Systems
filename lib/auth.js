'use strict';

const crypto = require('crypto');

const COOKIE_NAME = 'icell_admin';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function secret() {
    const value = process.env.COOKIE_SECRET || '';
    if (value.length < 16) {
        throw new Error('COOKIE_SECRET is missing or too short (set at least 32 random characters)');
    }
    return value;
}

function base64url(input) {
    return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(input) {
    return Buffer.from(String(input).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

function hmac(value) {
    return crypto.createHmac('sha256', secret()).update(value).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createToken(user, version) {
    const payload = base64url(JSON.stringify({ u: user, v: version || '', exp: Date.now() + SESSION_TTL_SECONDS * 1000 }));
    return payload + '.' + hmac(payload);
}

function verifyToken(token) {
    if (typeof token !== 'string' || token.indexOf('.') < 0) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const expected = hmac(parts[0]);
    const given = Buffer.from(parts[1]);
    const wanted = Buffer.from(expected);
    if (given.length !== wanted.length) return null;
    if (!crypto.timingSafeEqual(given, wanted)) return null;
    try {
        const payload = JSON.parse(fromBase64url(parts[0]));
        if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
        return payload;
    } catch (err) {
        return null;
    }
}

function parseCookies(req) {
    const header = req.headers.cookie;
    const jar = {};
    if (!header) return jar;
    for (const part of String(header).split(';')) {
        const index = part.indexOf('=');
        if (index < 0) continue;
        jar[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    }
    return jar;
}

function safeEqual(a, b) {
    const left = Buffer.from(String(a));
    const right = Buffer.from(String(b));
    if (left.length !== right.length) return false;
    return crypto.timingSafeEqual(left, right);
}

/**
 * ADMIN_PASSWORD_HASH (preferred) is "scrypt$salt$hash" from scripts/hash-password.js.
 * ADMIN_PASSWORD is accepted for quick local runs and for anyone who prefers a
 * plain value in the Vercel dashboard.
 */
function verifyAgainst(input, hash) {
    if (typeof input !== 'string' || input === '') return false;
    if (typeof hash === 'string' && hash.startsWith('scrypt$')) {
        const parts = hash.split('$');
        if (parts.length !== 3) return false;
        const salt = Buffer.from(parts[1], 'base64');
        const expected = Buffer.from(parts[2], 'base64');
        const derived = crypto.scryptSync(input, salt, expected.length, { N: 16384, r: 8, p: 1 });
        return safeEqual(derived.toString('hex'), expected.toString('hex'));
    }
    return false;
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const hash = crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
    return 'scrypt$' + salt.toString('base64') + '$' + hash.toString('base64');
}

/** Effective credentials: the database copy (after a change in the dashboard) wins over the environment. */
async function currentCredentials() {
    const settings = require('./settings');
    const stored = await settings.getAdmin();
    if (stored && stored.user && stored.hash) return { user: stored.user, hash: stored.hash, plain: '' };
    return {
        user: process.env.ADMIN_USER || 'admin',
        hash: process.env.ADMIN_PASSWORD_HASH || '',
        plain: process.env.ADMIN_PASSWORD || ''
    };
}

async function verifyLogin(user, password) {
    const creds = await currentCredentials();
    const userOk = safeEqual(String(user || ''), creds.user);
    let passOk;
    if (creds.hash.startsWith('scrypt$')) passOk = verifyAgainst(password, creds.hash);
    else passOk = typeof password === 'string' && creds.plain !== '' && safeEqual(password, creds.plain);
    return { ok: userOk && passOk, creds };
}

function credentialFingerprint(creds) {
    return require('./settings').fingerprint(creds.user, creds.hash || creds.plain);
}

/** Session cookie must be valid AND still match the current credentials (password change signs old sessions out). */
async function requireSession(req) {
    const session = currentSession(req);
    if (!session) return null;
    const creds = await currentCredentials();
    if (session.v !== credentialFingerprint(creds)) return null;
    return session;
}

function checkPassword(input) {
    if (typeof input !== 'string' || input === '') return false;
    const hash = process.env.ADMIN_PASSWORD_HASH || '';
    if (hash.startsWith('scrypt$')) {
        const parts = hash.split('$');
        if (parts.length !== 3) return false;
        const salt = Buffer.from(parts[1], 'base64');
        const expected = Buffer.from(parts[2], 'base64');
        const derived = crypto.scryptSync(input, salt, expected.length, { N: 16384, r: 8, p: 1 });
        return safeEqual(derived.toString('hex'), expected.toString('hex'));
    }
    const plain = process.env.ADMIN_PASSWORD || '';
    if (plain === '') return false;
    return safeEqual(input, plain);
}

function checkUser(input) {
    const expected = process.env.ADMIN_USER || 'admin';
    return safeEqual(String(input || ''), expected);
}

function isSecureRequest(req) {
    const proto = req.headers['x-forwarded-proto'];
    if (typeof proto === 'string') return proto.split(',')[0].trim() === 'https';
    return Boolean(req.socket && req.socket.encrypted);
}

function sessionCookie(token, secure) {
    const parts = [
        COOKIE_NAME + '=' + encodeURIComponent(token),
        'Path=/',
        'HttpOnly',
        'SameSite=Strict',
        'Max-Age=' + SESSION_TTL_SECONDS
    ];
    if (secure) parts.push('Secure');
    return parts.join('; ');
}

function clearCookie(secure) {
    const parts = [COOKIE_NAME + '=', 'Path=/', 'HttpOnly', 'SameSite=Strict', 'Max-Age=0'];
    if (secure) parts.push('Secure');
    return parts.join('; ');
}

function currentSession(req) {
    const jar = parseCookies(req);
    if (!jar[COOKIE_NAME]) return null;
    return verifyToken(jar[COOKIE_NAME]);
}

module.exports = {
    COOKIE_NAME,
    SESSION_TTL_SECONDS,
    createToken,
    verifyToken,
    checkPassword,
    verifyLogin,
    verifyAgainst,
    hashPassword,
    currentCredentials,
    credentialFingerprint,
    requireSession,
    checkUser,
    currentSession,
    isSecureRequest,
    sessionCookie,
    clearCookie,
    safeEqual
};
