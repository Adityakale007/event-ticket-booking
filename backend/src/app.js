import express from 'express';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { routes, executeRoute, errorResponse, notFound } from './routes.js';
export function createApp(services, { staticDir } = {}) {
    const app = express();
    app.disable('x-powered-by');
    app.set('query parser', 'simple');
    app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); res.set('Referrer-Policy', 'no-referrer'); if (req.path.startsWith('/api'))
        res.set('Cache-Control', 'no-store'); next(); });
    app.use(express.json({ limit: '32kb' }));
    for (const route of routes) {
        const [method, path] = route;
        app[method.toLowerCase()](path, (req, res, next) => { try {
            const result = executeRoute(route, services, req);
            res.status(result.status).json(result.body);
        }
        catch (error) {
            next(error);
        } });
    }
    app.use('/api', (req, res) => { const result = notFound(); res.status(result.status).json(result.body); });
    if (staticDir && existsSync(join(staticDir, 'index.html'))) {
        app.use(express.static(staticDir));
        app.get('*', (req, res) => res.sendFile(join(staticDir, 'index.html')));
    }
    app.use((req, res) => { const result = notFound(); res.status(result.status).json(result.body); });
    app.use((error, req, res, next) => { if (res.headersSent)
        return next(error); const result = errorResponse(error); res.status(result.status).json(result.body); });
    return app;
}
