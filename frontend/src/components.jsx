import React from 'react';
import { money, formatDate, started, localInput } from './api.js';
export const categories = ['concert', 'conference', 'sports', 'theatre', 'workshop', 'other'];
const marks = { concert: '✳', conference: '◈', sports: '◒', theatre: '✦', workshop: '✺', other: '✧' };
export function CategoryArt({ category }) { const type = categories.includes(category) ? category : 'other'; return <div className={`event-art art-${type}`} aria-hidden="true"><span className="art-caption">EVENTORY / LIVE</span><span className="art-orbit one"/><span className="art-orbit two"/><span className="art-mark">{marks[type]}</span><span className="art-index">{type.toUpperCase()} <span>↗</span></span></div>; }
export function Brand() { return <div className="brand"><span className="brand-mark">✳</span><span>eventory<span className="brand-dot">.</span><small>EXPERIENCES, BOOKED.</small></span></div>; }
export function Notice({ error, success }) { return error ? <div className="notice error" role="alert">{error}</div> : success ? <div className="notice success" role="status">{success}</div> : null; }
export function Field({ label, ...props }) { return <label className="field"><span>{label}</span><input {...props}/></label>; }
export function SelectField({ label, children, ...props }) { return <label className="field"><span>{label}</span><select {...props}>{children}</select></label>; }
export function Empty({ title, description, action }) { return <div className="empty"><div className="empty-icon">✳</div><h3>{title}</h3><p>{description}</p>{action}</div>; }
export function EventCard({ event, onBook }) { const expired = started(event.dateTime); const sold = event.seatsAvailable === 0; return <article className="event-card"><CategoryArt category={event.category}/><div className="card-content"><div className="flex items-center justify-between gap-2"><span className="category-tag">{event.category}</span><span className={`availability ${sold || expired ? 'muted' : event.seatsAvailable < 10 ? 'low' : ''}`}>{expired ? 'Started' : sold ? 'Sold out' : `${event.seatsAvailable} seats left`}</span></div><h3>{event.name}</h3><div className="event-meta"><span>◷</span>{formatDate(event.dateTime)}</div><div className="event-meta"><span>⌖</span>{event.venue}</div><div className="card-footer"><div><small>PER TICKET</small><strong>{money(event.ticketPrice)}</strong></div><button className="primary" disabled={sold || expired} onClick={() => onBook(event)}>{expired ? 'Started' : sold ? 'Sold out' : 'Book tickets'} {!sold && !expired && <span>↗</span>}</button></div></div></article>; }
export class Dialog extends React.Component {
    componentDidMount() { this.previous = document.activeElement; this.panel.focus(); document.addEventListener('keydown', this.key); }
    componentWillUnmount() { document.removeEventListener('keydown', this.key); this.previous?.focus(); }
    key = e => { if (e.key === 'Escape' && !this.props.busy)
        this.props.onClose(); if (e.key === 'Tab') {
        const list = [...this.panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')];
        if (!list.length) {
            e.preventDefault();
            return;
        }
        const first = list[0], last = list[list.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === this.panel)) {
            e.preventDefault();
            last.focus();
        }
        else if (!e.shiftKey && (document.activeElement === last || document.activeElement === this.panel)) {
            e.preventDefault();
            first.focus();
        }
    } };
    render() { return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !this.props.busy)
        this.props.onClose(); }}><section className="modal" tabIndex={-1} ref={node => this.panel = node} role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="modal-header"><div><p className="eyebrow">{this.props.kicker || 'EVENTORY'}</p><h2 id="dialog-title">{this.props.title}</h2></div><button className="icon-button" disabled={this.props.busy} onClick={this.props.onClose} aria-label="Close dialog">×</button></div>{this.props.children}</section></div>; }
}
export class EventEditor extends React.Component {
    constructor(props) { super(props); const e = props.event; this.state = { eventCode: e?.eventCode || '', name: e?.name || '', venue: e?.venue || '', category: e?.category || 'concert', dateTime: e ? localInput(e.dateTime) : '', ticketPrice: e?.ticketPrice ?? '', seatsAvailable: e?.seatsAvailable ?? '' }; }
    change = key => e => this.setState({ [key]: e.target.value });
    submit = e => { e.preventDefault(); const { seatsAvailable, ...rest } = this.state; this.props.onSave({ ...rest, dateTime: new Date(rest.dateTime).toISOString(), ticketPrice: Number(rest.ticketPrice), ...(!this.props.event ? { seatsAvailable: Number(seatsAvailable) } : {}) }); };
    render() { const s = this.state; return <form className="form-stack" onSubmit={this.submit}><Field label="Event name" required maxLength={120} value={s.name} onChange={this.change('name')}/><div className="two-fields"><Field label="Event code" required maxLength={40} value={s.eventCode} onChange={this.change('eventCode')}/><SelectField label="Category" value={s.category} onChange={this.change('category')}>{[...new Set([...categories, s.category])].map(c => <option key={c} value={c}>{c}</option>)}</SelectField></div><Field label="Venue" required maxLength={180} value={s.venue} onChange={this.change('venue')}/><Field label="Date and time (local)" type="datetime-local" required value={s.dateTime} onChange={this.change('dateTime')}/><div className="two-fields"><Field label="Ticket price (₹)" type="number" min="0" max="1000000" step="0.01" required value={s.ticketPrice} onChange={this.change('ticketPrice')}/>{!this.props.event && <Field label="Available seats" type="number" min="0" max="1000000" step="1" required value={s.seatsAvailable} onChange={this.change('seatsAvailable')}/>}</div>{this.props.event && <p className="hint">Use Add seats to change inventory without overwriting active bookings.</p>}<button className="primary wide" disabled={this.props.busy}>{this.props.busy ? 'Saving…' : 'Save event'}</button></form>; }
}
