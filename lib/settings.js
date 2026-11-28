'use strict';

/**
 * Admin credentials and visit counters.
 *
 * Credentials: until the owner changes them in the dashboard, the values from
 * the environment (ADMIN_USER, ADMIN_PASSWORD_HASH) apply. Once changed, the new
 * username and password hash live in the database and win over the environment.
 *
 * Visits: one small document per day with plain counters. No IP addresses or
 * other personal data are stored.
 */

const crypto = require('crypto');

const memory = { admin: null, days: new Map() };

function useMemory() {
    return process.env.REVIEWS_STORE === 'memory';
}

async function col(name) {
    const { getDb } = require('./db');
    return (await getDb()).collection(name);
}

/* ------------------------------------------------------------ credentials --- */

async function getAdmin() {
    if (useMemory()) return memory.admin;
    const doc = await (await col('settings')).findOne({ _id: 'admin' });
    return doc ? { user: doc.user, hash: doc.hash, updatedAt: doc.updatedAt } : null;
}

async function saveAdmin(user, hash) {
    const doc = { user, hash, updatedAt: new Date().toISOString() };
    if (useMemory()) {
        memory.admin = doc;
        return;
    }
    await (await col('settings')).updateOne({ _id: 'admin' }, { $set: doc }, { upsert: true });
}

/** Short fingerprint of the credentials. Sessions carry it, so changing the password signs everyone else out. */
function fingerprint(user, hash) {
    return crypto.createHash('sha256').update(String(user) + '|' + String(hash)).digest('hex').slice(0, 16);
}

/* ----------------------------------------------------------------- visits --- */

function dayKey(date) {
    // Cairo calendar day, so "today" matches the owner's day.
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(date || new Date());
}

async function recordVisit(page, isNewToday) {
    const key = dayKey();
    const inc = { views: 1 };
    inc['pages.' + page] = 1;
    if (isNewToday) inc.visitors = 1;
    if (useMemory()) {
        const row = memory.days.get(key) || { views: 0, visitors: 0, pages: {} };
        row.views += 1;
        if (isNewToday) row.visitors += 1;
        row.pages[page] = (row.pages[page] || 0) + 1;
        memory.days.set(key, row);
        return;
    }
    await (await col('visits')).updateOne({ _id: key }, { $inc: inc }, { upsert: true });
}

async function visitStats(days) {
    const span = days || 14;
    let rows;
    if (useMemory()) {
        rows = Array.from(memory.days.entries()).map(([id, row]) => ({ _id: id, ...row }));
    } else {
        rows = await (await col('visits')).find({}).toArray();
    }
    const byDay = new Map(rows.map((row) => [row._id, row]));
    const series = [];
    for (let i = span - 1; i >= 0; i--) {
        const key = dayKey(new Date(Date.now() - i * 86400000));
        const row = byDay.get(key) || {};
        series.push({ day: key, views: row.views || 0, visitors: row.visitors || 0 });
    }
    const sum = (list, field) => list.reduce((total, item) => total + (item[field] || 0), 0);
    const last7 = series.slice(-7);
    const pages = {};
    for (const row of rows) {
        for (const [name, value] of Object.entries(row.pages || {})) pages[name] = (pages[name] || 0) + value;
    }
    return {
        today: { views: series[series.length - 1].views, visitors: series[series.length - 1].visitors },
        last7: { views: sum(last7, 'views'), visitors: sum(last7, 'visitors') },
        total: { views: sum(rows, 'views'), visitors: sum(rows, 'visitors') },
        pages,
        series
    };
}

module.exports = { getAdmin, saveAdmin, fingerprint, recordVisit, visitStats };
