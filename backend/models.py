# backend/models.py
from backend.database import db
import json

class User(db.Model):
    __tablename__ = 'users'
    username = db.Column(db.String(80), primary_key=True)
    password = db.Column(db.String(80), nullable=False)
    role = db.Column(db.String(80), nullable=False)  # 'SHOPKEEPER' or 'CARDHOLDER'
    card_type = db.Column(db.String(50), nullable=True)  # 'AAY', 'RICE_CARD', 'SUGAR_CARD', 'WHITE_CARD'
    members = db.Column(db.Integer, default=0)
    email = db.Column(db.String(120), nullable=False)

    def to_dict(self):
        return {
            "username": self.username,
            "role": self.role,
            "cardType": self.card_type or "N/A",
            "members": self.members,
            "email": self.email
        }

class Commodity(db.Model):
    __tablename__ = 'commodities'
    name = db.Column(db.String(80), primary_key=True)
    unit = db.Column(db.String(20), nullable=False)
    stock = db.Column(db.Float, nullable=False)
    price_per_unit = db.Column(db.Float, nullable=False)

    def to_dict(self):
        return {
            "name": self.name,
            "unit": self.unit,
            "stock": self.stock,
            "pricePerUnit": self.price_per_unit
        }

class Transaction(db.Model):
    __tablename__ = 'transactions'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    time = db.Column(db.String(50), nullable=False)
    user = db.Column(db.String(80), nullable=False)
    type = db.Column(db.String(20), nullable=False)  # 'ADD' or 'ISSUE'
    commodity = db.Column(db.String(80), nullable=False)
    qty = db.Column(db.Float, nullable=False)

    def to_dict(self):
        return {
            "time": self.time,
            "user": self.user,
            "type": self.type,
            "commodity": self.commodity,
            "qty": self.qty
        }

class Booking(db.Model):
    __tablename__ = 'bookings'
    id = db.Column(db.String(80), primary_key=True)
    username = db.Column(db.String(80), nullable=False)
    items_json = db.Column(db.Text, nullable=False)  # JSON string of items list: [{"commodity": "Rice", "quantity": 10.0, "unit": "kg", "pricePerUnit": 0.0, "status": "PENDING"}]
    status = db.Column(db.String(20), nullable=False)  # 'PENDING', 'APPROVED', 'DENIED', 'PARTIALLY APPROVED'
    time = db.Column(db.String(50), nullable=False)

    def to_dict(self):
        try:
            items = json.loads(self.items_json)
        except Exception:
            items = []
        return {
            "id": self.id,
            "username": self.username,
            "items": items,
            "status": self.status,
            "time": self.time
        }
