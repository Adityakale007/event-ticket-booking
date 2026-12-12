import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
if (existsSync('.env'))
    process.loadEnvFile('.env');
const base = process.env.SCREENSHOT_BASE_URL || 'http://127.0.0.1:5173';
const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
if (!email || !password)
    throw new Error('Run npm run setup and npm run seed first.');
const output = resolve('docs/screenshots');
mkdirSync(output, { recursive: true });
const unique = Date.now().toString(36).toUpperCase(), eventName = `Demo Event ${unique}`, eventCode = `SMOKE-${unique}`;
const report = [];
const note = s => { report.push(s); console.log(s); };
const browser = await chromium.launch({ headless: true });
let adminToken, eventId;
let userToken, bookingId;
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: 'Asia/Kolkata' });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));
const btn = (name, scope = page) => scope.getByRole('button', { name, exact: true });
const screen = async (name, target = page) => { await target.screenshot({ path: resolve(output, name + '.png'), fullPage: true, animations: 'disabled' }); };
const wait = async (locator) => locator.waitFor({ state: 'visible' });
async function login(email, password) { await page.getByLabel('Email address').fill(email); await page.getByLabel('Password').fill(password); await btn('Sign in ↗').click(); await wait(page.getByRole('heading', { name: 'Upcoming events' })); await wait(page.locator('.event-card').first()); }
const getSession = target => target.evaluate(() => JSON.parse(sessionStorage.getItem('eventory-session')));
const api = async (path, method, token, body) => { const r = await context.request.fetch(`${base}/api${path}`, { method, headers: { Authorization: `Bearer ${token}` }, ...(body === undefined ? {} : { data: body }) }); if (!r.ok())
    throw new Error(`Cleanup request ${path}: ${r.status()}`); return r.json(); };
try {
    await page.goto(base);
    await wait(page.getByRole('heading', { name: 'Welcome back.' }));
    await screen('01-login');
    await login(email, password);
    adminToken = (await getSession(page)).token;
    await screen('02-dashboard');
    await btn('Admin studio').click();
    await wait(page.locator('.admin-table tbody tr').first());
    await screen('05-admin');
    await btn('+ New event').click();
    let dialog = page.getByRole('dialog');
    await wait(dialog);
    await screen('06-create-event');
    await dialog.getByLabel('Event name').fill(eventName);
    await dialog.getByLabel('Event code').fill(eventCode);
    await dialog.getByLabel('Venue').fill('Smoke Test Venue');
    await dialog.getByLabel('Category').selectOption('concert');
    const date = new Date(Date.now() + 3 * 86400000);
    const local = await page.evaluate(ms => { const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }, date.getTime());
    await dialog.getByLabel('Date and time (local)').fill(local);
    await dialog.getByLabel('Ticket price (₹)').fill('250');
    await dialog.getByLabel('Available seats').fill('5');
    await btn('Save event', dialog).click();
    let row = page.getByRole('row').filter({ hasText: eventCode });
    await wait(row);
    eventId = (await api('/events?includePast=true', 'GET', adminToken)).find(e => e.eventCode === eventCode).id;
    await btn('Edit', row).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel('Ticket price (₹)').fill('300');
    await btn('Save event', dialog).click();
    await wait(row.getByText('₹300.00', { exact: true }));
    await btn('+ Seats', row).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel('Additional seats').fill('2');
    await btn('Add seats', dialog).click();
    await wait(row.getByRole('cell', { name: '7', exact: true }));
    note('PASS admin create, edit, add seats');
    await btn('Sign out').click();
    await btn('Create account').click();
    await page.getByLabel('Full name').fill('Browser Smoke User');
    await page.getByLabel('Email address').fill(`smoke-${unique.toLowerCase()}@example.test`);
    await page.getByLabel('Password').fill('smoke-only-password-123');
    await btn('Create account ↗').click();
    await wait(page.locator('.event-card').first());
    userToken = (await getSession(page)).token;
    assert.equal((await getSession(page)).user.role, 'user');
    assert.equal(await btn('Admin studio').count(), 0);
    await page.getByLabel('Event name').fill(eventName);
    await btn('Search events ↗').click();
    let card = page.locator('.event-card').filter({ hasText: eventName });
    await wait(card);
    assert.equal(await page.locator('.event-card').count(), 1);
    await btn('Book tickets ↗', card).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel('Number of tickets').fill('2');
    await screen('03-booking-dialog');
    await btn('Confirm booking ↗', dialog).click();
    await wait(page.getByRole('status').filter({ hasText: 'Booking confirmed' }));
    await wait(card.getByText('5 seats left'));
    await btn('My bookings').click();
    let booking = page.locator('.booking-card').filter({ hasText: eventName });
    await wait(booking);
    await screen('04-my-bookings');
    assert.match(await booking.innerText(), /₹600\.00/);
    bookingId = (await api('/bookings/me', 'GET', userToken)).find(b => b.eventId === eventId).id;
    await btn('Cancel booking', booking).click();
    dialog = page.getByRole('dialog');
    await btn('Cancel booking', dialog).click();
    await wait(booking.getByText('cancelled', { exact: true }));
    assert.equal(await btn('Cancel booking', booking).count(), 0);
    note('PASS register, filter, reserve two tickets, total price, view and cancel');
    await btn('Explore').click();
    await wait(card.getByText('7 seats left'));
    await btn('Reset filters').click();
    await wait(page.locator('.event-card').first());
    await page.setViewportSize({ width: 390, height: 844 });
    await screen('07-mobile-dashboard');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await btn('Sign out').click();
    await login(email, password);
    await btn('Admin studio').click();
    row = page.getByRole('row').filter({ hasText: eventCode });
    await wait(row);
    await btn('Delete', row).click();
    dialog = page.getByRole('dialog');
    await btn('Remove event', dialog).click();
    await row.waitFor({ state: 'detached' });
    eventId = undefined;
    note('PASS mobile layout, seat restoration and admin delete');
    assert.deepEqual(pageErrors, []);
    note('PASS no uncaught browser errors');
}
catch (error) {
    note(`FAIL ${error.message}`);
    throw error;
}
finally {
    // A failure may leave a temporary event or booking; clean up via the real API when possible.
    if (eventId && userToken) {
        try {
            const bookings = await api('/bookings/me', 'GET', userToken);
            for (const b of bookings.filter(b => b.eventId === eventId && b.status === 'confirmed'))
                await api(`/bookings/${b.id}/cancel`, 'POST', userToken, {});
        }
        catch (error) {
            note(`Cleanup warning: ${error.message}`);
        }
    }
    if (eventId && adminToken) {
        try {
            await api(`/events/${eventId}`, 'DELETE', adminToken);
        }
        catch (error) {
            note(`Cleanup warning: ${error.message}`);
        }
    }
    writeFileSync('docs/browser-test-report.txt', `Browser smoke test\n${new Date().toISOString()}\nBase: ${base}\n${report.join('\n')}\n`);
    await browser.close();
}
