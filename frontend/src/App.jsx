// frontend/src/App.jsx - Modular Cart-Style Ration Inventory Dashboard with Stock CRUD
import React, { useState, useEffect, useCallback } from 'react';
import './App.css'; 
import { sendConfirmationEmail } from './emailService.js'; 

const API_BASE_URL = 'http://localhost:5000/api';
const DENIAL_TEMPLATE_ID = 'template_frxqqau';

const getImagePath = (name) => `/${name.toLowerCase()}.png`;

// --- Global Fetch Hooks ---
const useStock = () => {
    const [stock, setStock] = useState([]);
    const fetchStock = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/stock`);
            const data = await res.json();
            setStock(data);
        } catch (error) { console.error("Failed to fetch stock:", error); }
    }, []);
    useEffect(() => {
        fetchStock();
    }, [fetchStock]);
    return { stock, fetchStock };
};

const useTransactions = () => {
    const [transactions, setTransactions] = useState([]);
    const fetchTransactions = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/transactions`); 
            const data = await res.json();
            setTransactions(data);
        } catch (error) { console.error("Failed to fetch transactions:", error); }
    }, []);
    useEffect(() => {
        fetchTransactions();
    }, [fetchTransactions]);
    return { transactions, fetchTransactions };
};

const useAllBookings = () => {
    const [allBookings, setAllBookings] = useState([]);
    const fetchAllBookings = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/bookings/all`); 
            const data = await res.json();
            setAllBookings(data);
        } catch (error) { console.error("Failed to fetch all bookings:", error); }
    }, []);
    useEffect(() => {
        fetchAllBookings();
    }, [fetchAllBookings]);
    return { allBookings, fetchAllBookings };
};

// --- Main App Component ---
function App() {
    const [user, setUser] = useState(null);

    if (!user) {
        return <Login setUser={setUser} />;
    }

    return (
        <div className="app-container">
            <header>
                <h1>TN Ration Inventory — Price per Unit Demo - Dashboard</h1>
                <div className="user-info">
                    Signed in as: {user.username} ({user.role})
                    <button onClick={() => { setUser(null); console.clear(); }}>Logout</button>
                </div>
            </header>
            
            {user.role === 'SHOPKEEPER' ? (
                <ShopkeeperDashboard />
            ) : (
                <CardholderDashboard user={user} />
            )}
        </div>
    );
}

// --- Login Component ---
function Login({ setUser }) {
    const [username, setUsername] = useState('shop');
    const [password, setPassword] = useState('123');
    const [message, setMessage] = useState('');

    const handleLogin = async () => {
        setMessage('');
        try {
            const response = await fetch(`${API_BASE_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await response.json();

            if (response.ok) {
                setUser(data);
            } else {
                setMessage(data.message || 'Login failed. Try shop/123 or aay1/123.');
            }
        } catch (error) {
            console.error("Login network error:", error);
            setMessage('Network error. Is Python server running on :5000?');
        }
    };

    return (
        <div className="login-container">
            <h2>Tamil Nadu Ration Inventory</h2>
            <input
                type="text"
                placeholder="Username (e.g., shop, rice1)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
            />
            <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
            />
            <button onClick={handleLogin}>Login</button>
            <p className="message-text" style={{ color: 'var(--color-denied-text)' }}>{message}</p>
        </div>
    );
}

// --- Cardholder (USER) Dashboard ---
function CardholderDashboard({ user }) {
    const { stock, fetchStock } = useStock();
    const [myBookings, setMyBookings] = useState([]);
    const [multiBookingItems, setMultiBookingItems] = useState({}); 
    const [message, setMessage] = useState('');
    
    const { cardType, members, username } = user;
    const isEligibleCard = cardType !== 'WHITE_CARD';

    const getEligibilityText = (commName) => {
        const rules = {
            'AAY': { 'Rice': '35 kg', 'Sugar': '2 kg', 'Wheat': 'N/E', 'Kerosene': '3-5 L', 'Dhall': '1 kg' },
            'RICE_CARD': { 'Rice': '12 kg', 'Sugar': '2 kg', 'Wheat': '10 kg', 'Kerosene': '3-5 L', 'Dhall': '1 kg' },
            'SUGAR_CARD': { 'Rice': 'N/E', 'Sugar': '5 kg', 'Wheat': '10 kg', 'Kerosene': 'N/E', 'Dhall': 'N/E' },
            'WHITE_CARD': { 'Rice': 'N/E', 'Sugar': 'N/E', 'Wheat': 'N/E', 'Kerosene': 'N/E', 'Dhall': 'N/E' }
        };
        return rules[cardType]?.[commName] || 'Rules not defined';
    };
    
    const updateBookingItem = (name, value) => {
        setMultiBookingItems(prev => ({
            ...prev,
            [name]: Math.max(0, parseFloat(value) || 0)
        }));
    };

    const fetchBookings = useCallback(async () => {
        try {
            const bookingRes = await fetch(`${API_BASE_URL}/bookings/user/${username}`);
            const bookingData = await bookingRes.json();
            setMyBookings(bookingData);
        } catch (error) { console.error("Failed to fetch bookings:", error); }
    }, [username]);

    useEffect(() => {
        fetchStock();
        fetchBookings();
        const interval = setInterval(fetchBookings, 10000); 
        
        const initialItems = {};
        stock.forEach(c => initialItems[c.name] = 0);
        setMultiBookingItems(initialItems);

        return () => clearInterval(interval);
    }, [fetchStock, fetchBookings, stock.length]);

    const placeBooking = async () => {
        setMessage('Placing booking basket...');
        
        const itemsToBook = Object.entries(multiBookingItems)
            .filter(([, qty]) => qty > 0)
            .map(([name, qty]) => ({ name, qty }));

        if (itemsToBook.length === 0) {
            setMessage('Error: Select at least one item with a quantity greater than zero.');
            return;
        }

        try {
            const response = await fetch(`${API_BASE_URL}/booking/place_multi`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: username,
                    items: itemsToBook,
                }),
            });

            const data = await response.json();

            if (response.ok) {
                setMessage(data.message);
                const clearedItems = {};
                stock.forEach(c => clearedItems[c.name] = 0);
                setMultiBookingItems(clearedItems);
                fetchBookings();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (error) {
            console.error("Booking placement network error:", error);
            setMessage('Network error placing booking.');
        }
    };

    return (
        <div className="dashboard-layout">
            {/* LEFT SIDE: Stock Table & My Bookings */}
            <div className="main-content">
                <div className="low-stock-banner">All commodities above threshold.</div>
                
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Commodity</th><th>Unit</th><th>Stock</th><th>Price per unit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stock.map(c => (
                                <tr key={c.name}>
                                    <td className="commodity-image-cell">
                                        <img src={getImagePath(c.name)} alt={c.name} className="commodity-thumbnail" onError={(e)=>{e.target.style.display='none'}} />
                                        <span>{c.name}</span>
                                    </td>
                                    <td>{c.unit}</td>
                                    <td>{c.stock.toFixed(2)}</td>
                                    <td>₹{c.pricePerUnit.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                
                <h3 className="section-title">My Bookings</h3>
                <div className="panel booking-history-panel">
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr><th>Items List</th><th>Total Price</th><th>Status</th><th>Time</th></tr>
                            </thead>
                            <tbody>
                                {myBookings.length === 0 ? <tr><td colSpan="4" style={{textAlign: 'center', fontStyle: 'italic'}}>No content in table</td></tr> :
                                myBookings.map(b => {
                                    const totalCost = b.items.reduce((sum, item) => sum + (item.pricePerUnit * item.quantity), 0);
                                    const badgeClass = b.status.toLowerCase().includes('partial') ? 'status-partially' : `status-${b.status.toLowerCase()}`;
                                    return (
                                        <tr key={b.id}>
                                            <td>
                                                <div className="cart-items-summary">
                                                    {b.items.map((item, idx) => (
                                                        <div key={idx} className="cart-item-pill">
                                                            <span>{item.commodity} ({item.quantity} {item.unit})</span>
                                                            {item.status !== 'PENDING' && (
                                                                <span className={item.status.includes('APPROVED') ? 'approved-indicator' : 'denied-indicator'}>
                                                                    [{item.status}]
                                                                </span>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </td>
                                            <td>{totalCost === 0 ? "FREE" : `₹${totalCost.toFixed(2)}`}</td>
                                            <td><span className={`status-badge ${badgeClass}`}>{b.status}</span></td>
                                            <td>{b.time}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: Reserve Ration Panel (Multi-Item) */}
            <div className="right-sidebar">
                <div className="card-info-box">
                    Card Type: {cardType} | Members: {members}
                </div>
                
                <div className="panel multi-booking-panel">
                    <div className="panel-title">Reserve Ration (Checkout Cart)</div>
                    
                    <div className="table-container multi-booking-table">
                        <table>
                            <thead>
                                <tr><th>Item</th><th>Allowed</th><th>Qty</th></tr>
                            </thead>
                            <tbody>
                                {stock.map(c => (
                                    <tr key={c.name}>
                                        <td className="commodity-image-cell">
                                            <img src={getImagePath(c.name)} alt={c.name} className="commodity-sidebar-image" onError={(e)=>{e.target.style.display='none'}} />
                                            <span>{c.name}</span>
                                        </td>
                                        <td className="hint-text">{getEligibilityText(c.name)}</td>
                                        <td>
                                            <input 
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={multiBookingItems[c.name] || 0}
                                                onChange={(e) => updateBookingItem(c.name, e.target.value)}
                                                disabled={!isEligibleCard}
                                                style={{width: '75px'}}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    
                    <button onClick={placeBooking} disabled={!isEligibleCard}>Place Booking</button>
                    <p className="message-text" style={{ color: message.includes('Error') ? 'var(--color-denied-text)' : 'var(--color-success-text)' }}>{message}</p>
                </div>
            </div>
        </div>
    );
}

// --- Shopkeeper (ADMIN) Dashboard ---
function ShopkeeperDashboard() {
    const { stock, fetchStock } = useStock();
    const { transactions, fetchTransactions } = useTransactions();
    const { allBookings, fetchAllBookings } = useAllBookings();

    const [pendingBookings, setPendingBookings] = useState([]);
    const [message, setMessage] = useState('');
    const [historyFilter, setHistoryFilter] = useState('All');

    // CRUD Inventory Management State
    const [selectedCommName, setSelectedCommName] = useState('');
    const [newName, setNewName] = useState('');
    const [newUnit, setNewUnit] = useState('kg');
    const [newStock, setNewStock] = useState('');
    const [newPrice, setNewPrice] = useState('');
    const [editStock, setEditStock] = useState('');
    const [editPrice, setEditPrice] = useState('');

    const fetchPendingBookings = useCallback(async () => {
        try {
            const bookingRes = await fetch(`${API_BASE_URL}/bookings/pending`);
            const data = await bookingRes.json();
            setPendingBookings(data);
        } catch (error) { console.error("Failed to fetch pending bookings:", error); }
    }, []);

    useEffect(() => {
        fetchStock();
        fetchTransactions();
        fetchPendingBookings();
        fetchAllBookings();
        
        const interval = setInterval(() => {
            fetchStock();
            fetchTransactions();
            fetchPendingBookings();
            fetchAllBookings();
        }, 5000); 
        return () => clearInterval(interval);
    }, [fetchStock, fetchTransactions, fetchPendingBookings, fetchAllBookings]);

    const handleApprove = async (id) => {
        setMessage(`Approving booking ${id.substring(0, 8)}...`);
        try {
            const response = await fetch(`${API_BASE_URL}/booking/approve/${id}`, { method: 'POST' });
            const data = await response.json();
            
            if (response.ok) {
                const { approved_booking, recipient_email } = data; 
                
                if (approved_booking && recipient_email) {
                    const recipient_user_data = {
                        username: approved_booking.username, 
                        email: recipient_email 
                    };
                    
                    sendConfirmationEmail(approved_booking, recipient_user_data); 
                    setMessage(`Approved booking! Email notification sent to ${recipient_email}!`);
                } else {
                    setMessage(`Approved booking! Refreshing tables...`);
                }
                
                fetchTransactions(); 
                fetchStock();
                fetchPendingBookings();
                fetchAllBookings();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (error) {
            console.error("Approval network error:", error);
            setMessage('Network error during approval.');
        }
    };
    
    const handleDeny = async (id) => {
        setMessage(`Denying booking ${id.substring(0, 8)}...`);
        try {
            const response = await fetch(`${API_BASE_URL}/booking/deny/${id}`, { method: 'POST' });
            const data = await response.json();
            
            if (response.ok) {
                const { denied_booking, recipient_email } = data;
                
                if (denied_booking && recipient_email) {
                    const recipient_user_data = {
                        username: denied_booking.username, 
                        email: recipient_email 
                    };
                    
                    sendConfirmationEmail(
                        denied_booking, 
                        recipient_user_data, 
                        DENIAL_TEMPLATE_ID
                    ); 
                    
                    setMessage(`Denied booking! Confirmation email sent to ${recipient_email}.`);
                } else {
                    setMessage(`Denied booking successfully.`);
                }
                
                fetchPendingBookings();
                fetchAllBookings();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (error) {
            console.error("Denial network error:", error);
            setMessage('Network error during denial.');
        }
    };
  
    const handleProcessPriority = async () => {
        setMessage("Processing priority allocation...");
        let successCount = 0;
        try {
            const response = await fetch(`${API_BASE_URL}/booking/process_priority`, {
                method: 'POST',
            });
            const data = await response.json();

            if (response.ok) {
                const approvedItems = data.approved_items || [];
                
                if (approvedItems.length > 0) {
                    setMessage(`Priority allocation complete. Sending ${approvedItems.length} email(s)...`);
                    
                    approvedItems.forEach(item => {
                        const recipient_user_data = {
                            username: item.booking.username,
                            email: item.recipient_email
                        };
                        
                        sendConfirmationEmail(item.booking, recipient_user_data);
                        successCount++;
                    });
                }
                
                setMessage(`Priority allocation finished. ${data.message}. ${successCount} email(s) triggered.`);

                fetchTransactions();
                fetchStock();
                fetchPendingBookings();
                fetchAllBookings();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (error) {
            console.error("Priority processing network error:", error);
            setMessage('Network error during priority processing.');
        }
    };

    // CRUD inventory request triggers
    const handleAddCommoditySubmit = async (e) => {
        e.preventDefault();
        if (!newName.trim() || !newUnit.trim()) {
            setMessage("Error: Name and Unit are required.");
            return;
        }
        setMessage(`Adding commodity ${newName}...`);
        try {
            const response = await fetch(`${API_BASE_URL}/stock/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName.trim(),
                    unit: newUnit.trim(),
                    stock: parseFloat(newStock) || 0,
                    pricePerUnit: parseFloat(newPrice) || 0
                })
            });
            const data = await response.json();
            if (response.ok) {
                setMessage(data.message);
                setNewName('');
                setNewStock('');
                setNewPrice('');
                fetchStock();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (err) {
            console.error(err);
            setMessage("Error adding commodity.");
        }
    };

    const handleUpdateCommoditySubmit = async (e) => {
        e.preventDefault();
        if (!selectedCommName) return;
        setMessage(`Updating commodity ${selectedCommName}...`);
        try {
            const response = await fetch(`${API_BASE_URL}/stock/update/${selectedCommName}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    stock: parseFloat(editStock) || 0,
                    pricePerUnit: parseFloat(editPrice) || 0
                })
            });
            const data = await response.json();
            if (response.ok) {
                setMessage(data.message);
                setSelectedCommName('');
                fetchStock();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (err) {
            console.error(err);
            setMessage("Error updating commodity.");
        }
    };

    const handleDeleteCommodity = async (name) => {
        if (!window.confirm(`Are you sure you want to delete '${name}'?`)) return;
        setMessage(`Deleting commodity ${name}...`);
        try {
            const response = await fetch(`${API_BASE_URL}/stock/delete/${name}`, {
                method: 'POST'
            });
            const data = await response.json();
            if (response.ok) {
                setMessage(data.message);
                if (selectedCommName === name) setSelectedCommName('');
                fetchStock();
            } else {
                setMessage(`Error: ${data.message}`);
            }
        } catch (err) {
            console.error(err);
            setMessage("Error deleting commodity.");
        }
    };

    // Normalize casing for history filtering to eliminate mismatch errors
    const filteredHistory = allBookings.filter(b => {
        const status = (b.status || '').toUpperCase();
        if (historyFilter === 'All') return true;
        if (historyFilter === 'Pending') return status === 'PENDING';
        if (historyFilter === 'Approved') return status === 'APPROVED' || status === 'PARTIALLY APPROVED';
        return status === 'DENIED';
    }).slice(0, 100);

    return (
        <div className="dashboard-layout">
            {/* LEFT/CENTER: Stock, Actions, Transactions, History */}
            <div className="main-content">
                <div className="low-stock-banner">All commodities above threshold.</div>

                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Commodity</th><th>Unit</th><th>Stock</th><th>Price per unit</th><th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stock.map(c => (
                                <tr key={c.name}>
                                    <td className="commodity-image-cell">
                                        <img src={getImagePath(c.name)} alt={c.name} className="commodity-thumbnail" onError={(e)=>{e.target.style.display='none'}} />
                                        <span>{c.name}</span>
                                    </td>
                                    <td>{c.unit}</td>
                                    <td>{c.stock.toFixed(2)}</td>
                                    <td>₹{c.pricePerUnit.toFixed(2)}</td>
                                    <td>
                                        <button 
                                            onClick={() => {
                                                setSelectedCommName(c.name);
                                                setEditStock(c.stock.toString());
                                                setEditPrice(c.pricePerUnit.toString());
                                            }}
                                            style={{
                                                padding: '5px 10px', 
                                                fontSize: '0.85em', 
                                                marginRight: '6px',
                                                background: '#f1f5f9',
                                                color: '#0f172a',
                                                border: '1px solid #cbd5e1',
                                                borderRadius: '6px',
                                                cursor: 'pointer',
                                                fontWeight: '600'
                                            }}
                                        >
                                            Edit
                                        </button>
                                        <button 
                                            onClick={() => handleDeleteCommodity(c.name)}
                                            style={{
                                                padding: '5px 10px', 
                                                fontSize: '0.85em', 
                                                background: '#ffe4e6',
                                                color: '#be123c',
                                                border: '1px solid #fecdd3',
                                                borderRadius: '6px',
                                                cursor: 'pointer',
                                                fontWeight: '600'
                                            }}
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                
                <div className="action-buttons">
                    <button onClick={fetchStock}>Load Data</button>
                </div>

                <h3 className="section-title">Recent Transactions</h3>
                <div className="panel" style={{padding: 0}}>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr><th>Time</th><th>User</th><th>Type</th><th>Commodity</th><th>Qty</th></tr>
                            </thead>
                            <tbody>
                                {transactions.length === 0 ? <tr><td colSpan="5" style={{textAlign: 'center', fontStyle: 'italic'}}>No recent transactions.</td></tr> :
                                transactions.map((t, i) => <tr key={i}>
                                    <td>{t.time}</td><td>{t.user}</td><td>{t.type}</td><td>{t.commodity}</td><td>{t.qty}</td>
                                </tr>)}
                            </tbody>
                        </table>
                    </div>
                </div>

                <h3 className="section-title">Pending Bookings</h3>
                <div className="panel" style={{padding: 0}}>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr><th>ID</th><th>Cardholder</th><th>Items List</th><th>Total Price</th><th>Status</th></tr>
                            </thead>
                            <tbody>
                                {pendingBookings.length === 0 ? <tr><td colSpan="5" style={{textAlign: 'center', fontStyle: 'italic'}}>No content in table</td></tr> :
                                pendingBookings.map(b => {
                                    const totalCost = b.items.reduce((sum, item) => sum + (item.pricePerUnit * item.quantity), 0);
                                    return (
                                        <tr key={b.id}>
                                            <td>{b.id.substring(0, 8)}...</td>
                                            <td>{b.username}</td>
                                            <td>
                                                <div className="cart-items-summary">
                                                    {b.items.map((item, idx) => (
                                                        <div key={idx} className="cart-item-pill">
                                                            {item.commodity}: {item.quantity} {item.unit}
                                                        </div>
                                                    ))}
                                                </div>
                                            </td>
                                            <td>{totalCost === 0 ? "FREE" : `₹${totalCost.toFixed(2)}`}</td>
                                            <td><span className="status-badge status-pending">{b.status}</span></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <h3 className="section-title">Booking History</h3>
                <div className="panel booking-history-panel">
                     <div className="table-container">
                        <table>
                            <thead>
                                <tr><th>Time</th><th>User</th><th>Items List</th><th>Total Price</th><th>Status</th></tr>
                            </thead>
                            <tbody>
                                {filteredHistory.length === 0 ? <tr><td colSpan="5" style={{textAlign: 'center', fontStyle: 'italic'}}>No history found.</td></tr> :
                                filteredHistory.map(b => {
                                    const totalCost = b.items.reduce((sum, item) => sum + (item.pricePerUnit * item.quantity), 0);
                                    const badgeClass = b.status.toLowerCase().includes('partial') ? 'status-partially' : `status-${b.status.toLowerCase()}`;
                                    return (
                                        <tr key={b.id}>
                                            <td>{b.time}</td>
                                            <td>{b.username}</td>
                                            <td>
                                                <div className="cart-items-summary">
                                                    {b.items.map((item, idx) => (
                                                        <div key={idx} className="cart-item-pill">
                                                            <span>{item.commodity} ({item.quantity} {item.unit})</span>
                                                            <span className={item.status.includes('APPROVED') ? 'approved-indicator' : 'denied-indicator'}>
                                                                [{item.status}]
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </td>
                                            <td>{totalCost === 0 ? "FREE" : `₹${totalCost.toFixed(2)}`}</td>
                                            <td><span className={`status-badge ${badgeClass}`}>{b.status}</span></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                     </div>
                </div>
            </div>

            {/* RIGHT SIDEBAR: CRUD Forms & Booking Actions */}
            <div className="right-sidebar">
                <div className="panel">
                    <div className="panel-title">Manage Inventory (CRUD)</div>
                    
                    {selectedCommName ? (
                        <form onSubmit={handleUpdateCommoditySubmit}>
                            <h4 style={{marginBottom: '10px', fontSize: '0.95em'}}>Edit: {selectedCommName}</h4>
                            <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                                <label style={{fontSize: '0.8em', fontWeight: 'bold'}}>STOCK LEVEL</label>
                                <input 
                                    type="number" 
                                    step="any"
                                    value={editStock} 
                                    onChange={e => setEditStock(e.target.value)} 
                                    style={{padding: '6px', fontSize: '0.95em'}}
                                />
                                
                                <label style={{fontSize: '0.8em', fontWeight: 'bold'}}>PRICE PER UNIT (₹)</label>
                                <input 
                                    type="number" 
                                    step="any"
                                    value={editPrice} 
                                    onChange={e => setEditPrice(e.target.value)} 
                                    style={{padding: '6px', fontSize: '0.95em'}}
                                />
                            </div>
                            <div style={{display: 'flex', gap: '10px', marginTop: '12px'}}>
                                <button type="submit" style={{padding: '8px', background: 'var(--color-primary-light)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', flex: 1, fontWeight: '600'}}>Save</button>
                                <button type="button" onClick={() => setSelectedCommName('')} style={{padding: '8px', background: '#e2e8f0', color: '#0f172a', border: 'none', borderRadius: '6px', cursor: 'pointer', flex: 1, fontWeight: '600'}}>Cancel</button>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleAddCommoditySubmit}>
                            <h4 style={{marginBottom: '10px', fontSize: '0.95em'}}>Add Commodity</h4>
                            <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                                <input 
                                    type="text" 
                                    placeholder="Name (e.g. Ragi, Oil)" 
                                    value={newName} 
                                    onChange={e => setNewName(e.target.value)}
                                    style={{padding: '6px', fontSize: '0.95em'}}
                                />
                                <select 
                                    value={newUnit} 
                                    onChange={e => setNewUnit(e.target.value)}
                                    style={{padding: '6px', fontSize: '0.95em'}}
                                >
                                    <option value="kg">kg</option>
                                    <option value="L">Litre (L)</option>
                                </select>
                                <input 
                                    type="number" 
                                    placeholder="Initial Stock" 
                                    value={newStock} 
                                    onChange={e => setNewStock(e.target.value)}
                                    style={{padding: '6px', fontSize: '0.95em'}}
                                />
                                <input 
                                    type="number" 
                                    placeholder="Price per unit (₹)" 
                                    value={newPrice} 
                                    onChange={e => setNewPrice(e.target.value)}
                                    style={{padding: '6px', fontSize: '0.95em'}}
                                />
                            </div>
                            <button type="submit" style={{width: '100%', padding: '10px', background: 'var(--color-primary-light)', color: 'white', border: 'none', borderRadius: '8px', marginTop: '12px', cursor: 'pointer', fontWeight: '600'}}>
                                Add Item
                            </button>
                        </form>
                    )}
                </div>

                <div className="panel">
                    <div className="panel-title">Booking Actions</div>
                    <div className="booking-controls-flex">
                        <button onClick={() => {
                            const selected = pendingBookings[0];
                            if (selected) handleApprove(selected.id); else alert("No pending bookings to approve.");
                        }}>Approve</button>
                        <button onClick={() => {
                            const selected = pendingBookings[0];
                            if (selected) handleDeny(selected.id); else alert("Select a booking to deny.");
                        }}>Deny</button>
                    </div>
                    
                    <div className="booking-controls-flex" style={{marginTop: '10px'}}>
                         <button onClick={handleProcessPriority} style={{flexGrow: 1}}>
                            Process Priority Allocation
                         </button>
                    </div>
                    
                    <div className="booking-controls-history">
                        <span style={{whiteSpace: 'nowrap'}}>History Filter:</span>
                        <select style={{width: '100px'}} value={historyFilter} onChange={e => setHistoryFilter(e.target.value)}>
                            <option>All</option>
                            <option>Pending</option>
                            <option>Approved</option>
                            <option>Denied</option>
                        </select>
                    </div>

                    <p className="message-text" style={{color: message.includes('Error') ? 'var(--color-denied-text)' : 'var(--color-success-text)', fontSize: '0.9em', marginTop: '10px'}}>{message}</p>
                </div>
            </div>
        </div>
    );
}

export default App;