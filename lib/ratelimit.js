'use strict';

/**
 * Fixed-window rate limiting.
 *
 * Serverless instances do not share memory, so the counter has to live in the
 * database. One document per (key, window) with a TTL index cleans itself up.
 */

const crypto = require('crypto');

const memoryBuckets = new Map();
let ttlReady = null;

function bucketKey(key, windowSeconds) {
    const window = Math.floor(Date.now() / (windowSeconds * 1000));
    return key + ':' + window;
}

async function hitMemory(key, windowSeconds, limit) {
    const now = Date.now();
    const id = bucketKey(key, windowSeconds);
    const entry = memoryBuckets.get(id) || { count: 0, expiresAt: now + windowSeconds * 1000 };
    entry.count += 1;
    memoryBuckets.set(id, entry);
    for (const [mapKey, value] of memoryBuckets) {
        if (value.expiresAt < now) memoryBuckets.delete(mapKey);
    }
    return { allowed: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

async function hit(key, windowSeconds, limit) {
    if (process.env.REVIEWS_STORE === 'memory') {
        return hitMemory(key, windowSeconds, limit);
    }
    const { getDb } = require('./db');
    const db = await getDb();
    const col = db.collection('rate_limits');
    if (!ttlReady) {
        ttlReady = col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {
            ttlReady = null;
        });
    }
    await ttlReady;
    const id = bucketKey(key, windowSeconds);
    const result = await col.findOneAndUpdate(
        { _id: id },
        {
            $inc: { count: 1 },
            $setOnInsert: { expiresAt: new Date(Date.now() + windowSeconds * 1000 + 60000) }
        },
        { upsert: true, returnDocument: 'after' }
    );
    const doc = result && result.value !== undefined ? result.value : result;
    const count = (doc && doc.count) || 1;
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
}

function hashIp(ip) {
    const salt = process.env.COOKIE_SECRET || 'icell';
    return crypto.createHash('sha256').update(String(ip) + '|' + salt).digest('hex').slice(0, 32);
}

module.exports = { hit, hashIp };
