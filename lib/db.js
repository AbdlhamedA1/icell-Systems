'use strict';

/**
 * MongoDB connection reused across invocations.
 * Serverless instances come and go, so the client lives in a module level
 * variable: warm invocations reuse the pool instead of opening new sockets
 * on every request, which is what makes Atlas start refusing connections.
 */

const { MongoClient } = require('mongodb');

let clientPromise = null;

function uri() {
    const value = process.env.MONGODB_URI || '';
    if (!value) {
        throw new Error('MONGODB_URI is not set');
    }
    return value;
}

function getClient() {
    if (!clientPromise) {
        const client = new MongoClient(uri(), {
            maxPoolSize: 5,
            minPoolSize: 0,
            maxIdleTimeMS: 60000,
            serverSelectionTimeoutMS: 8000,
            connectTimeoutMS: 8000
        });
        clientPromise = client.connect().catch((err) => {
            clientPromise = null;
            throw err;
        });
    }
    return clientPromise;
}

async function getDb() {
    const client = await getClient();
    return client.db(process.env.MONGODB_DB || 'icell');
}

module.exports = { getDb };
