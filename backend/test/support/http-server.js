import { createServer } from 'node:http';
import { routes, executeRoute, errorResponse, notFound } from '../../src/routes.js';
// Test adapter only. Production always uses Express. Useful in offline CI.
export function createTestServer(services, { staticHandler } = {}) {
    return createServer(async (req, res) => {
        let result;
        try {
            const url = new URL(req.url, 'http://localhost');
            if (!url.pathname.startsWith('/api/') && staticHandler && staticHandler(req, res, url))
                return;
            const matches = routes.map(route => ({ route, match: new RegExp(`^${route[1].replace(':id', '([^/]+)')}/?$`).exec(url.pathname) }));
            const found = matches.find(x => x.match && x.route[0] === req.method);
            if (!found)
                result = notFound();
            else {
                const query = {};
                for (const [key, value] of url.searchParams) {
                    query[key] = Object.hasOwn(query, key) ? [].concat(query[key], value) : value;
                }
                let raw = '';
                for await (const chunk of req) {
                    raw += chunk;
                    if (Buffer.byteLength(raw) > 32768)
                        throw Object.assign(new Error('Too large'), { type: 'entity.too.large' });
                }
                const body = raw ? JSON.parse(raw) : {};
                result = executeRoute(found.route, services, { headers: req.headers, params: { id: found.match[1] ? decodeURIComponent(found.match[1]) : undefined }, query, body });
            }
        }
        catch (error) {
            result = errorResponse(error);
        }
        res.writeHead(result.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(result.body));
    });
}
