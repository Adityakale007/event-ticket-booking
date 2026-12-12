import React from 'react';
import { request, money, formatDate, started, searchQuery } from './api.js';
import { Brand, Notice, Field, SelectField, Empty, EventCard, Dialog, EventEditor, categories } from './components.jsx';
const emptyFilters = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };
const readSession = () => { try {
    const s = JSON.parse(sessionStorage.getItem('eventory-session') || 'null');
    return s?.token && s?.user ? s : null;
}
catch {
    return null;
} };
const initialAuth = { name: '', email: '', password: '' };
export default class App extends React.Component {
    state = { session: readSession(), page: 'events', authMode: 'login', auth: { ...initialAuth }, events: [], bookings: [], filters: { ...emptyFilters }, activeFilters: { ...emptyFilters }, loading: false, busy: false, error: '', success: '', modal: null, modalError: '', quantity: 1, seatCount: 10, tick: 0 };
    requestId = 0;
    componentDidMount() { if (this.state.session)
        this.refresh(); this.timer = setInterval(() => this.setState(s => ({ tick: s.tick + 1 })), 15000); }
    componentWillUnmount() { clearInterval(this.timer); this.requestId++; }
    api = (path, options = {}) => request(path, { ...options, token: this.state.session?.token });
    onError = error => { if (error.status === 401 && this.state.session) {
        this.signOut('Your session expired. Please sign in again.');
        return true;
    } return false; };
    signOut = (error = '') => { this.requestId++; sessionStorage.removeItem('eventory-session'); this.setState({ session: null, authMode: 'login', page: 'events', events: [], bookings: [], modal: null, busy: false, loading: false, auth: { ...initialAuth }, filters: { ...emptyFilters }, activeFilters: { ...emptyFilters }, error, success: '' }); };
    authenticate = async (e) => { e.preventDefault(); if (this.state.busy)
        return; this.setState({ busy: true, error: '' }); try {
        const session = await request(`/auth/${this.state.authMode}`, { method: 'POST', body: this.state.auth });
        sessionStorage.setItem('eventory-session', JSON.stringify(session));
        this.setState({ session, auth: { ...initialAuth }, busy: false }, this.refresh);
    }
    catch (error) {
        this.setState({ error: error.message, busy: false });
    } };
    changeAuth = key => e => { const value = e.target.value; this.setState(s => ({ auth: { ...s.auth, [key]: value } })); };
    navigate = page => { this.setState({ page, error: '', success: '', modal: null }, this.refresh); };
    refresh = async () => { if (!this.state.session)
        return; const id = ++this.requestId; const page = this.state.page; this.setState({ loading: true, error: '' }); try {
        const results = page === 'bookings' ? await this.api('/bookings/me') : await this.api(page === 'admin' ? '/events?includePast=true' : `/events/search?${searchQuery(this.state.activeFilters)}`);
        if (id === this.requestId)
            this.setState({ [page === 'bookings' ? 'bookings' : 'events']: results, loading: false });
    }
    catch (error) {
        if (id === this.requestId && !this.onError(error))
            this.setState({ error: error.message, loading: false });
    } };
    changeFilter = key => e => { const value = e.target.value; this.setState(s => ({ filters: { ...s.filters, [key]: value } })); };
    applyFilters = e => { e.preventDefault(); this.setState(s => ({ activeFilters: { ...s.filters }, success: '' }), this.refresh); };
    clearFilters = () => this.setState({ filters: { ...emptyFilters }, activeFilters: { ...emptyFilters }, success: '' }, this.refresh);
    open = (kind, item = null) => this.setState({ modal: { kind, item }, modalError: '', quantity: 1, seatCount: 10, success: '' });
    close = () => { if (!this.state.busy)
        this.setState({ modal: null, modalError: '' }); };
    mutate = async (path, method, body, message) => { if (this.state.busy)
        return; this.setState({ busy: true, modalError: '' }); try {
        await this.api(path, { method, body });
        this.setState({ modal: null, busy: false, success: message }, this.refresh);
    }
    catch (error) {
        if (!this.onError(error))
            this.setState({ busy: false, modalError: error.message });
    } };
    renderAuth() { const s = this.state, register = s.authMode === 'register'; return <div className="auth-layout"><aside className="auth-art"><Brand /><div className="auth-message"><p className="eyebrow">GOOD THINGS ARE HAPPENING.</p><h1>Make time<br />for <em>experiences.</em></h1><p>From front-row moments to new connections. Find the event, claim your seat, and make it memorable.</p><div className="auth-rings"><span>✳</span></div></div><div className="auth-bottom">EVENT DISCOVERY <span>01 / 01</span></div></aside><main className="auth-main"><div className="auth-form"><div className="mobile-brand"><Brand /></div><p className="eyebrow">YOUR NEXT GREAT MEMORY</p><h1>{register ? 'Create an account' : 'Welcome back.'}</h1><p className="subtle">{register ? 'Sign up to discover and book your next event.' : 'Sign in to discover events and manage your tickets.'}</p><Notice error={s.error}/><form className="form-stack" onSubmit={this.authenticate}>{register && <Field label="Full name" autoComplete="name" required maxLength={120} value={s.auth.name} onChange={this.changeAuth('name')} placeholder="Your name"/>}<Field label="Email address" type="email" autoComplete="email" required value={s.auth.email} onChange={this.changeAuth('email')} placeholder="you@example.com"/><Field label="Password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} maxLength={128} required value={s.auth.password} onChange={this.changeAuth('password')} placeholder={register ? 'At least 8 characters' : 'Enter your password'}/><button className="primary wide" disabled={s.busy}>{s.busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <span>↗</span></button></form><p className="auth-toggle">{register ? 'Already have an account?' : 'New to Eventory?'} <button className="text-button" onClick={() => this.setState({ authMode: register ? 'login' : 'register', error: '', auth: { ...initialAuth } })}>{register ? 'Sign in' : 'Create account'}</button></p></div></main></div>; }
    renderFilters() { const s = this.state; return <form className="filters" onSubmit={this.applyFilters}><div className="filter-top"><div><h2>Find your next event</h2><p className="subtle">Search by name, place, date or budget.</p></div><button type="button" className="text-button" onClick={this.clearFilters}>Reset filters</button></div><div className="filter-grid"><Field label="Event name" value={s.filters.name} onChange={this.changeFilter('name')} placeholder="e.g. Jazz, summit"/><Field label="Venue" value={s.filters.venue} onChange={this.changeFilter('venue')} placeholder="Any location"/><SelectField label="Category" value={s.filters.category} onChange={this.changeFilter('category')}><option value="">All categories</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}</SelectField><Field label="From date & time" type="datetime-local" value={s.filters.from} onChange={this.changeFilter('from')}/><Field label="To date & time" type="datetime-local" value={s.filters.to} onChange={this.changeFilter('to')}/><Field label="Min price (₹)" type="number" min="0" step="0.01" placeholder="0" value={s.filters.minPrice} onChange={this.changeFilter('minPrice')}/><Field label="Max price (₹)" type="number" min="0" step="0.01" placeholder="Any" value={s.filters.maxPrice} onChange={this.changeFilter('maxPrice')}/><button className="primary search-button" disabled={s.loading}>Search events <span>↗</span></button></div></form>; }
    renderEvents() { const s = this.state; return <><section className="hero"><div className="hero-copy"><p className="eyebrow">THE CITY IS YOUR STAGE / 01</p><h1>Go where the<br /><em>good times are.</em></h1><p>Discover something new. Grab a ticket. Be there.</p></div><div className="hero-visual" aria-hidden="true"><span className="hero-circle circle-a"/><span className="hero-circle circle-b"/><span className="hero-circle circle-c"/><span className="hero-star">✳</span><span className="hero-caption">LIVE MORE.<br />BOOK BETTER.</span></div></section>{this.renderFilters()}<div className="section-heading"><div><p className="eyebrow">WHAT'S ON</p><h2>Upcoming events</h2></div><span className="subtle">{s.events.length} {s.events.length === 1 ? 'event' : 'events'} found</span></div>{s.loading ? <div className="loading" role="status">Loading events…</div> : s.events.length ? <div className="event-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">{s.events.map(event => <EventCard key={event.id} event={event} onBook={item => this.open('book', item)}/>)}</div> : <Empty title="No events found" description="Try changing your search or clearing the filters." action={<button className="secondary" onClick={this.clearFilters}>Clear filters</button>}/>}</>; }
    renderBookings() { const s = this.state; return <><div className="page-heading"><p className="eyebrow">YOUR TICKET WALLET / 02</p><h1>My bookings<span>.</span></h1><p className="subtle">Everything you've booked, all in one place.</p></div>{s.loading ? <div className="loading">Loading bookings…</div> : s.bookings.length ? <div className="booking-list">{s.bookings.map(b => <article className="booking-card" key={b.id}><div className="ticket-icon">✳</div><div className="booking-info"><span className={`status ${b.status}`}>{b.status}</span><h3>{b.event.name}</h3><p>{formatDate(b.event.dateTime)} · {b.event.venue}</p><p>{b.tickets} {b.tickets === 1 ? 'ticket' : 'tickets'} · Booked {formatDate(b.bookedAt)}</p>{b.event.deleted && <p>Event removed from listings.</p>}<small>Booking ID: {b.id}</small></div><div className="booking-side"><strong>{money(b.totalPrice)}</strong>{b.status === 'confirmed' && !started(b.event.dateTime) ? <button className="secondary danger" onClick={() => this.open('cancel', b)}>Cancel booking</button> : <span className="subtle">{b.status === 'cancelled' ? 'Cancelled' : 'Event started'}</span>}</div></article>)}</div> : <Empty title="Your next memory awaits" description="Book an event and your tickets will appear here." action={<button className="primary" onClick={() => this.navigate('events')}>Explore events ↗</button>}/>}</>; }
    renderAdmin() { const s = this.state; return <><div className="page-heading admin-heading"><div><p className="eyebrow">MANAGEMENT / 03</p><h1>Event studio<span>.</span></h1><p className="subtle">Create events, update details and manage available seats.</p></div><button className="primary" onClick={() => this.open('create')}>+ New event</button></div><div className="stats-grid"><div><span>LISTED EVENTS</span><strong>{s.events.length}</strong></div><div><span>UPCOMING</span><strong>{s.events.filter(e => !started(e.dateTime)).length}</strong></div><div><span>AVAILABLE SEATS (UPCOMING)</span><strong>{s.events.filter(e => !started(e.dateTime)).reduce((n, e) => n + e.seatsAvailable, 0)}</strong></div></div>{s.loading ? <div className="loading">Loading events…</div> : s.events.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Event / code</th><th>Starts</th><th>Price</th><th>Seats</th><th>Actions</th></tr></thead><tbody>{s.events.map(e => <tr key={e.id}><td><strong>{e.name}</strong><small>{e.eventCode} · {e.category}</small></td><td>{formatDate(e.dateTime)}{started(e.dateTime) && <small>Started</small>}</td><td>{money(e.ticketPrice)}</td><td>{e.seatsAvailable}</td><td><div className="table-actions"><button className="secondary compact" onClick={() => this.open('edit', e)}>Edit</button><button className="secondary compact" onClick={() => this.open('seats', e)}>+ Seats</button><button className="secondary compact danger" onClick={() => this.open('delete', e)}>Delete</button></div></td></tr>)}</tbody></table></div> : <Empty title="Create your first event" description="Add event details to start selling tickets." action={<button className="primary" onClick={() => this.open('create')}>New event</button>}/>}</>; }
    renderModal() {
        const s = this.state;
        if (!s.modal)
            return null;
        const { kind, item } = s.modal;
        let title, content;
        if (kind === 'book') {
            title = 'Reserve your spot';
            content = <form className="form-stack" onSubmit={e => { e.preventDefault(); this.mutate(`/events/${item.id}/book`, 'POST', { tickets: Number(s.quantity) }, 'Booking confirmed! Find your tickets in My bookings.'); }}><div className="modal-event"><h3>{item.name}</h3><p>{formatDate(item.dateTime)} · {item.venue}</p><p>{item.seatsAvailable} seats available</p></div><Field label="Number of tickets" type="number" min="1" max={item.seatsAvailable} step="1" required value={s.quantity} onChange={e => this.setState({ quantity: e.target.value })}/><div className="total"><span>Total price</span><strong>{money(item.ticketPrice * (Number(s.quantity) || 0))}</strong></div><button className="primary wide" disabled={s.busy || started(item.dateTime) || !Number.isInteger(Number(s.quantity)) || Number(s.quantity) < 1 || Number(s.quantity) > item.seatsAvailable}>{s.busy ? 'Booking…' : 'Confirm booking ↗'}</button></form>;
        }
        else if (kind === 'create' || kind === 'edit') {
            title = kind === 'create' ? 'Create event' : 'Edit event';
            content = <EventEditor event={item} busy={s.busy} onSave={body => this.mutate(kind === 'create' ? '/events' : `/events/${item.id}`, kind === 'create' ? 'POST' : 'PUT', body, 'Event saved successfully.')}/>;
        }
        else if (kind === 'seats') {
            title = 'Add seats';
            content = <form className="form-stack" onSubmit={e => { e.preventDefault(); this.mutate(`/events/${item.id}/add-seats`, 'POST', { seats: Number(s.seatCount) }, 'Available seats updated.'); }}><p className="subtle">{item.name} currently has {item.seatsAvailable} available seats.</p><Field label="Additional seats" type="number" min="1" max="1000000" step="1" required value={s.seatCount} onChange={e => this.setState({ seatCount: e.target.value })}/><button className="primary wide" disabled={s.busy}>{s.busy ? 'Updating…' : 'Add seats'}</button></form>;
        }
        else if (kind === 'delete') {
            title = 'Remove event?';
            content = <><p className="subtle">Remove {item.name} from event listings? Existing bookings will remain in user histories and may be cancelled before the event starts.</p><div className="modal-actions"><button className="secondary" disabled={s.busy} onClick={this.close}>Keep event</button><button className="danger-fill" disabled={s.busy} onClick={() => this.mutate(`/events/${item.id}`, 'DELETE', undefined, 'Event removed from listings.')}>Remove event</button></div></>;
        }
        else {
            title = 'Cancel booking?';
            content = <><p className="subtle">Cancel {item.tickets} ticket(s) for {item.event.name}? The seats will become available again. This action cannot be undone.</p><div className="modal-actions"><button className="secondary" disabled={s.busy} onClick={this.close}>Keep tickets</button><button className="danger-fill" disabled={s.busy} onClick={() => this.mutate(`/bookings/${item.id}/cancel`, 'POST', {}, 'Booking cancelled. Seats have been returned.')}>Cancel booking</button></div></>;
        }
        return <Dialog title={title} onClose={this.close} busy={s.busy}><Notice error={s.modalError}/>{content}</Dialog>;
    }
    render() { const s = this.state; if (!s.session)
        return this.renderAuth(); const user = s.session.user; return <div className="app-shell"><header className="site-header"><div className="header-inner"><button className="brand-button" onClick={() => this.navigate('events')} aria-label="Eventory home"><Brand /></button><nav aria-label="Main navigation"><button className={s.page === 'events' ? 'active' : ''} onClick={() => this.navigate('events')}>Explore</button><button className={s.page === 'bookings' ? 'active' : ''} onClick={() => this.navigate('bookings')}>My bookings</button>{user.role === 'admin' && <button className={s.page === 'admin' ? 'active' : ''} onClick={() => this.navigate('admin')}>Admin studio</button>}</nav><div className="account"><span className="avatar">{user.name.charAt(0).toUpperCase()}</span><span className="account-name">{user.name}<small>{user.role}</small></span><button className="text-button" onClick={() => this.signOut()} disabled={s.busy}>Sign out</button></div></div></header><main className="main-content"><Notice error={s.error} success={s.success}/>{s.page === 'events' ? this.renderEvents() : s.page === 'bookings' ? this.renderBookings() : this.renderAdmin()}</main><footer><span>eventory. / Experiences, booked.</span><span>Make time for what matters. ✳</span></footer>{this.renderModal()}</div>; }
}
