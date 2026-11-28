'use strict';
// Usage: npm run hash-password -- "my password"
const crypto = require('crypto');
const password = process.argv[2];
if (!password || password.length < 10) {
    console.error('Give a password of at least 10 characters: npm run hash-password -- "your password"');
    process.exit(1);
}
const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 });
console.log('scrypt$' + salt.toString('base64') + '$' + hash.toString('base64'));
