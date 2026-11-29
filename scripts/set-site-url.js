#!/usr/bin/env node
/**
 * Set the public site URL everywhere it is hard-coded.
 *
 *   node scripts/set-site-url.js https://icellsystems.com
 *
 * Run this once the domain is bought and pointed at Vercel. It rewrites the
 * canonical / hreflang / Open Graph / sitemap / robots / llms.txt URLs and
 * prints a summary of every file it touched.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const OLD = 'https://icell-systems-reviews.vercel.app';
const raw = (process.argv[2] || '').trim().replace(/\/+$/, '');

if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw)) {
    console.error('Usage: node scripts/set-site-url.js https://your-domain.com');
    process.exit(1);
}

const FILES = [
    'index.html', 'ar.html', 'reviews.html',
    'sitemap.xml', 'robots.txt', 'llms.txt', 'site.webmanifest'
];

let changed = 0;
for (const file of FILES) {
    const full = path.join(__dirname, '..', file);
    if (!fs.existsSync(full)) continue;
    const before = fs.readFileSync(full, 'utf8');
    if (!before.includes(OLD)) continue;
    const after = before.split(OLD).join(raw);
    fs.writeFileSync(full, after);
    const count = before.split(OLD).length - 1;
    changed += count;
    console.log(`${file}: ${count} URL(s) updated`);
}

console.log(changed ? `Done. Site URL is now ${raw}` : `Nothing to do: ${OLD} not found.`);
