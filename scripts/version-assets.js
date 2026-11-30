#!/usr/bin/env node
'use strict';

/**
 * Stamps every local CSS/JS reference in the HTML pages with a short
 * content hash (?v=xxxx), so a deploy that changes a stylesheet or script
 * is a new URL and never served from a visitor's old cache.
 *
 * Run after editing any CSS/JS:  node scripts/version-assets.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const pages = ['index.html', 'ar.html', 'reviews.html', 'manage-7c41/index.html'];
const ASSET_RE = /((?:href|src)=")(\.\/)?((?:CSS|Java Script|Font)\/[^"?#]+\.(?:css|js))(?:\?v=[^"]*)?"/g;

function hashOf(rel) {
    const buf = fs.readFileSync(path.join(root, rel));
    return crypto.createHash('md5').update(buf).digest('hex').slice(0, 8);
}

let changed = 0;
pages.forEach(function (page) {
    const file = path.join(root, page);
    if (!fs.existsSync(file)) return;
    const before = fs.readFileSync(file, 'utf8');
    const after = before.replace(ASSET_RE, function (match, prefix, dot, rel) {
        if (!fs.existsSync(path.join(root, rel))) return match;
        return prefix + (dot || '') + rel + '?v=' + hashOf(rel) + '"';
    });
    if (after !== before) {
        fs.writeFileSync(file, after);
        changed += 1;
        console.log('versioned ' + page);
    }
});
console.log(changed ? 'updated ' + changed + ' page(s)' : 'no changes');
