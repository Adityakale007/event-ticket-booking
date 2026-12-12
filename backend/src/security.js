import { randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { unauthorized } from './errors.js';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const safeEqual = (a, b) => a.length === b.length && timingSafeEqual(a, b);
export function hashPassword(password) {
    const salt = randomBytes(16).toString('hex');
    return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password, stored) {
    const [salt, key] = stored.split(':');
    return safeEqual(scryptSync(password, salt, 64), Buffer.from(key, 'hex'));
}
export function tokenService(secret, clock) {
    if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32)
        throw new Error('JWT_SECRET must be at least 32 bytes.');
    const sign = message => createHmac('sha256', secret).update(message).digest('base64url');
    const header = encode({ alg: 'HS256', typ: 'JWT' });
    return {
        issue(id) { const iat = Math.floor(clock() / 1000); const message = `${header}.${encode({ sub: id, iat, exp: iat + 86400, iss: 'event-ticket-booking' })}`; return `${message}.${sign(message)}`; },
        verify(token) {
            if (typeof token !== 'string' || token.length > 2048)
                unauthorized();
            const parts = token.split('.');
            if (parts.length !== 3 || parts[0] !== header || !safeEqual(Buffer.from(parts[2]), Buffer.from(sign(`${parts[0]}.${parts[1]}`))))
                unauthorized();
            let payload;
            try {
                payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
            }
            catch {
                unauthorized();
            }
            if (!payload || typeof payload.sub !== 'string' || payload.iss !== 'event-ticket-booking' || !Number.isInteger(payload.exp) || payload.exp <= Math.floor(clock() / 1000))
                unauthorized();
            return payload.sub;
        }
    };
}
