import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { QRCodeSVG } from 'qrcode.react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import './style.css';
function App() {
    // These variables keep track of what is on the screen.
    const [session, setSession] = useState(null);
    const [page, setPage] = useState('Dashboard');
    const [stops, setStops] = useState([]);
    const [users, setUsers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [returns, setReturns] = useState([]);
    const [msg, setMessage] = useState('');
    const [filter, setFilter] = useState('All');
    const [date, setDate] = useState('');
    const [selected, setSelected] = useState(null);
    const [proof, setProof] = useState('');
    // Check if the person logged in is a manager.
    const manager = session?.role === 'manager';
    // This sends information to the backend and gets an answer back.
    async function api(path, method = 'GET', body) { const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session?.token || '') }, ...(body ? { body: JSON.stringify(body) } : {}) }); const data = await r.json(); if (!r.ok)
        throw Error(data.error); return data; }
    // Get the latest deliveries and returns. Managers also need the user and customer lists.
    async function load() { try {
        setStops(await api('/stops'));
        setReturns(await api('/returns'));
        if (manager) {
            setUsers(await api('/users'));
            setCustomers(await api('/customers'));
        }
    }
    catch (e) {
        setMessage(e.message);
    } }
    // Load the information after someone logs in.
    useEffect(() => { if (session)
        load(); }, [session]);
    // Use this when a form needs to save something.
    async function submit(e, path, method = 'POST', extra = {}) { e.preventDefault(); try {
        await api(path, method, { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra });
        setMessage('Saved successfully');
        setSelected(null);
        await load();
    }
    catch (e) {
        setMessage(e.message);
    } }
    // Make an input box so I do not have to repeat the same code.
    function field(name, label, type = 'text', props = {}) {
        return <label>
        {label}
        <input name={name} type={type} required {...props}/>
        </label>;
    }
    // Make a dropdown using a list from the backend.
    function choices(name, label, items) {
        return <label>
        {label}
        <select name={name} required>
        <option value="">Select...</option>
            {items.map(i => <option key={i.id} value={i.id}>
            {i.name}
            </option>)}
        </select>
        </label>;
    }
    // Show the login page if nobody is logged in.
    if (!session)
        return <main className="login">
        <h1>Astra OS</h1>
        <p>Delivery management system</p>
        <form onSubmit={async (e) => { e.preventDefault(); try {
                setSession(await api('/login', 'POST', Object.fromEntries(new FormData(e.currentTarget))));
                setMessage('');
            }
            catch (e) {
                setMessage(e.message);
            } }}>
        {field('username', 'Username')}{field('password', 'Password', 'password')}
        <button>Log in</button>
        </form>
        <p>
        {msg}
        </p>
        </main>;
    // Only show deliveries that match the selected filters.
    const shown = stops.filter(s => (filter === 'All' || s.status === filter) && (!date || s.date === date));
    return <>
    <header>
    <h2>Astra OS</h2>
    <span>
    {session.name} · {session.role}
    </span>
    <button onClick={() => { setSession(null); setPage('Dashboard'); setStops([]); setReturns([]); setUsers([]); setCustomers([]); setSelected(null); setProof(''); setDate(''); setFilter('All'); setMessage(''); }}>Log out</button>
    </header>
    <main>
    <nav>
        {(manager ? ['Dashboard', 'Create Delivery', 'Customers', 'Accounts', 'Manifest', 'Returns'] : ['Dashboard', 'Returns']).map(p => <button className={page === p ? 'active' : ''} key={p} onClick={() => { setPage(p); setMessage(''); setSelected(null); }}>
        {p}
        </button>)}
    </nav>
        {msg && <p className="notice">
        {msg}
        </p>}
    {/* Show delivery information and let drivers update their stops. */}
        {page === 'Dashboard' && <>
        <h1>
        {manager ? 'Delivery overview' : 'My assigned stops'}
        </h1>
        <div className="stats">
            {['All', 'Delivered', 'Pending', 'Partial', 'Missed'].map(k => <article key={k}>
            {k}
            <strong>
            {stops.filter(s => k === 'All' || s.status === k).length}
            </strong>
            </article>)}
        </div>
        <div className="filters">
        <select value={filter} onChange={e => setFilter(e.target.value)}>
            {['All', 'Pending', 'Delivered', 'Partial', 'Missed'].map(x => <option key={x}>
            {x}
            </option>)}
        </select>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}/>
        <button onClick={() => { setDate(''); setFilter('All'); }}>Clear filters</button>
        </div>
            {shown.map(s => <article key={s.id}>
            <div className="line">
            <b>#{s.id} · {s.customerName}
            </b>
            <span className={'status ' + s.status}>
            {s.status}
            </span>
            </div>
            <p>
            {s.address} · {s.description}
            </p>
            <small>
            {s.date} · {s.driverName} {s.completed && ' · ' + new Date(s.completed).toLocaleString()}
            </small>
                {s.reason && <p>Reason: {s.reason}
                </p>}{manager && s.signature && <>
                <p>Signed by: {s.signature}
                </p>
                <button onClick={async () => { try {
                        setProof((await api('/stops/' + s.id + '/photo')).photo);
                    }
                    catch (e) {
                        setMessage(e.message);
                    } }}>View proof</button>
                </>}{!manager && s.status !== 'Delivered' && <div className="actions">
                    {['Delivered', 'Partial', 'Missed'].map(x => <button key={x} onClick={() => setSelected({ id: s.id, status: x })}>
                    {x === 'Delivered' ? 'Confirm delivery' : x}
                    </button>)}
                </div>}{selected?.id === s.id && <Confirmation key={s.id + selected.status} status={selected.status} save={(e, extra) => submit(e, '/stops/' + s.id + '/status', 'POST', { status: selected.status, ...extra })}/>}
            </article>)}{!shown.length && <p>No matching deliveries.</p>}{proof && <article>
            <button onClick={() => setProof('')}>Close photo</button>
            <img className="proof" src={proof}/>
            </article>}
        </>}
    {/* The manager fills out this form to assign a delivery. */}
        {page === 'Create Delivery' && manager && <article>
        <h1>Create delivery</h1>
        <form onSubmit={e => submit(e, '/stops')}>
        {choices('customer', 'Customer', customers)}{field('description', 'Order description')}{field('date', 'Delivery date', 'date')}{choices('driver', 'Assigned driver', users.filter(u => u.role === 'driver'))}
        <button>Create delivery</button>
        </form>
        </article>}
    {/* Add customers and show the existing customer list. */}
        {page === 'Customers' && manager && <article>
        <h1>Customers</h1>
        <form onSubmit={e => submit(e, '/customers')}>
        {field('name', 'Customer name')}{field('address', 'Address')}
        <button>Add customer</button>
        </form>
            {customers.map(c => <p key={c.id}>
            {c.name} · {c.address}
            </p>)}
        </article>}
    {/* Let the manager request a new user account. */}
        {page === 'Accounts' && manager && <article>
        <h1>User accounts</h1>
        <form onSubmit={e => submit(e, '/users')}>
        {field('name', 'Full name')}{field('username', 'Username')}{field('password', 'Password', 'password', { minLength: 8 })}
        <label>Role<select name="role">
        <option>driver</option>
        <option>manager</option>
        </select>
        </label>
        <button>Create account</button>
        </form>
            {users.map(u => <p key={u.id}>
            {u.name} · {u.username} · {u.role}
            </p>)}
        </article>}
    {/* Show the stops for each driver on the selected date. */}
        {page === 'Manifest' && manager && <>
        <h1>Daily manifest</h1>
        <label>Delivery date<input type="date" value={date} onChange={e => setDate(e.target.value)}/>
        </label>
        <button onClick={() => window.print()}>Print manifest</button>
            {date ? users.filter(u => u.role === 'driver').map(u => <article key={u.id}>
            <h2>
            {u.name} · {date}
            </h2>
                {stops.filter(s => s.driver === u.id && s.date === date).map(s => <div className="manifest" key={s.id}>
                <QRCodeSVG value={s.token} size={110}/>
                <div>
                <b>Stop #{s.id} · {s.customerName}
                </b>
                <p>
                {s.address}
                </p>
                <p>
                {s.description}
                </p>
                <small className="token">
                {s.token}
                </small>
                </div>
                </div>)}
            </article>) : <p>Select a date to generate the manifest.</p>}
        </>}
    {/* Drivers submit returns and managers review them. */}
        {page === 'Returns' && <>
        <h1>Returns</h1>
            {!manager && <article>
            <form onSubmit={e => submit(e, '/returns')}>
            {choices('stop', 'Delivery', stops.map(s => ({ id: s.id, name: s.customerName + ' #' + s.id })))}{field('item', 'Returned item')}{field('quantity', 'Quantity', 'number', { min: 1, step: 1 })}{field('reason', 'Reason')}
            <button>Submit return</button>
            </form>
            </article>}{returns.map(r => <article key={r.id}>
            <b>
            {r.item} × {r.quantity}
            </b>
            <p>
            {r.customerName} · {r.reason} · {r.status}
            </p>
                {manager && r.status === 'Pending' && ['Approved', 'Rejected'].map(status => <button key={status} onClick={async () => { try {
                        await api('/returns/' + r.id, 'PATCH', { status });
                        load();
                    }
                    catch (e) {
                        setMessage(e.message);
                    } }}>
                {status}
                </button>)}
            </article>)}
        </>}
    </main>
    </>;
}
// This form is used when a driver updates a delivery.
function Confirmation({ status, save }) {
    const [token, setToken] = useState('');
    const [photo, setPhoto] = useState('');
    const [scan, setScan] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!scan)
            return;
        const scanner = new Html5QrcodeScanner('scanner', { fps: 10, qrbox: 200 }, false);
        scanner.render(text => { setToken(text); setScan(false); }, () => { });
        return () => {
            scanner.clear().catch(() => { });
        };
    }, [scan]);
    return <form onSubmit={e => { e.preventDefault(); if (status === 'Delivered' && !photo) {
            setError('Choose a photo');
            return;
        } save(e, { token, photo }); }}>
        {status === 'Delivered' ? <>
        <button type="button" onClick={() => setScan(!scan)}>Scan QR code</button>
        {scan && <div id="scanner"/>}
        <label>QR token<input required value={token} onChange={e => setToken(e.target.value)}/>
        </label>
        <label>Delivery photo<input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => {
                const f = e.target.files[0];
                setPhoto('');
                if (!f)
                    return;
                if (f.size > 4 * 1024 * 1024) {
                    setError('Photo must be under 4 MB');
                    return;
                }
                const reader = new FileReader();
                reader.onload = () => { setPhoto(reader.result); setError(''); };
                reader.readAsDataURL(f);
            }}/>
        </label>
        <label>Customer signature (typed)<input name="signature" required/>
        </label>
        </> : <label>Reason<input name="reason" required/>
        </label>}{error && <p>
        {error}
        </p>}
    <button>Save {status.toLowerCase()}
    </button>
    </form>;
}
// Put the React app inside the root element in index.html.
createRoot(document.getElementById('root')).render(<App />);
