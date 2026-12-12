import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request, searchQuery, money, started, localInput } from '../src/api.js';
test('search parameters exclude empty values, preserve zero and encode literal punctuation', () => {
    const params = new URLSearchParams(searchQuery({ name: 'Rock & Roll', venue: '', category: 'concert', minPrice: '0', maxPrice: '', from: '2030-03-01T12:00', to: '' }));
    assert.equal(params.get('name'), 'Rock & Roll');
    assert.equal(params.get('minPrice'), '0');
    assert.equal(params.has('venue'), false);
    assert.equal(params.get('from'), new Date('2030-03-01T12:00').toISOString());
});
test('date conversion and currency formatting', () => { assert.match(money(999.5), /999\.50/); assert.equal(started('2000-01-01T00:00:00Z'), true); assert.equal(started('2999-01-01T00:00:00Z'), false); assert.equal(new Date(localInput('2030-06-01T18:00:00Z')).toISOString(), '2030-06-01T18:00:00.000Z'); });
test('API client serializes JSON, sends Bearer token and exposes server errors', async () => { const original = globalThis.fetch; try {
    globalThis.fetch = async (path, options) => { assert.equal(path, '/api/events/a/book'); assert.equal(options.method, 'POST'); assert.equal(options.headers.Authorization, 'Bearer token'); assert.deepEqual(JSON.parse(options.body), { tickets: 2 }); return new Response(JSON.stringify({ status: 'confirmed' }), { status: 201 }); };
    assert.equal((await request('/events/a/book', { method: 'POST', body: { tickets: 2 }, token: 'token' })).status, 'confirmed');
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'INSUFFICIENT_SEATS', message: 'Only 1 seat.' } }), { status: 409 });
    await assert.rejects(request('/events'), e => e.status === 409 && e.code === 'INSUFFICIENT_SEATS' && e.message === 'Only 1 seat.');
}
finally {
    globalThis.fetch = original;
} });
