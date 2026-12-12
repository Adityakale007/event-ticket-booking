import { AppError, unauthorized } from './errors.js';
// The route table is shared by Express and the dependency-free HTTP test adapter.
export const routes = [
    ['POST', '/api/auth/register', false, 201, (s, r) => s.register(r.body)],
    ['POST', '/api/auth/login', false, 200, (s, r) => s.login(r.body)],
    ['GET', '/api/events/search', true, 200, (s, r, u) => s.listEvents(u, r.query)],
    ['GET', '/api/events', true, 200, (s, r, u) => s.listEvents(u, r.query)],
    ['POST', '/api/events', true, 201, (s, r, u) => s.createEvent(u, r.body)],
    ['PUT', '/api/events/:id', true, 200, (s, r, u) => s.updateEvent(u, r.params.id, r.body)],
    ['DELETE', '/api/events/:id', true, 200, (s, r, u) => s.deleteEvent(u, r.params.id)],
    ['POST', '/api/events/:id/book', true, 201, (s, r, u) => s.book(u, r.params.id, r.body)],
    ['POST', '/api/events/:id/add-seats', true, 200, (s, r, u) => s.addSeats(u, r.params.id, r.body)],
    ['GET', '/api/bookings/me', true, 200, (s, r, u) => s.myBookings(u)],
    ['POST', '/api/bookings/:id/cancel', true, 200, (s, r, u) => s.cancel(u, r.params.id)]
];
export function executeRoute(route, services, request) {
    const [, , protectedRoute, status, handler] = route;
    let user;
    if (protectedRoute) {
        const match = /^Bearer ([^\s]+)$/i.exec(request.headers.authorization || '');
        if (!match)
            unauthorized();
        user = services.authenticate(match[1]);
    }
    return { status, body: handler(services, request, user) };
}
export function errorResponse(error) {
    if (error instanceof AppError)
        return { status: error.status, body: { error: { code: error.code, message: error.message } } };
    if (error.type === 'entity.parse.failed' || error instanceof SyntaxError)
        return { status: 400, body: { error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON.' } } };
    if (error.type === 'entity.too.large')
        return { status: 413, body: { error: { code: 'BODY_TOO_LARGE', message: 'Request body is too large.' } } };
    if (error instanceof URIError)
        return { status: 400, body: { error: { code: 'VALIDATION', message: 'Malformed URL.' } } };
    console.error(error);
    return { status: 500, body: { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } } };
}
export const notFound = () => ({ status: 404, body: { error: { code: 'NOT_FOUND', message: 'API endpoint not found.' } } });
