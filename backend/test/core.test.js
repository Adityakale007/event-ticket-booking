import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db.js';
import { createServices } from '../src/services.js';
let db, dir, path, service, admin, alice, bob, now;
const secret = 'test-secret-at-least-thirty-two-characters';
const sample = (overrides = {}) => ({ eventCode: 'JAZZ-01', name: 'Jazz Night', venue: 'City Hall', category: 'concert', dateTime: '2030-06-01T18:00:00Z', ticketPrice: 499.50, seatsAvailable: 5, ...overrides });
const fail = (fn, status, code) => assert.throws(fn, e => e.status === status && e.code === code);
beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'ticket-test-'));
    path = join(dir, 'test.sqlite');
    db = openDatabase(path);
    now = Date.parse('2030-05-01T00:00:00Z');
    service = createServices(db, { secret, clock: () => now });
    admin = service.createAdmin({ name: 'Admin', email: 'admin@example.test', password: 'password123' });
    alice = service.register({ name: 'Alice', email: 'alice@example.test', password: 'password123' }).user;
    bob = service.register({ name: 'Bob', email: 'bob@example.test', password: 'password123' }).user;
});
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
test('register normalizes email, cannot self-assign admin and never returns hash', () => {
    const { user, token } = service.register({ name: 'Charlie', email: ' CHARLIE@EXAMPLE.TEST ', password: 'pass12345', role: 'admin' });
    assert.equal(user.email, 'charlie@example.test');
    assert.equal(user.role, 'user');
    assert.equal(user.passwordHash, undefined);
    assert.equal(service.authenticate(token).id, user.id);
});
test('invalid registration and duplicate email rejected', () => {
    fail(() => service.register({ name: '', email: 'not-an-email', password: 'x' }), 400, 'VALIDATION');
    fail(() => service.register({ name: 'Alice again', email: 'ALICE@example.test', password: 'password123' }), 409, 'EMAIL_EXISTS');
});
test('login checks password, missing user and token tampering', () => {
    const { token, user } = service.login({ email: alice.email, password: 'password123' });
    assert.equal(user.id, alice.id);
    assert.equal(service.authenticate(token).id, alice.id);
    fail(() => service.login({ email: alice.email, password: 'wrong' }), 401, 'INVALID_CREDENTIALS');
    fail(() => service.login({ email: 'nobody@example.test', password: 'wrong' }), 401, 'INVALID_CREDENTIALS');
    fail(() => service.authenticate(token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A')), 401, 'UNAUTHORIZED');
    now += 25 * 60 * 60 * 1000;
    fail(() => service.authenticate(token), 401, 'UNAUTHORIZED');
});
test('admin only create/update/delete/add seats', () => {
    const event = service.createEvent(admin, sample());
    for (const fn of [() => service.createEvent(alice, sample()), () => service.updateEvent(alice, event.id, { name: 'X' }), () => service.deleteEvent(alice, event.id), () => service.addSeats(alice, event.id, { seats: 1 })])
        fail(fn, 403, 'FORBIDDEN');
});
test('unique event code is case insensitive on create and update', () => {
    const first = service.createEvent(admin, sample());
    const second = service.createEvent(admin, sample({ eventCode: 'OTHER' }));
    fail(() => service.createEvent(admin, sample({ eventCode: ' jazz-01 ' })), 409, 'EVENT_CODE_EXISTS');
    fail(() => service.updateEvent(admin, second.id, { eventCode: 'JAZZ-01' }), 409, 'EVENT_CODE_EXISTS');
    assert.equal(service.updateEvent(admin, first.id, { name: 'Jazz Live', eventCode: 'jazz-01' }).name, 'Jazz Live');
});
test('invalid dates, prices and seat counts rejected', () => {
    for (const fields of [{ dateTime: 'bad' }, { dateTime: '2030-02-30T12:00:00Z' }, { dateTime: '2030-01-01T12:00:00' }, { ticketPrice: -1 }, { ticketPrice: 1.234 }, { ticketPrice: '10' }, { seatsAvailable: -1 }, { seatsAvailable: 1.5 }, { category: '' }])
        fail(() => service.createEvent(admin, sample(fields)), 400, 'VALIDATION');
});
test('list upcoming and filter by all fields, case-insensitive, inclusive boundaries', () => {
    const e = service.createEvent(admin, sample());
    service.createEvent(admin, sample({ eventCode: 'B', name: 'Tech Conf', category: 'conference', ticketPrice: 1500, dateTime: '2030-07-01T18:00:00Z' }));
    service.createEvent(admin, sample({ eventCode: 'PAST', dateTime: '2030-01-01T00:00:00Z' }));
    assert.equal(service.listEvents(alice).length, 2);
    const results = service.listEvents(alice, { name: 'jazz', venue: 'CITY', category: 'concert', from: '2030-06-01T18:00:00Z', to: '2030-06-01T18:00:00Z', minPrice: '499.50', maxPrice: '499.50' });
    assert.deepEqual(results.map(x => x.id), [e.id]);
    fail(() => service.listEvents(alice, { minPrice: '500', maxPrice: '10' }), 400, 'VALIDATION');
    fail(() => service.listEvents(alice, { includePast: 'true' }), 403, 'FORBIDDEN');
    assert.equal(service.listEvents(admin, { includePast: 'true' }).length, 3);
});
test('booking records snapshot price and time, decrements available seats and isolates user bookings', () => {
    const e = service.createEvent(admin, sample());
    const b = service.book(alice, e.id, { tickets: 2 });
    assert.equal(b.tickets, 2);
    assert.equal(b.totalPrice, 999);
    assert.equal(b.status, 'confirmed');
    assert.equal(b.bookedAt, new Date(now).toISOString());
    assert.equal(b.userId, alice.id);
    assert.equal(b.eventId, e.id);
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 3);
    service.updateEvent(admin, e.id, { ticketPrice: 2000 });
    assert.equal(service.myBookings(alice)[0].totalPrice, 999);
    assert.equal(service.myBookings(bob).length, 0);
});
test('bad ticket counts and overbooking never change inventory or create records', () => {
    const e = service.createEvent(admin, sample());
    for (const tickets of [0, -1, 1.5, '2', null, NaN, Infinity])
        fail(() => service.book(alice, e.id, { tickets }), 400, 'VALIDATION');
    fail(() => service.book(alice, e.id, { tickets: 6 }), 409, 'INSUFFICIENT_SEATS');
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 5);
    assert.equal(service.myBookings(alice).length, 0);
    service.book(alice, e.id, { tickets: 5 });
    fail(() => service.book(bob, e.id, { tickets: 1 }), 409, 'INSUFFICIENT_SEATS');
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 0);
});
test('past or exactly starting events cannot be booked', () => {
    const e = service.createEvent(admin, sample({ dateTime: new Date(now).toISOString() }));
    fail(() => service.book(alice, e.id, { tickets: 1 }), 409, 'EVENT_STARTED');
    assert.equal(service.myBookings(alice).length, 0);
});
test('owner cancellation restores seats once; other users and admins cannot cancel', () => {
    const e = service.createEvent(admin, sample());
    const b = service.book(alice, e.id, { tickets: 3 });
    fail(() => service.cancel(bob, b.id), 403, 'FORBIDDEN');
    fail(() => service.cancel(admin, b.id), 403, 'FORBIDDEN');
    assert.equal(service.cancel(alice, b.id).status, 'cancelled');
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 5);
    fail(() => service.cancel(alice, b.id), 409, 'ALREADY_CANCELLED');
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 5);
});
test('cancel at event start rejected without state change', () => {
    const e = service.createEvent(admin, sample());
    const b = service.book(alice, e.id, { tickets: 2 });
    now = Date.parse(e.dateTime);
    fail(() => service.cancel(alice, b.id), 409, 'EVENT_STARTED');
    assert.equal(service.myBookings(alice)[0].status, 'confirmed');
    assert.equal(service.listEvents(admin, { includePast: 'true' })[0].seatsAvailable, 3);
});
test('admin can add positive whole seats only', () => {
    const e = service.createEvent(admin, sample());
    for (const seats of [0, -1, 1.5, '50'])
        fail(() => service.addSeats(admin, e.id, { seats }), 400, 'VALIDATION');
    assert.equal(service.addSeats(admin, e.id, { seats: 50 }).seatsAvailable, 55);
});
test('deleted event disappears but historical booking remains cancellable', () => {
    const e = service.createEvent(admin, sample());
    const b = service.book(alice, e.id, { tickets: 2 });
    service.deleteEvent(admin, e.id);
    assert.equal(service.listEvents(alice).length, 0);
    fail(() => service.book(alice, e.id, { tickets: 1 }), 404, 'EVENT_NOT_FOUND');
    assert.equal(service.myBookings(alice)[0].event.name, 'Jazz Night');
    assert.equal(service.cancel(alice, b.id).status, 'cancelled');
    fail(() => service.createEvent(admin, sample()), 409, 'EVENT_CODE_EXISTS');
});
test('not found events and bookings return clear 404', () => {
    for (const fn of [() => service.updateEvent(admin, 'missing', { name: 'X' }), () => service.deleteEvent(admin, 'missing'), () => service.addSeats(admin, 'missing', { seats: 1 }), () => service.book(alice, 'missing', { tickets: 1 }), () => service.cancel(alice, 'missing')])
        fail(fn, 404, fn.toString().includes('cancel') ? 'BOOKING_NOT_FOUND' : 'EVENT_NOT_FOUND');
});
test('database persists and independent connection sees committed inventory', () => {
    const e = service.createEvent(admin, sample());
    service.book(alice, e.id, { tickets: 4 });
    const other = openDatabase(path);
    try {
        const second = createServices(other, { secret, clock: () => now });
        assert.equal(second.listEvents(bob)[0].seatsAvailable, 1);
        fail(() => second.book(bob, e.id, { tickets: 2 }), 409, 'INSUFFICIENT_SEATS');
        assert.equal(second.book(bob, e.id, { tickets: 1 }).status, 'confirmed');
        assert.equal(service.listEvents(alice)[0].seatsAvailable, 0);
    }
    finally {
        other.close();
    }
});
test('booking transaction rolls back inventory if booking insert fails', () => {
    const e = service.createEvent(admin, sample());
    db.exec("CREATE TRIGGER reject_booking BEFORE INSERT ON bookings BEGIN SELECT RAISE(ABORT, 'forced insert failure'); END;");
    assert.throws(() => service.book(alice, e.id, { tickets: 2 }), /forced insert failure/);
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 5);
});
test('cancellation transaction rolls back status if seat restoration fails', () => {
    const e = service.createEvent(admin, sample());
    const b = service.book(alice, e.id, { tickets: 2 });
    db.exec("CREATE TRIGGER reject_restore BEFORE UPDATE OF seats_available ON events BEGIN SELECT RAISE(ABORT, 'forced restoration failure'); END;");
    assert.throws(() => service.cancel(alice, b.id), /forced restoration failure/);
    assert.equal(service.myBookings(alice)[0].status, 'confirmed');
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 3);
});
test('capacity limit counts confirmed tickets and cancellation cannot exceed it', () => {
    const e = service.createEvent(admin, sample({ seatsAvailable: 1000000 }));
    const b = service.book(alice, e.id, { tickets: 10 });
    fail(() => service.addSeats(admin, e.id, { seats: 1 }), 400, 'VALIDATION');
    fail(() => service.updateEvent(admin, e.id, { seatsAvailable: 1000000 }), 400, 'VALIDATION');
    assert.equal(service.cancel(alice, b.id).status, 'cancelled');
    assert.equal(service.listEvents(alice)[0].seatsAvailable, 1000000);
});
