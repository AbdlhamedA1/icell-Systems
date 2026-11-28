'use strict';

/**
 * Data access for reviews.
 *
 * Two implementations behind one interface:
 *  - MongoDB, used on Vercel and anywhere MONGODB_URI is set.
 *  - An in-memory list, used by scripts/dev.js so the whole feature can be
 *    clicked through locally without an Atlas cluster (REVIEWS_STORE=memory).
 *
 * Both return plain objects with a string `id`, never a raw driver document,
 * so the API layer stays identical either way.
 */

const crypto = require('crypto');

const COLLECTION = 'reviews';
const PUBLIC_FIELDS = {
    _id: 0,
    id: { $toString: '$_id' },
    name: 1,
    service: 1,
    rating: 1,
    comment: 1,
    status: 1,
    createdAt: 1,
    publishedAt: 1
};

function useMemory() {
    return process.env.REVIEWS_STORE === 'memory';
}

function toPublic(doc) {
    if (!doc) return null;
    return {
        id: String(doc.id || doc._id || ''),
        name: doc.name || null,
        service: doc.service,
        rating: doc.rating,
        comment: doc.comment || '',
        status: doc.status,
        createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
        publishedAt: doc.publishedAt instanceof Date ? doc.publishedAt.toISOString() : doc.publishedAt || null
    };
}

/* ---------------------------------------------------------------- memory --- */

const memory = {
    reviews: [],
    seeded: false
};

function memorySeed() {
    if (memory.seeded) return;
    memory.seeded = true;
    if (process.env.SEED_REVIEWS !== '1') return;
    const now = Date.now();
    const samples = [
        {
            name: 'Ahmed S.',
            service: 'installation',
            rating: 5,
            comment: 'They handled the whole rooftop system from design to grid connection. The team explained every step and the monitoring app works exactly as promised.',
            status: 'approved',
            daysAgo: 2
        },
        {
            name: null,
            service: 'maintenance',
            rating: 4,
            comment: 'سيرفس سريع ومحترم، وصلوا في نفس اليوم اللي اتكلمنا فيه وظبطوا الإنفرتر.',
            status: 'approved',
            daysAgo: 9
        },
        {
            name: 'Mona R.',
            service: 'consultation',
            rating: 5,
            comment: 'The feasibility study was detailed and honest about the payback period. No upselling, which I appreciated.',
            status: 'approved',
            daysAgo: 16
        },
        {
            name: 'Pending Example',
            service: 'supply',
            rating: 3,
            comment: 'Equipment arrived a week later than agreed.',
            status: 'pending',
            daysAgo: 1
        },
        {
            name: null,
            service: 'training',
            rating: 4,
            comment: 'Training session was useful, would like a follow up on battery sizing.',
            status: 'pending',
            daysAgo: 0
        }
    ];
    memory.reviews = samples.map((sample, index) => {
        const createdAt = new Date(now - sample.daysAgo * 86400000 - index * 60000);
        return {
            id: crypto.randomBytes(12).toString('hex'),
            name: sample.name,
            service: sample.service,
            rating: sample.rating,
            comment: sample.comment,
            status: sample.status,
            lang: /[\u0600-\u06FF]/.test(sample.comment) ? 'ar' : 'en',
            createdAt,
            publishedAt: sample.status === 'approved' ? createdAt : null,
            moderatedAt: sample.status === 'approved' ? createdAt : null,
            moderatedBy: sample.status === 'approved' ? 'seed' : null
        };
    });
}

/* ----------------------------------------------------------------- mongo --- */

let indexesReady = null;

async function collection() {
    const { getDb } = require('./db');
    const db = await getDb();
    const col = db.collection(COLLECTION);
    if (!indexesReady) {
        indexesReady = Promise.all([
            col.createIndex({ status: 1, publishedAt: -1 }),
            col.createIndex({ createdAt: -1 })
        ]).catch((err) => {
            indexesReady = null;
            throw err;
        });
    }
    await indexesReady;
    return col;
}

/* ------------------------------------------------------------- interface --- */

async function createReview(doc) {
    if (useMemory()) {
        memorySeed();
        const stored = {
            id: crypto.randomBytes(12).toString('hex'),
            name: doc.name,
            service: doc.service,
            rating: doc.rating,
            comment: doc.comment,
            status: 'pending',
            lang: doc.lang,
            createdAt: new Date(),
            publishedAt: null,
            moderatedAt: null,
            moderatedBy: null,
            ipHash: doc.ipHash || null,
            ua: doc.ua || null
        };
        memory.reviews.unshift(stored);
        return toPublic(stored);
    }

    const col = await collection();
    const result = await col.insertOne({
        name: doc.name,
        service: doc.service,
        rating: doc.rating,
        comment: doc.comment,
        status: 'pending',
        lang: doc.lang,
        createdAt: new Date(),
        publishedAt: null,
        moderatedAt: null,
        moderatedBy: null,
        ipHash: doc.ipHash || null,
        ua: doc.ua || null
    });
    return toPublic({ ...doc, _id: result.insertedId, status: 'pending', createdAt: new Date() });
}

async function listApproved(limit) {
    const max = Math.min(Math.max(Number(limit) || 24, 1), 60);
    if (useMemory()) {
        memorySeed();
        return memory.reviews
            .filter((review) => review.status === 'approved')
            .sort((a, b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt))
            .slice(0, max)
            .map(toPublic);
    }
    const col = await collection();
    const docs = await col
        .find({ status: 'approved' }, { projection: PUBLIC_FIELDS })
        .sort({ publishedAt: -1 })
        .limit(max)
        .toArray();
    return docs.map(toPublic);
}

async function summary() {
    if (useMemory()) {
        memorySeed();
        const approved = memory.reviews.filter((review) => review.status === 'approved');
        if (approved.length === 0) return { count: 0, average: null };
        const total = approved.reduce((sum, review) => sum + review.rating, 0);
        return { count: approved.length, average: Math.round((total / approved.length) * 10) / 10 };
    }
    const col = await collection();
    const rows = await col
        .aggregate([
            { $match: { status: 'approved' } },
            { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } }
        ])
        .toArray();
    if (rows.length === 0) return { count: 0, average: null };
    return { count: rows[0].count, average: Math.round(rows[0].average * 10) / 10 };
}

async function listByStatus(status, limit) {
    const max = Math.min(Math.max(Number(limit) || 200, 1), 500);
    const filter = status && status !== 'all' ? { status } : {};
    if (useMemory()) {
        memorySeed();
        return memory.reviews
            .filter((review) => !status || status === 'all' || review.status === status)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, max)
            .map((review) => ({ ...toPublic(review), ipHash: review.ipHash, lang: review.lang }));
    }
    const col = await collection();
    const docs = await col.find(filter).sort({ createdAt: -1 }).limit(max).toArray();
    return docs.map((doc) => ({
        ...toPublic(doc),
        ipHash: doc.ipHash || null,
        lang: doc.lang || null,
        moderatedAt: doc.moderatedAt ? doc.moderatedAt.toISOString() : null,
        moderatedBy: doc.moderatedBy || null
    }));
}

async function counts() {
    if (useMemory()) {
        memorySeed();
        const tally = { pending: 0, approved: 0, rejected: 0 };
        for (const review of memory.reviews) {
            if (tally[review.status] !== undefined) tally[review.status] += 1;
        }
        return tally;
    }
    const col = await collection();
    const rows = await col.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]).toArray();
    const tally = { pending: 0, approved: 0, rejected: 0 };
    for (const row of rows) {
        if (tally[row._id] !== undefined) tally[row._id] = row.count;
    }
    return tally;
}

async function setStatus(id, status, by) {
    if (useMemory()) {
        memorySeed();
        const review = memory.reviews.find((item) => item.id === id);
        if (!review) return null;
        review.status = status;
        review.moderatedAt = new Date();
        review.moderatedBy = by || 'admin';
        review.publishedAt = status === 'approved' ? new Date() : null;
        return toPublic(review);
    }
    const { ObjectId } = require('mongodb');
    if (!ObjectId.isValid(id)) return null;
    const col = await collection();
    const result = await col.findOneAndUpdate(
        { _id: new ObjectId(id) },
        {
            $set: {
                status,
                moderatedAt: new Date(),
                moderatedBy: by || 'admin',
                publishedAt: status === 'approved' ? new Date() : null
            }
        },
        { returnDocument: 'after' }
    );
    const doc = result && result.value !== undefined ? result.value : result;
    return toPublic(doc);
}

async function removeReview(id) {
    if (useMemory()) {
        memorySeed();
        const index = memory.reviews.findIndex((item) => item.id === id);
        if (index < 0) return false;
        memory.reviews.splice(index, 1);
        return true;
    }
    const { ObjectId } = require('mongodb');
    if (!ObjectId.isValid(id)) return false;
    const col = await collection();
    const result = await col.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
}

async function exportAll() {
    if (useMemory()) {
        memorySeed();
        return memory.reviews.map(toPublic);
    }
    const col = await collection();
    const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
    return docs.map((doc) => ({ ...toPublic(doc), moderatedBy: doc.moderatedBy || null }));
}

module.exports = {
    createReview,
    listApproved,
    listByStatus,
    counts,
    setStatus,
    removeReview,
    summary,
    exportAll
};
