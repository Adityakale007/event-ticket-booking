import { config } from './config.js';
import { openDatabase } from './db.js';
import { createServices } from './services.js';
const db = openDatabase(config.dbPath);
try {
    const service = createServices(db, { secret: config.secret });
    const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
    if (!email || !password)
        throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding.');
    let admin;
    try {
        admin = service.createAdmin({ name: process.env.ADMIN_NAME || 'Event Administrator', email, password });
    }
    catch (error) {
        if (error.code !== 'EMAIL_EXISTS')
            throw error;
        admin = service.login({ email, password }).user;
        if (admin.role !== 'admin')
            throw new Error('Seed email belongs to a regular user; choose another email.');
    }
    const examples = [['SOUND-01', 'Midnight Sound Sessions', 'The Open Air Arena', 'concert', 999, 120, 4], ['TECH-02', 'Future Forward Summit', 'Convention Centre', 'conference', 1499, 80, 7], ['PLAY-03', 'Under the Stadium Lights', 'City Sports Ground', 'sports', 599, 45, 10], ['STAGE-04', 'Stories After Dark', 'Black Box Theatre', 'theatre', 749, 0, 12], ['ART-05', 'The Sunday Creative Lab', 'Studio 18', 'workshop', 399, 35, 15], ['JAZZ-06', 'Blue Hour Jazz Social', 'The Listening Room', 'concert', 899, 60, 19]];
    for (const [eventCode, name, venue, category, ticketPrice, seatsAvailable, days] of examples) {
        try {
            const date = new Date(Date.now() + days * 86400000);
            date.setUTCHours(13, 30, 0, 0);
            service.createEvent(admin, { eventCode, name, venue, category, ticketPrice, seatsAvailable, dateTime: date.toISOString() });
        }
        catch (error) {
            if (error.code !== 'EVENT_CODE_EXISTS')
                throw error;
        }
    }
    console.log(`Seed complete. Admin account: ${admin.email}. Existing events were not modified.`);
}
finally {
    db.close();
}
