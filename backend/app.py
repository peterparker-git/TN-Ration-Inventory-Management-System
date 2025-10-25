# backend/app.py - FINAL COMPLETE PYTHON CODE (Working Multi-Email/Priority)
from flask import Flask, jsonify, request
from flask_cors import CORS
import uuid
from datetime import datetime
import time 
import math

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "http://localhost:5173"}})

def round2(v):
    """Helper for rounding to two decimal places (up/ceiling for stock)"""
    return math.ceil(v * 100) / 100

# --- Data Models (In-Memory) ---
ELIGIBILITY_RULES = {
    "Rice": {"AAY": {"min": 5.0, "max": 35.0}, "RICE_CARD": {"min": 3.0, "max": 12.0}, "SUGAR_CARD": None, "WHITE_CARD": None},
    "Sugar": {"AAY": {"min": 0.50, "max": 2.0}, "RICE_CARD": {"min": 1.0, "max": 2.0}, "SUGAR_CARD": {"min": 1.0, "max": 5.0}, "WHITE_CARD": None},
    "Wheat": {"AAY": None, "RICE_CARD": {"min": 5.0, "max": 10.0}, "SUGAR_CARD": {"min": 5.0, "max": 10.0}, "WHITE_CARD": None},
    "Kerosene": {"AAY": {"min": 3.0, "max": 5.0}, "RICE_CARD": {"min": 3.0, "max": 5.0}, "SUGAR_CARD": None, "WHITE_CARD": None},
    "Dhall": {"AAY": {"min": 1.0, "max": 5.0}, "RICE_CARD": {"min": 1.0, "max": 5.0}, "SUGAR_CARD": None, "WHITE_CARD": None},
}

USERS = {
    # Replace the placeholder email with the one linked to your EmailJS service
    "shop": {"password": "123", "role": "SHOPKEEPER", "members": 0, "email": "spidey.pp.earth616@gmail.com"}, 
    "aay1": {"password": "123", "role": "CARDHOLDER", "cardType": "AAY", "members": 5, "email": "aaycarduser@gmail.com"},
    "rice1": {"password": "123", "role": "CARDHOLDER", "cardType": "RICE_CARD", "members": 4, "email": "ricecarduser@gmail.com"},
    "sugar1": {"password": "123", "role": "CARDHOLDER", "cardType": "SUGAR_CARD", "members": 4, "email": "sugarcarduser@gmail.com"},
    "white1": {"password": "123", "role": "CARDHOLDER", "cardType": "WHITE_CARD", "members": 3, "email": "pshariharasudan@gmail.com"}
}

COMMODITIES = {
    "Rice": {"unit": "kg", "stock": 50.0, "pricePerUnit": 0.0},
    "Sugar": {"unit": "kg", "stock": 250.0, "pricePerUnit": 25.0},
    "Wheat": {"unit": "kg", "stock": 150.0, "pricePerUnit": 0.0},
    "Kerosene": {"unit": "litre", "stock": 200.0, "pricePerUnit": 25.0},
    "Dhall": {"unit": "kg", "stock": 10.0, "pricePerUnit": 120.0},
}

TRANSACTIONS = [
    {"time": "2025-10-10 19:19", "user": "shop", "type": "ADD", "commodity": "Rice", "qty": 100.0},
    {"time": "2025-10-10 19:25", "user": "shop", "type": "ADD", "commodity": "Sugar", "qty": 50.0},
    {"time": "2025-10-10 19:40", "user": "rice1", "type": "ISSUE", "commodity": "Rice", "qty": 12.0},
    {"time": "2025-10-10 20:00", "user": "aay1", "type": "ISSUE", "commodity": "Sugar", "qty": 2.0},
    {"time": datetime.now().strftime("%Y-%m-%d %H:%M"), "user": "shop", "type": "ADD", "commodity": "Wheat", "qty": 20.0},
]
BOOKINGS = [
    {"id": str(uuid.uuid4()), "username": "rice1", "commodity": "Rice", "quantity": 12.0, "status": "PENDING", "time": datetime.now().strftime("%Y-%m-%d %H:%M")}
]

# --- Core Business Logic ---

def get_user_priority(username):
    user_data = USERS.get(username)
    if not user_data: return 0
    card_type = user_data.get('cardType', 'WHITE_CARD')
    if card_type == 'AAY': return 3
    if card_type == 'RICE_CARD': return 2
    if card_type == 'SUGAR_CARD': return 1
    return 0

def log_transaction(username, type, commodity, qty):
    TRANSACTIONS.insert(0, {
        "time": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "user": username,
        "type": type,
        "commodity": commodity,
        "qty": round2(qty)
    })

def check_eligibility(user_data, commodity, qty):
    card_type = user_data.get('cardType')
    rules = ELIGIBILITY_RULES.get(commodity)
    if not rules or rules.get(card_type) is None:
        return False, f"Your {card_type} is not eligible for {commodity}."
    range_data = rules[card_type]
    min_qty = range_data["min"]
    max_qty = range_data["max"]
    if qty >= min_qty and qty <= max_qty:
        return True, "Eligible"
    return False, f"Quantity must be between {min_qty} and {max_qty} kg (or litre)."

def simulate_alert(booking, commodity_data, user_data):
    """Simulates the email/SMS alert (prints to console)."""
    print("="*60)
    print(f"[{datetime.now().strftime('%H:%M:%S')}] 📧 ALERT SERVICE: Processing booking ID {booking['id'][:8]}...")
    time.sleep(0.1) 
    total_cost = commodity_data['pricePerUnit'] * booking['quantity']
    if booking['status'] == "APPROVED":
        print(f"  --> EMAIL TRIGGERED to {user_data['email']}:")
        cost_message = f"Total Cost: ₹{total_cost:.2f}. Please collect soon."
        if total_cost == 0: cost_message = "This item is FREE. Please collect soon."
        print(f"  Body: Your reservation for {booking['quantity']}{commodity_data['unit']} of {booking['commodity']} is APPROVED. {cost_message}")
    print("="*60)

# --- API Endpoints ---

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    if username in USERS and USERS[username]['password'] == password:
        user_data = USERS[username]
        return jsonify({
            "message": "Login successful",
            "username": username,
            "role": user_data['role'],
            "cardType": user_data.get('cardType', 'N/A'),
            "members": user_data.get('members', 0),
        })
    return jsonify({"message": "Invalid credentials"}), 401

@app.route('/api/stock', methods=['GET'])
def get_stock():
    stock_list = [{"name": k, **v} for k, v in COMMODITIES.items()]
    return jsonify(stock_list)

@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    return jsonify(TRANSACTIONS[:4]) 

@app.route('/api/bookings/all', methods=['GET'])
def get_all_bookings():
    return jsonify(BOOKINGS)

@app.route('/api/bookings/pending', methods=['GET'])
def get_pending_bookings():
    return jsonify([b for b in BOOKINGS if b['status'] == 'PENDING'])

@app.route('/api/bookings/user/<username>', methods=['GET'])
def get_user_bookings(username):
    return jsonify([b for b in BOOKINGS if b['username'] == username])

@app.route('/api/booking/place_multi', methods=['POST'])
def place_booking_multi():
    data = request.json
    username = data.get('username')
    items = data.get('items')
    user_data = USERS.get(username)
    if not user_data: return jsonify({"message": "User not found."}), 404
    successful_bookings = 0
    for item in items:
        comm_name = item.get('name')
        qty = round2(float(item.get('qty', 0)))
        if qty <= 0: continue
        is_eligible, eligibility_message = check_eligibility(user_data, comm_name, qty)
        if is_eligible:
            new_booking = {
                "id": str(uuid.uuid4()),
                "username": username,
                "commodity": comm_name,
                "quantity": qty,
                "status": "PENDING",
                "time": datetime.now().strftime("%Y-%m-%d %H:%M")
            }
            BOOKINGS.append(new_booking)
            successful_bookings += 1
    if successful_bookings == 0:
        return jsonify({"message": "No eligible items booked or quantity was zero."}), 400
    return jsonify({"message": f"Successfully placed {successful_bookings} booking(s). Awaiting approval."}), 201


@app.route('/api/booking/approve/<booking_id>', methods=['POST'])
def approve_booking(booking_id):
    booking = next((b for b in BOOKINGS if b['id'] == booking_id and b['status'] == 'PENDING'), None)
    
    if not booking:
        return jsonify({"message": "Booking not found or already processed"}), 404

    comm_name = booking['commodity']
    qty = booking['quantity']
    commodity = COMMODITIES.get(comm_name)
    user_data = USERS.get(booking['username'])
    
    if commodity['stock'] < qty:
        booking['status'] = 'DENIED'
        return jsonify({"message": "Insufficient stock. Booking denied."}), 400

    COMMODITIES[comm_name]['stock'] = round2(commodity['stock'] - qty)
    booking['status'] = 'APPROVED'
    log_transaction(booking['username'], 'ISSUE', comm_name, qty)
    
    recipient_email = user_data.get('email')
    simulate_alert(booking, commodity, user_data)
    
    return jsonify({
        "message": "Booking approved and stock updated. Alert Simulated.",
        "recipient_email": recipient_email,  
        "approved_booking": booking,         
        "commodity_data": commodity          
    })

@app.route('/api/booking/process_priority', methods=['POST'])
def process_priority_allocation():
    
    pending_bookings = [b for b in BOOKINGS if b['status'] == 'PENDING']
    if not pending_bookings:
        return jsonify({"message": "No pending bookings to process."})

    pending_bookings.sort(key=lambda b: get_user_priority(b['username']), reverse=True)
    
    processed_count = 0
    approved_items_list = [] # List to send back to React for email dispatch

    for booking in pending_bookings:
        username = booking['username']
        comm_name = booking['commodity']
        qty = booking['quantity']
        user_data = USERS.get(username)
        commodity = COMMODITIES.get(comm_name)
        
        if not user_data or not commodity:
            booking['status'] = 'DENIED'
            continue

        is_eligible, _ = check_eligibility(user_data, comm_name, qty)
        
        if not is_eligible:
            booking['status'] = 'DENIED'
            continue

        if commodity['stock'] >= qty:
            COMMODITIES[comm_name]['stock'] = round2(commodity['stock'] - qty)
            booking['status'] = 'APPROVED'
            log_transaction(booking['username'], 'ISSUE', comm_name, qty)
            simulate_alert(booking, commodity, user_data)
            processed_count += 1
            
            # --- COLLECT DATA FOR REACT EMAIL DISPATCH ---
            approved_items_list.append({
                "booking": booking,
                "commodity": commodity,
                "recipient_email": user_data.get('email'),
            })
            
        else:
            booking['status'] = 'DENIED'

    for comm_name, comm_data in COMMODITIES.items():
        COMMODITIES[comm_name]['stock'] = round2(comm_data['stock'])
        
    return jsonify({
        "message": f"Priority allocation complete. {processed_count} approved.",
        "approved_items": approved_items_list # Send the list to React
    })
# Inside backend/app.py, add this new endpoint:
# Inside backend/app.py

@app.route('/api/booking/deny/<booking_id>', methods=['POST'])
def deny_booking(booking_id):
    booking = next((b for b in BOOKINGS if b['id'] == booking_id and b['status'] == 'PENDING'), None)
    
    if not booking:
        return jsonify({"message": "Booking not found or already processed."}), 404

    user_data = USERS.get(booking['username'])
    commodity = COMMODITIES.get(booking['commodity'])
    
    # Update status to DENIED
    booking['status'] = 'DENIED'
    
    # Return data needed by the frontend for email dispatch
    return jsonify({
        "message": f"Booking {booking_id[:8]} denied successfully.",
        "recipient_email": user_data.get('email'),
        "denied_booking": booking,
        "commodity_data": commodity
    })

# NOTE: No other changes are needed in app.py for this specific feature.
# The priority allocation function already works with the single item approval/denial template flow.
if __name__ == '__main__':
    print("Starting Flask server...")
    app.run(debug=True, port=5000)
