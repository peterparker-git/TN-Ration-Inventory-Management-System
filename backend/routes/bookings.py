# backend/routes/bookings.py
from flask import Blueprint, request, jsonify
from backend.database import db
from backend.models import User, Commodity, Transaction, Booking
from backend.services.alert import simulate_alert
import uuid
import json
import math
from datetime import datetime

bookings_bp = Blueprint('bookings', __name__)

def round2(v):
    return math.ceil(v * 100) / 100

# --- Eligibility Rules ---
ELIGIBILITY_RULES = {
    "Rice": {"AAY": {"min": 5.0, "max": 35.0}, "RICE_CARD": {"min": 3.0, "max": 12.0}, "SUGAR_CARD": None, "WHITE_CARD": None},
    "Sugar": {"AAY": {"min": 0.50, "max": 2.0}, "RICE_CARD": {"min": 1.0, "max": 2.0}, "SUGAR_CARD": {"min": 1.0, "max": 5.0}, "WHITE_CARD": None},
    "Wheat": {"AAY": None, "RICE_CARD": {"min": 5.0, "max": 10.0}, "SUGAR_CARD": {"min": 5.0, "max": 10.0}, "WHITE_CARD": None},
    "Kerosene": {"AAY": {"min": 3.0, "max": 5.0}, "RICE_CARD": {"min": 3.0, "max": 5.0}, "SUGAR_CARD": None, "WHITE_CARD": None},
    "Dhall": {"AAY": {"min": 1.0, "max": 5.0}, "RICE_CARD": {"min": 1.0, "max": 5.0}, "SUGAR_CARD": None, "WHITE_CARD": None},
}

def get_user_priority(username):
    user_data = User.query.filter_by(username=username).first()
    if not user_data: return 0
    card_type = user_data.card_type or 'WHITE_CARD'
    if card_type == 'AAY': return 3
    if card_type == 'RICE_CARD': return 2
    if card_type == 'SUGAR_CARD': return 1
    return 0

def log_transaction(username, type, commodity, qty):
    tx = Transaction(
        time=datetime.now().strftime("%Y-%m-%d %H:%M"),
        user=username,
        type=type,
        commodity=commodity,
        qty=round2(qty)
    )
    db.session.add(tx)

def check_eligibility(user_data, commodity, qty):
    card_type = user_data.card_type
    rules = ELIGIBILITY_RULES.get(commodity)
    if not rules or rules.get(card_type) is None:
        return False, f"Your {card_type} is not eligible for {commodity}."
    range_data = rules[card_type]
    min_qty = range_data["min"]
    max_qty = range_data["max"]
    if qty >= min_qty and qty <= max_qty:
        return True, "Eligible"
    return False, f"Quantity must be between {min_qty} and {max_qty} kg (or litre)."

@bookings_bp.route('/api/bookings/all', methods=['GET'])
def get_all_bookings():
    bookings = Booking.query.all()
    return jsonify([b.to_dict() for b in bookings])

@bookings_bp.route('/api/bookings/pending', methods=['GET'])
def get_pending_bookings():
    bookings = Booking.query.filter_by(status='PENDING').all()
    return jsonify([b.to_dict() for b in bookings])

@bookings_bp.route('/api/bookings/user/<username>', methods=['GET'])
def get_user_bookings(username):
    bookings = Booking.query.filter_by(username=username).all()
    return jsonify([b.to_dict() for b in bookings])

@bookings_bp.route('/api/booking/place_multi', methods=['POST'])
def place_booking_multi():
    data = request.json or {}
    username = data.get('username')
    items = data.get('items', [])
    user_data = User.query.filter_by(username=username).first()
    if not user_data: return jsonify({"message": "User not found."}), 404
    
    booking_items = []
    for item in items:
        comm_name = item.get('name')
        qty = round2(float(item.get('qty', 0)))
        if qty <= 0: continue
        
        # Check eligibility
        is_eligible, eligibility_message = check_eligibility(user_data, comm_name, qty)
        if not is_eligible:
            return jsonify({"message": f"Ineligible selection for {comm_name}: {eligibility_message}"}), 400
            
        commodity = Commodity.query.filter_by(name=comm_name).first()
        if not commodity:
            return jsonify({"message": f"Commodity {comm_name} not found"}), 400
            
        booking_items.append({
            "commodity": comm_name,
            "quantity": qty,
            "unit": commodity.unit,
            "pricePerUnit": commodity.price_per_unit,
            "status": "PENDING"
        })
        
    if not booking_items:
        return jsonify({"message": "No commodities selected for booking."}), 400
        
    new_booking = Booking(
        id=str(uuid.uuid4()),
        username=username,
        items_json=json.dumps(booking_items),
        status="PENDING",
        time=datetime.now().strftime("%Y-%m-%d %H:%M")
    )
    
    db.session.add(new_booking)
    db.session.commit()
    return jsonify({"message": "Successfully placed booking. Awaiting approval."}), 201

@bookings_bp.route('/api/booking/approve/<booking_id>', methods=['POST'])
def approve_booking(booking_id):
    booking = Booking.query.filter_by(id=booking_id, status='PENDING').first()
    if not booking:
        return jsonify({"message": "Booking not found or already processed"}), 404

    user_data = User.query.filter_by(username=booking.username).first()
    items = json.loads(booking.items_json)
    
    has_approved = False
    has_denied = False
    
    for item in items:
        comm_name = item['commodity']
        qty = item['quantity']
        commodity = Commodity.query.filter_by(name=comm_name).first()
        
        if commodity and commodity.stock >= qty:
            commodity.stock = round2(commodity.stock - qty)
            log_transaction(booking.username, 'ISSUE', comm_name, qty)
            item['status'] = 'APPROVED'
            has_approved = True
        else:
            item['status'] = 'DENIED (Out of Stock)'
            has_denied = True
            
    if has_approved and has_denied:
        booking.status = 'APPROVED'
    elif has_approved:
        booking.status = 'APPROVED'
    else:
        booking.status = 'DENIED'
        
    booking.items_json = json.dumps(items)
    db.session.commit()
    
    simulate_alert(booking.to_dict(), user_data.to_dict() if user_data else {})
    
    return jsonify({
        "message": "Booking processed. Alert Simulated.",
        "recipient_email": user_data.email if user_data else None,
        "approved_booking": booking.to_dict()
    })

@bookings_bp.route('/api/booking/deny/<booking_id>', methods=['POST'])
def deny_booking(booking_id):
    booking = Booking.query.filter_by(id=booking_id, status='PENDING').first()
    if not booking:
        return jsonify({"message": "Booking not found or already processed."}), 404

    user_data = User.query.filter_by(username=booking.username).first()
    items = json.loads(booking.items_json)
    for item in items:
        item['status'] = 'DENIED'
        
    booking.status = 'DENIED'
    booking.items_json = json.dumps(items)
    db.session.commit()
    
    return jsonify({
        "message": f"Booking {booking_id[:8]} denied successfully.",
        "recipient_email": user_data.email if user_data else "",
        "denied_booking": booking.to_dict()
    })

@bookings_bp.route('/api/booking/process_priority', methods=['POST'])
def process_priority_allocation():
    pending_bookings = Booking.query.filter_by(status='PENDING').all()
    if not pending_bookings:
        return jsonify({"message": "No pending bookings to process."})

    pending_bookings.sort(key=lambda b: get_user_priority(b.username), reverse=True)
    
    processed_count = 0
    approved_items_list = []

    for booking in pending_bookings:
        user_data = User.query.filter_by(username=booking.username).first()
        items = json.loads(booking.items_json)
        
        has_approved = False
        has_denied = False
        
        for item in items:
            comm_name = item['commodity']
            qty = item['quantity']
            commodity = Commodity.query.filter_by(name=comm_name).first()
            
            is_eligible, _ = check_eligibility(user_data, comm_name, qty)
            if not is_eligible:
                item['status'] = 'DENIED (Ineligible)'
                has_denied = True
                continue
                
            if commodity and commodity.stock >= qty:
                commodity.stock = round2(commodity.stock - qty)
                log_transaction(booking.username, 'ISSUE', comm_name, qty)
                item['status'] = 'APPROVED'
                has_approved = True
            else:
                item['status'] = 'DENIED (Out of Stock)'
                has_denied = True
                
        if has_approved and has_denied:
            booking.status = 'APPROVED'
        elif has_approved:
            booking.status = 'APPROVED'
        else:
            booking.status = 'DENIED'
            
        booking.items_json = json.dumps(items)
        
        if has_approved:
            simulate_alert(booking.to_dict(), user_data.to_dict() if user_data else {})
            processed_count += 1
            approved_items_list.append({
                "booking": booking.to_dict(),
                "recipient_email": user_data.email if user_data else ""
            })
            
    db.session.commit()
        
    return jsonify({
        "message": f"Priority allocation complete. {processed_count} approved.",
        "approved_items": approved_items_list
    })
