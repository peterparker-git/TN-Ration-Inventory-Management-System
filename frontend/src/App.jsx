// frontend/src/App.jsx - FINAL COMPLETE CODE (UI & Logic)
import React, { useState, useEffect, useCallback } from 'react';
import './App.css'; 
import { sendConfirmationEmail } from './emailService.js'; 

const API_BASE_URL = 'http://localhost:5000/api';
const DENIAL_TEMPLATE_ID = 'template_frxqqau';
// --- Global Fetch Hooks (Keep these as defined) ---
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
            <p className="message-text" style={{ color: message.includes('failed') || message.includes('error') ? 'var(--color-denied)' : 'inherit' }}>{message}</p>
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
        setMessage('Placing multi-item booking...');
        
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
                setMultiBookingItems({});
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
                                    <td>{c.name}</td>
                                    <td>{c.unit}</td>
                                    <td>{c.stock.toFixed(2)}</td>
                                    <td>{c.pricePerUnit.toFixed(2)}</td>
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
                                <tr><th>Item</th><th>Qty</th><th>Status</th><th>Time</th></tr>
                            </thead>
                            <tbody>
                                {myBookings.length === 0 ? <tr><td colSpan="4" style={{textAlign: 'center', fontStyle: 'italic'}}>No content in table</td></tr> :
                                myBookings.map(b => (
                                    <tr key={b.id}>
                                        <td>{b.commodity}</td>
                                        <td>{b.quantity}</td>
                                        <td style={{color: b.status === 'APPROVED' ? 'var(--color-success)' : b.status === 'PENDING' ? 'var(--color-pending)' : 'var(--color-denied)'}}>{b.status}</td>
                                        <td>{b.time}</td>
                                    </tr>
                                ))}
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
                    <div className="panel-title">Reserve Ration (Multi-Item)</div>
                    
                    <div className="table-container multi-booking-table">
                        <table>
                            <thead>
                                <tr><th>Item</th><th>Allowed</th><th>Qty</th></tr>
                            </thead>
                            <tbody>
                                {stock.map(c => (
                                    <tr key={c.name}>
                                        <td>{c.name}</td>
                                        <td className="hint-text">{getEligibilityText(c.name)}</td>
                                        <td>
                                            <input 
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={multiBookingItems[c.name] || 0}
                                                onChange={(e) => updateBookingItem(c.name, e.target.value)}
                                                disabled={!isEligibleCard}
                                                style={{width: '70px', padding: '2px'}}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    
                    <button onClick={placeBooking} disabled={!isEligibleCard}>Place Booking</button>
                    <p className="message-text" style={{ color: message.includes('Error') ? 'var(--color-denied)' : 'var(--color-success)' }}>{message}</p>
                </div>
            </div>
        </div>
    );
}

// --- Shopkeeper (ADMIN) Dashboard ---
function ShopkeeperDashboard() {
    // FIX: Explicitly read a property from 'user' to satisfy linter check.
    
    const { stock, fetchStock } = useStock();
    const { transactions, fetchTransactions } = useTransactions();
    const { allBookings, fetchAllBookings } = useAllBookings();

    const [pendingBookings, setPendingBookings] = useState([]);
    const [message, setMessage] = useState('');
    const [historyFilter, setHistoryFilter] = useState('All');

    // Quick Transaction State (Not functional, for UI demo only)
    const [txType, setTxType] = useState('ISSUE');
    const [txComm, setTxComm] = useState('Rice');
    const [txQty, setTxQty] = useState('');
    const [txMsg, setTxMsg] = useState('');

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
        setMessage(`Approving ${id}...`);
        try {
            const response = await fetch(`${API_BASE_URL}/booking/approve/${id}`, { method: 'POST' });
            const data = await response.json();
            
            if (response.ok) {
                
                // Retrieve data for email dispatch
                const { approved_booking, commodity_data, recipient_email } = data; 
                
                if (approved_booking && commodity_data && recipient_email) {
                    
                    const recipient_user_data = {
                        username: approved_booking.username, 
                        email: recipient_email 
                    };
                    
                    sendConfirmationEmail(approved_booking, recipient_user_data, commodity_data); 
                    
                    setMessage(`Approved! **Email Confirmation Sent to ${recipient_email}!**`);
                } else {
                    setMessage(`Approved! (Data missing for email, refreshing tables...)`);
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
    
    // --- NEW: HANDLE DENY FUNCTION ---
// Inside ShopkeeperDashboard component in App.jsx

const handleDeny = async (id) => {
    setMessage(`Denying ${id}...`);
    try {
        const response = await fetch(`${API_BASE_URL}/booking/deny/${id}`, { method: 'POST' });
        const data = await response.json();
        
        if (response.ok) {
            
            // Capture data returned by Python
            const { denied_booking, commodity_data, recipient_email } = data;

            if (denied_booking && commodity_data && recipient_email) {
                
                const recipient_user_data = {
                    username: denied_booking.username, 
                    email: recipient_email 
                };
                
                // --- TRIGGER EMAIL WITH DENIAL TEMPLATE ---
                sendConfirmationEmail(
                    denied_booking, 
                    recipient_user_data, 
                    commodity_data, 
                    DENIAL_TEMPLATE_ID // <--- PASSES THE DENIAL ID
                ); 
                
                setMessage(`Denied! Confirmation email sent to ${recipient_email}.`);
            } else {
                setMessage(data.message);
            }

            // Refresh UI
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
                // FIX: Loop through approved items and send individual emails
                const approvedItems = data.approved_items || [];
                
                if (approvedItems.length > 0) {
                    setMessage(`Priority processing complete. Sending ${approvedItems.length} email(s)...`);
                    
                    approvedItems.forEach(item => {
                        const recipient_user_data = {
                            username: item.booking.username,
                            email: item.recipient_email
                        };
                        
                        sendConfirmationEmail(item.booking, recipient_user_data, item.commodity);
                        successCount++;
                    });
                }
                
                setMessage(`Priority allocation finished. ${data.message.split('.')[0]}. ${successCount} email(s) triggered.`);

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

    const filteredHistory = allBookings.filter(b => {
        if (historyFilter === 'All') return true;
        return b.status === historyFilter.toUpperCase();
    }).slice(0, 100);

    const handleQuickTx = () => {
        setTxMsg('Feature not fully implemented in PoC. Use booking approval.');
    };

    return (
        <div className="dashboard-layout">
            {/* LEFT/CENTER: Stock, Actions, Transactions, History */}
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
                                    <td>{c.name}</td>
                                    <td>{c.unit}</td>
                                    <td>{c.stock.toFixed(2)}</td>
                                    <td>{c.pricePerUnit.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                
                <div className="action-buttons">
                    <button onClick={handleQuickTx}>Add Stock</button>
                    <button onClick={handleQuickTx}>Issue Stock</button>
                    <button onClick={() => alert('Reports not implemented in PoC.')}>Reports</button>
                    <button onClick={() => alert('Save data function would trigger API call to persist.')}>Save Data</button>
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
                                <tr><th>ID</th><th>Cardholder</th><th>Commodity</th><th>Qty</th><th>Status</th></tr>
                            </thead>
                            <tbody>
                                {pendingBookings.length === 0 ? <tr><td colSpan="5" style={{textAlign: 'center', fontStyle: 'italic'}}>No content in table</td></tr> :
                                pendingBookings.map(b => (
                                    <tr key={b.id}>
                                        <td>{b.id.substring(0, 8)}...</td>
                                        <td>{b.username}</td>
                                        <td>{b.commodity}</td>
                                        <td>{b.quantity}</td>
                                        <td>{b.status}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                
                <h3 className="section-title">Booking History</h3>
                <div className="panel booking-history-panel">
                     <div className="table-container">
                        <table>
                            <thead>
                                <tr><th>Time</th><th>User</th><th>Item</th><th>Qty</th><th>Status</th></tr>
                            </thead>
                            <tbody>
                                {filteredHistory.length === 0 ? <tr><td colSpan="5" style={{textAlign: 'center', fontStyle: 'italic'}}>No history found.</td></tr> :
                                filteredHistory.map(b => (
                                    <tr key={b.id}>
                                        <td>{b.time}</td>
                                        <td>{b.username}</td>
                                        <td>{b.commodity}</td>
                                        <td>{b.quantity}</td>
                                        <td style={{color: b.status === 'APPROVED' ? 'var(--color-success)' : b.status === 'PENDING' ? 'var(--color-pending)' : 'var(--color-denied)'}}>{b.status}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                     </div>
                </div>
            </div>

            {/* RIGHT SIDEBAR: Quick Tx & Booking Actions */}
            <div className="right-sidebar">
                <div className="panel">
                    <div className="panel-title">Quick Transaction</div>
                    
                    <div className="quick-tx-row-container">
                        <div className="quick-tx-item">
                            <label>Type</label>
                            <select value={txType} onChange={e => setTxType(e.target.value)}>
                                <option>ISSUE</option>
                                <option>ADD</option>
                            </select>
                        </div>
                        <div className="quick-tx-item">
                            <label>Commodity</label>
                            <select value={txComm} onChange={e => setTxComm(e.target.value)}>
                                {stock.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                            </select>
                        </div>
                        <div className="quick-tx-item">
                            <label>Quantity</label>
                            <input type="number" placeholder="Qty" value={txQty} onChange={e => setTxQty(e.target.value)} style={{padding: '5px'}} />
                        </div>
                    </div>
                    
                    <button onClick={handleQuickTx} style={{width: '100%', marginTop: '5px'}}>Submit</button>
                    <p className="message-text" style={{ color: txMsg.includes('fully implemented') ? '#555' : 'var(--color-denied)', fontSize: '0.8em', marginTop: '10px' }}>{txMsg}</p>
                </div>

                <div className="panel" style={{flexGrow: 1}}>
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

                    <p className="message-text" style={{color: message.includes('Error') ? 'var(--color-denied)' : 'var(--color-success)', fontSize: '0.9em', marginTop: '10px'}}>{message}</p>
                </div>
            </div>
        </div>
    );
}

export default App;