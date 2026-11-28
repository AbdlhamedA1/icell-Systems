'use strict';
// Usage: MONGODB_URI=... node scripts/export-reviews.js  -> backups/reviews-YYYY-MM-DD.json
const fs = require('fs');
const path = require('path');
const store = require('../lib/store');

(async () => {
    const all = await store.exportAll();
    const dir = path.join(__dirname, '..', 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'reviews-' + new Date().toISOString().slice(0, 10) + '.json');
    fs.writeFileSync(file, JSON.stringify(all, null, 2));
    console.log('Exported ' + all.length + ' reviews to ' + file);
    process.exit(0);
})().catch((err) => { console.error(err.message); process.exit(1); });
