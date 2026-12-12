import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const env = fileURLToPath(new URL('.env', root));
if (existsSync(env)) {
    console.log('.env already exists; no settings were changed.');
    process.exit(0);
}
const source = readFileSync(new URL('.env.example', root), 'utf8');
const contents = source.replace('replace-with-a-random-secret-at-least-32-bytes', randomBytes(48).toString('hex')).replace('replace-with-your-own-password', randomBytes(12).toString('hex'));
writeFileSync(env, contents, { flag: 'wx', mode: 0o600 });
console.log('Created .env with a random JWT secret and admin password. Read ADMIN_EMAIL and ADMIN_PASSWORD locally before signing in. Never commit .env.');
