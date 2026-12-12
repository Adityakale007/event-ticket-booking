import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
export const root = fileURLToPath(new URL('../../', import.meta.url));
const envPath = resolve(root, '.env');
if (existsSync(envPath))
    process.loadEnvFile(envPath);
export const config = { port: Number(process.env.PORT || 4000), host: process.env.HOST || '127.0.0.1', secret: process.env.JWT_SECRET, dbPath: resolve(root, process.env.DB_PATH || 'backend/data/tickets.sqlite'), staticDir: resolve(root, 'frontend/dist') };
