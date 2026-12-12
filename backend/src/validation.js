import { invalid } from './errors.js';
export function object(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        invalid('Request body must be a JSON object.');
    return value;
}
export function text(value, label, max = 120) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
        invalid(`${label} must contain 1–${max} characters.`);
    return value.trim();
}
export function email(value) {
    const normalized = text(value, 'Email', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))
        invalid('Enter a valid email address.');
    return normalized;
}
export function password(value) {
    if (typeof value !== 'string' || value.length < 8 || value.length > 128)
        invalid('Password must contain 8–128 characters.');
    return value;
}
export function integer(value, label, min = 1, max = 1000000) {
    if (!Number.isSafeInteger(value) || value < min || value > max)
        invalid(`${label} must be a whole number between ${min} and ${max}.`);
    return value;
}
export function price(value, label = 'Ticket price') {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1000000 || Math.abs(value * 100 - Math.round(value * 100)) > 0.000001)
        invalid(`${label} must be between 0 and 1,000,000 with at most two decimal places.`);
    return Math.round(value * 100);
}
export function dateTime(value, label = 'Date and time') {
    const m = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
    if (!m)
        invalid(`${label} must be an ISO 8601 date-time with a timezone.`);
    const [y, mo, d, h, mi, s] = m.slice(1, 7).map(x => Number(x || 0));
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const ms = Date.parse(value);
    if (y < 1000 || y > 9998 || mo < 1 || mo > 12 || d < 1 || d > days[mo - 1] || h > 23 || mi > 59 || s > 59 || !Number.isFinite(ms))
        invalid(`${label} is not a valid date-time.`);
    return new Date(ms).toISOString();
}
export function eventInput(body) {
    object(body);
    return { eventCode: text(body.eventCode, 'Event code', 40).toUpperCase(), name: text(body.name, 'Name'), venue: text(body.venue, 'Venue', 180), category: text(body.category, 'Category', 60).toLowerCase(), dateTime: dateTime(body.dateTime), ticketPrice: price(body.ticketPrice), seatsAvailable: integer(body.seatsAvailable, 'Seats available', 0) };
}
