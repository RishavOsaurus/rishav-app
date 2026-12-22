// Looks through a built app (or update) for keys that must never ship, and
// checks that the Supabase address did get in. Never prints a key.
// Usage: node scripts/check-app-for-secrets.mjs <folder>
import { Buffer } from 'node:buffer';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
if (!folder) {
  console.error('Usage: node scripts/check-app-for-secrets.mjs <folder>');
  process.exit(1);
}

const isServiceRole = (jwt) => {
  try {
    const payload = Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8');
    return JSON.parse(payload).role === 'service_role';
  } catch {
    return false;
  }
};

const problems = (text) => {
  const found = [];
  // The full shape, so the app's own check for "sb_secret_" doesn't count.
  if (/sb_secret_[A-Za-z0-9-]{22}_[A-Za-z0-9-]{8}/.test(text)) found.push('a Supabase secret key');
  const jwts = text.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? [];
  if (jwts.some(isServiceRole)) found.push('a Supabase service_role key');
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----\s+[A-Za-z0-9+/]{40}/.test(text))
    found.push('a private key');
  return found;
};

const address = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
let hasAddress = false;
let failed = false;
let count = 0;

for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  count += 1;
  const path = join(entry.parentPath, entry.name);
  const text = readFileSync(path, 'latin1');
  if (address && text.includes(address)) hasAddress = true;
  for (const problem of problems(text)) {
    failed = true;
    console.error(`${path} contains ${problem}`);
  }
}

if (count === 0) {
  failed = true;
  console.error(`${folder} is empty`);
}
if (address && !hasAddress) {
  failed = true;
  console.error("The Supabase address isn't in the app, so it couldn't connect");
}
if (failed) process.exit(1);
console.log(`No secret keys in ${count} files`);
