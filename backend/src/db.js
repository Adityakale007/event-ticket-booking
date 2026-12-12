import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function openDatabase(filename) {
    if (filename === ':memory:')
        throw new Error('A persistent database file is required');
    mkdirSync(dirname(filename), { recursive: true });
    const db = new DatabaseSync(filename);
    db.exec(`PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('user','admin'))
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, event_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL, date_time TEXT NOT NULL,
      price_minor INTEGER NOT NULL CHECK(price_minor BETWEEN 0 AND 100000000),
      seats_available INTEGER NOT NULL CHECK(seats_available >= 0), deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), event_id TEXT NOT NULL REFERENCES events(id),
      tickets INTEGER NOT NULL CHECK(tickets > 0), total_minor INTEGER NOT NULL CHECK(total_minor >= 0),
      booked_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('confirmed','cancelled')), cancelled_at TEXT
    );
    CREATE INDEX IF NOT EXISTS events_date ON events(date_time);
    CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id, booked_at);
    CREATE INDEX IF NOT EXISTS bookings_event ON bookings(event_id);
  `);
    return db;
}
// Acquire a write lock before reading inventory; all operations commit together.
export function transaction(db, work) {
    db.exec('BEGIN IMMEDIATE');
    try {
        const result = work();
        db.exec('COMMIT');
        return result;
    }
    catch (error) {
        db.exec('ROLLBACK');
        throw error;
    }
}
