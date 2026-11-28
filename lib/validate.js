'use strict';

/**
 * Input rules for a public review. Everything that reaches the database has
 * been through here first.
 */

const SERVICES = ['installation', 'maintenance', 'consultation', 'supply', 'training', 'other'];

const MAX_NAME = 60;
const MAX_COMMENT = 1000;
const MAX_URLS = 2;

function stripMarkup(input) {
    return String(input)
        .normalize('NFKC')
        .replace(/<[^>]*>/g, ' ')
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
        .replace(/[ \t\r\n]+/g, ' ')
        .trim();
}

function clip(text, max) {
    if (text.length <= max) return text;
    return text.slice(0, max).trim();
}

function countUrls(text) {
    const matches = text.match(/https?:\/\/|www\./gi);
    return matches ? matches.length : 0;
}

function toRating(value) {
    const num = Number(value);
    if (!Number.isInteger(num) || num < 1 || num > 5) return null;
    return num;
}

function validateReview(body) {
    const errors = [];
    const source = body && typeof body === 'object' ? body : {};

    const service = typeof source.service === 'string' ? source.service.trim().toLowerCase() : '';
    if (!SERVICES.includes(service)) errors.push('service');

    const rating = toRating(source.rating);
    if (rating === null) errors.push('rating');

    let name = null;
    if (source.name !== undefined && source.name !== null && String(source.name).trim() !== '') {
        name = clip(stripMarkup(source.name), MAX_NAME);
        if (name === '') name = null;
    }

    let comment = '';
    if (source.comment !== undefined && source.comment !== null) {
        comment = clip(stripMarkup(source.comment), MAX_COMMENT);
        if (countUrls(comment) > MAX_URLS) errors.push('comment');
    }

    const lang = source.lang === 'ar' ? 'ar' : 'en';

    return {
        ok: errors.length === 0,
        errors,
        data: {
            name,
            service,
            rating,
            comment,
            lang
        }
    };
}

/**
 * Bots fill hidden fields and submit instantly. We answer them exactly like a
 * real visitor so they learn nothing, but nothing is stored.
 */
function looksAutomated(body, elapsedMs) {
    const source = body && typeof body === 'object' ? body : {};
    if (source.website !== undefined && String(source.website).trim() !== '') return true;
    const elapsed = Number(elapsedMs);
    if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 2500) return true;
    return false;
}

module.exports = {
    SERVICES,
    MAX_COMMENT,
    validateReview,
    looksAutomated,
    stripMarkup
};
