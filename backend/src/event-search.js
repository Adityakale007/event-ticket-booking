import { invalid } from './errors.js';
import * as v from './validation.js';
// Build parameterized SQL predicates; column names are from a fixed allowlist.
export function eventSearch(user, query, now, requireAdmin) {
    const where = ['deleted_at IS NULL'], args = [];
    if (query.includePast === 'true')
        requireAdmin(user);
    else {
        where.push('date_time > ?');
        args.push(now);
    }
    for (const [key, column] of [['name', 'name'], ['venue', 'venue'], ['category', 'category']]) {
        if (query[key] !== undefined && query[key] !== '') {
            const value = v.text(query[key], key, 180).toLowerCase();
            where.push(`instr(lower(${column}), ?) > 0`);
            args.push(value);
        }
    }
    const from = query.from ? v.dateTime(query.from, 'From') : null, to = query.to ? v.dateTime(query.to, 'To') : null;
    if (from && to && from > to)
        invalid('From date must not be after to date.');
    if (from) {
        where.push('date_time >= ?');
        args.push(from);
    }
    if (to) {
        where.push('date_time <= ?');
        args.push(to);
    }
    const readPrice = key => { const raw = query[key]; if (raw === undefined || raw === '')
        return null; if (typeof raw !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(raw))
        invalid(`${key} must be a valid price.`); return v.price(Number(raw), key); };
    const min = readPrice('minPrice'), max = readPrice('maxPrice');
    if (min !== null && max !== null && min > max)
        invalid('Minimum price must not exceed maximum price.');
    if (min !== null) {
        where.push('price_minor >= ?');
        args.push(min);
    }
    if (max !== null) {
        where.push('price_minor <= ?');
        args.push(max);
    }
    return { where, args };
}
