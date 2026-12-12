import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openDatabase } from '../../src/db.js';
import { createServices } from '../../src/services.js';
export async function exerciseApi(makeServer) {
    const dir = mkdtempSync(join(tmpdir(), 'ticket-http-'));
    const db = openDatabase(join(dir, 'db.sqlite'));
    const service = createServices(db, { secret: 'a-long-test-secret-that-is-not-production' });
    service.createAdmin({ name: 'Admin', email: 'admin@test.example', password: 'admin1234' });
    const server = makeServer(service);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const call = async (method, path, body, token) => {
        const response = await fetch(base + path, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
        return { status: response.status, body: await response.json() };
    };
    try {
        assert.equal((await call('GET', '/events')).status, 401);
        const registration = await call('POST', '/auth/register', { name: 'User', email: 'u@test.example', password: 'user12345', role: 'admin' });
        assert.equal(registration.status, 201);
        assert.equal(registration.body.user.role, 'user');
        const user = registration.body.token;
        assert.equal((await call('POST', '/auth/register', { name: 'User', email: 'u@test.example', password: 'user12345' })).status, 409);
        const login = await call('POST', '/auth/login', { email: 'admin@test.example', password: 'admin1234' });
        assert.equal(login.status, 200);
        const admin = login.body.token;
        const event = { eventCode: 'HTTP-01', name: 'Sound Sessions', venue: 'Main Hall', category: 'concert', dateTime: new Date(Date.now() + 86400000).toISOString(), ticketPrice: 500, seatsAvailable: 3 };
        assert.equal((await call('POST', '/events', event, user)).status, 403);
        const created = await call('POST', '/events', event, admin);
        assert.equal(created.status, 201);
        const id = created.body.id;
        assert.equal((await call('GET', '/events/search?name=sound&minPrice=500&maxPrice=500', undefined, user)).body.length, 1);
        assert.equal((await call('PUT', `/events/${id}`, { name: 'New Sound' }, admin)).body.name, 'New Sound');
        assert.equal((await call('POST', `/events/${id}/book`, { tickets: 1.5 }, user)).status, 400);
        const race = await Promise.all([call('POST', `/events/${id}/book`, { tickets: 2 }, user), call('POST', `/events/${id}/book`, { tickets: 2 }, user)]);
        assert.deepEqual(race.map(x => x.status).sort(), [201, 409]);
        const b = race.find(x => x.status === 201).body;
        assert.equal((await call('GET', '/events', undefined, user)).body[0].seatsAvailable, 1);
        assert.equal((await call('GET', '/bookings/me', undefined, user)).body.length, 1);
        assert.equal((await call('POST', `/bookings/${b.id}/cancel`, {}, admin)).status, 403);
        assert.equal((await call('POST', `/bookings/${b.id}/cancel`, {}, user)).body.status, 'cancelled');
        assert.equal((await call('POST', `/bookings/${b.id}/cancel`, {}, user)).status, 409);
        assert.equal((await call('POST', `/events/${id}/add-seats`, { seats: 7 }, admin)).body.seatsAvailable, 10);
        assert.equal((await call('DELETE', `/events/${id}`, undefined, admin)).status, 200);
        assert.deepEqual((await call('GET', '/events', undefined, user)).body, []);
        assert.equal((await call('GET', '/unknown', undefined, user)).status, 404);
        const malformed = await fetch(base + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' });
        assert.equal(malformed.status, 400);
    }
    finally {
        await new Promise(resolve => server.close(resolve));
        db.close();
        rmSync(dir, { recursive: true, force: true });
    }
}
