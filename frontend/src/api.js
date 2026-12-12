export async function request(path, { method = 'GET', body, token, signal } = {}) {
    const response = await fetch(`/api${path}`, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        const error = new Error(data?.error?.message || `Request failed (${response.status}).`);
        error.status = response.status;
        error.code = data?.error?.code;
        throw error;
    }
    if (data === null)
        throw new Error('The API returned an unexpected response. Check that the backend is running.');
    return data;
}
export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
export const formatDate = value => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const started = value => new Date(value).getTime() <= Date.now();
export function localInput(value) { const d = new Date(value); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
export function searchQuery(filters) { const q = new URLSearchParams(); for (const [k, v] of Object.entries(filters)) {
    if (v !== '' && v !== undefined)
        q.set(k, ['from', 'to'].includes(k) ? new Date(v).toISOString() : v);
} return q.toString(); }
