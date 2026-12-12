import { randomUUID } from 'node:crypto';
import { transaction } from './db.js';
import { reject, forbidden, unauthorized } from './errors.js';
import * as v from './validation.js';
import { hashPassword, verifyPassword, tokenService } from './security.js';
import { eventSearch } from './event-search.js';
const publicUser = row => ({ id: row.id, name: row.name, email: row.email, role: row.role });
const publicEvent = row => ({ id: row.id, eventCode: row.event_code, name: row.name, venue: row.venue, category: row.category, dateTime: row.date_time, ticketPrice: row.price_minor / 100, seatsAvailable: row.seats_available });
const publicBooking = row => ({ id: row.id, userId: row.user_id, eventId: row.event_id, tickets: row.tickets, totalPrice: row.total_minor / 100, bookedAt: row.booked_at, status: row.status, cancelledAt: row.cancelled_at, event: { id: row.event_id, eventCode: row.event_code, name: row.event_name, venue: row.venue, category: row.category, dateTime: row.date_time, deleted: Boolean(row.deleted_at) } });
const adminOnly = user => { if (user?.role !== 'admin')
    forbidden(); };
const signedIn = user => { if (!user?.id)
    unauthorized(); };
const bookingSelect = `SELECT b.*, e.event_code,e.name AS event_name,e.venue,e.category,e.date_time,e.deleted_at FROM bookings b JOIN events e ON e.id=b.event_id`;
export function createServices(db, { secret, clock = Date.now }) {
    const tokens = tokenService(secret, clock);
    const iso = () => new Date(clock()).toISOString();
    const userByEmail = email => db.prepare('SELECT * FROM users WHERE email=?').get(email);
    const eventById = id => { const row = db.prepare('SELECT * FROM events WHERE id=? AND deleted_at IS NULL').get(id); if (!row)
        reject(404, 'EVENT_NOT_FOUND', 'Event not found.'); return row; };
    const bookingById = id => { const row = db.prepare(`${bookingSelect} WHERE b.id=?`).get(id); if (!row)
        reject(404, 'BOOKING_NOT_FOUND', 'Booking not found.'); return row; };
    const ensureCode = (code, id = '') => { if (db.prepare('SELECT id FROM events WHERE event_code=? AND id<>?').get(code, id))
        reject(409, 'EVENT_CODE_EXISTS', 'This event code is already in use.'); };
    function checkCapacity(id, available) {
        const { reserved } = db.prepare("SELECT COALESCE(SUM(tickets),0) AS reserved FROM bookings WHERE event_id=? AND status='confirmed'").get(id);
        v.integer(available + reserved, 'Total event capacity', 0);
    }
    function createUser(body, role) {
        v.object(body);
        const name = v.text(body.name, 'Name'), email = v.email(body.email), password = v.password(body.password);
        const row = { id: randomUUID(), name, email, role };
        const hash = hashPassword(password);
        return transaction(db, () => { if (userByEmail(email))
            reject(409, 'EMAIL_EXISTS', 'An account with this email already exists.'); db.prepare('INSERT INTO users VALUES (?,?,?,?,?)').run(row.id, name, email, hash, role); return publicUser(row); });
    }
    return {
        register(body) { const user = createUser(body, 'user'); return { user, token: tokens.issue(user.id) }; },
        createAdmin(body) { return createUser(body, 'admin'); },
        login(body) {
            v.object(body);
            const email = v.email(body.email), pw = body.password;
            if (typeof pw !== 'string' || pw.length > 128)
                reject(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
            const row = userByEmail(email);
            if (!row || !verifyPassword(pw, row.password_hash))
                reject(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
            const user = publicUser(row);
            return { user, token: tokens.issue(user.id) };
        },
        authenticate(token) { const id = tokens.verify(token); const row = db.prepare('SELECT * FROM users WHERE id=?').get(id); if (!row)
            unauthorized(); return publicUser(row); },
        createEvent(user, body) {
            adminOnly(user);
            const x = v.eventInput(body), id = randomUUID();
            return transaction(db, () => { ensureCode(x.eventCode); db.prepare('INSERT INTO events (id,event_code,name,venue,category,date_time,price_minor,seats_available) VALUES (?,?,?,?,?,?,?,?)').run(id, x.eventCode, x.name, x.venue, x.category, x.dateTime, x.ticketPrice, x.seatsAvailable); return publicEvent(eventById(id)); });
        },
        listEvents(user, query = {}) {
            signedIn(user);
            const { where, args } = eventSearch(user, query, iso(), adminOnly);
            return db.prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY date_time,id`).all(...args).map(publicEvent);
        },
        updateEvent(user, id, body) {
            adminOnly(user);
            v.object(body);
            return transaction(db, () => { const current = publicEvent(eventById(id)); const x = v.eventInput({ ...current, ...body }); ensureCode(x.eventCode, id); checkCapacity(id, x.seatsAvailable); db.prepare('UPDATE events SET event_code=?,name=?,venue=?,category=?,date_time=?,price_minor=?,seats_available=? WHERE id=?').run(x.eventCode, x.name, x.venue, x.category, x.dateTime, x.ticketPrice, x.seatsAvailable, id); return publicEvent(eventById(id)); });
        },
        deleteEvent(user, id) { adminOnly(user); return transaction(db, () => { eventById(id); db.prepare('UPDATE events SET deleted_at=? WHERE id=?').run(iso(), id); return { id, deleted: true }; }); },
        addSeats(user, id, body) {
            adminOnly(user);
            v.object(body);
            const seats = v.integer(body.seats, 'Seats');
            return transaction(db, () => { const e = eventById(id); checkCapacity(id, e.seats_available + seats); db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(seats, id); return publicEvent(eventById(id)); });
        },
        book(user, id, body) {
            signedIn(user);
            v.object(body);
            const tickets = v.integer(body.tickets, 'Tickets');
            return transaction(db, () => {
                const event = eventById(id), time = iso();
                if (event.date_time <= time)
                    reject(409, 'EVENT_STARTED', 'This event has already started.');
                if (event.seats_available < tickets)
                    reject(409, 'INSUFFICIENT_SEATS', `Only ${event.seats_available} ${event.seats_available === 1 ? 'seat is' : 'seats are'} available.`);
                const changed = db.prepare('UPDATE events SET seats_available=seats_available-? WHERE id=? AND seats_available>=?').run(tickets, id, tickets);
                if (changed.changes !== 1)
                    reject(409, 'INSUFFICIENT_SEATS', 'Not enough seats available.');
                const bid = randomUUID();
                db.prepare("INSERT INTO bookings (id,user_id,event_id,tickets,total_minor,booked_at,status) VALUES (?,?,?,?,?,?,'confirmed')").run(bid, user.id, id, tickets, event.price_minor * tickets, time);
                return publicBooking(bookingById(bid));
            });
        },
        myBookings(user) { signedIn(user); return db.prepare(`${bookingSelect} WHERE b.user_id=? ORDER BY b.booked_at DESC,b.id`).all(user.id).map(publicBooking); },
        cancel(user, id) {
            signedIn(user);
            return transaction(db, () => {
                const b = bookingById(id);
                if (b.user_id !== user.id)
                    forbidden();
                if (b.status !== 'confirmed')
                    reject(409, 'ALREADY_CANCELLED', 'This booking is already cancelled.');
                const time = iso();
                if (b.date_time <= time)
                    reject(409, 'EVENT_STARTED', 'Bookings cannot be cancelled after the event starts.');
                db.prepare("UPDATE bookings SET status='cancelled',cancelled_at=? WHERE id=? AND status='confirmed'").run(time, id);
                db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(b.tickets, b.event_id);
                return publicBooking(bookingById(id));
            });
        }
    };
}
