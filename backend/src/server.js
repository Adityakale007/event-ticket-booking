import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { createServices } from './services.js';
import { config } from './config.js';
const db = openDatabase(config.dbPath);
const service = createServices(db, { secret: config.secret });
const server = createApp(service, { staticDir: config.staticDir }).listen(config.port, config.host, () => console.log(`Event ticket API: http://${config.host}:${config.port}`));
function stop() { server.close(() => { db.close(); process.exit(0); }); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
