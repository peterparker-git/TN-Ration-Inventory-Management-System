# backend/app.py - Modular Web Service Orchestrator
import sys
import os
# Add parent directory of 'backend' to sys.path to enable package imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask
from flask_cors import CORS
import uuid
import json
from datetime import datetime

# Import modular database setup
from backend.database import db
from backend.models import User, Commodity, Transaction, Booking

# Import route blueprints
from backend.routes.auth import auth_bp
from backend.routes.stock import stock_bp
from backend.routes.bookings import bookings_bp

app = Flask(__name__)

# Configure SQLite database
db_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ration.db')
app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Bind database and CORS
db.init_app(app)
CORS(app, resources={r"/api/*": {"origins": "http://localhost:5173"}})

# Register blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(stock_bp)
app.register_blueprint(bookings_bp)

def init_db():
    with app.app_context():
        db.create_all()
        # Seed default data if database is empty
        if User.query.first() is None:
            print("Seeding database with demo data...")
            
            # Seed users
            default_users = [
                User(username="shop", password="123", role="SHOPKEEPER", members=0, email="spidey.pp.earth616@gmail.com"),
                User(username="aay1", password="123", role="CARDHOLDER", card_type="AAY", members=5, email="aaycarduser@gmail.com"),
                User(username="rice1", password="123", role="CARDHOLDER", card_type="RICE_CARD", members=4, email="ricecarduser@gmail.com"),
                User(username="sugar1", password="123", role="CARDHOLDER", card_type="SUGAR_CARD", members=4, email="sugarcarduser@gmail.com"),
                User(username="white1", password="123", role="CARDHOLDER", card_type="WHITE_CARD", members=3, email="pshariharasudan@gmail.com")
            ]
            db.session.bulk_save_objects(default_users)
            
            # Seed commodities
            default_commodities = [
                Commodity(name="Rice", unit="kg", stock=50.0, price_per_unit=0.0),
                Commodity(name="Sugar", unit="kg", stock=250.0, price_per_unit=25.0),
                Commodity(name="Wheat", unit="kg", stock=150.0, price_per_unit=0.0),
                Commodity(name="Kerosene", unit="litre", stock=200.0, price_per_unit=25.0),
                Commodity(name="Dhall", unit="kg", stock=10.0, price_per_unit=120.0)
            ]
            db.session.bulk_save_objects(default_commodities)
            
            # Seed transactions
            default_transactions = [
                Transaction(time="2025-10-10 19:19", user="shop", type="ADD", commodity="Rice", qty=100.0),
                Transaction(time="2025-10-10 19:25", user="shop", type="ADD", commodity="Sugar", qty=50.0),
                Transaction(time="2025-10-10 19:40", user="rice1", type="ISSUE", commodity="Rice", qty=12.0),
                Transaction(time="2025-10-10 20:00", user="aay1", type="ISSUE", commodity="Sugar", qty=2.0),
                Transaction(time=datetime.now().strftime("%Y-%m-%d %H:%M"), user="shop", type="ADD", commodity="Wheat", qty=20.0),
            ]
            db.session.bulk_save_objects(default_transactions)
            
            # Seed default multi-item Booking with JSON format
            default_bookings = [
                Booking(
                    id=str(uuid.uuid4()), 
                    username="rice1", 
                    items_json=json.dumps([{"commodity": "Rice", "quantity": 12.0, "unit": "kg", "pricePerUnit": 0.0, "status": "PENDING"}]), 
                    status="PENDING", 
                    time=datetime.now().strftime("%Y-%m-%d %H:%M")
                )
            ]
            db.session.bulk_save_objects(default_bookings)
            
            db.session.commit()
            print("Database seeding completed.")

if __name__ == '__main__':
    print("Starting Flask server...")
    init_db()
    app.run(debug=True, port=5000)
