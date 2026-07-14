# backend/routes/stock.py
from flask import Blueprint, jsonify, request
from backend.database import db
from backend.models import Commodity, Transaction

stock_bp = Blueprint('stock', __name__)

@stock_bp.route('/api/stock', methods=['GET'])
def get_stock():
    commodities = Commodity.query.all()
    return jsonify([c.to_dict() for c in commodities])

@stock_bp.route('/api/transactions', methods=['GET'])
def get_transactions():
    txs = Transaction.query.order_by(Transaction.id.desc()).limit(10).all()
    return jsonify([t.to_dict() for t in txs])

@stock_bp.route('/api/stock/add', methods=['POST'])
def add_commodity():
    data = request.json or {}
    name = data.get('name')
    unit = data.get('unit')
    stock_val = float(data.get('stock', 0))
    price_per_unit = float(data.get('pricePerUnit', 0))
    
    if not name or not unit:
        return jsonify({"message": "Name and unit are required."}), 400
        
    existing = Commodity.query.filter_by(name=name).first()
    if existing:
        return jsonify({"message": f"Commodity '{name}' already exists."}), 400
        
    new_comm = Commodity(
        name=name,
        unit=unit,
        stock=stock_val,
        price_per_unit=price_per_unit
    )
    db.session.add(new_comm)
    db.session.commit()
    return jsonify({"message": f"Commodity '{name}' added successfully.", "commodity": new_comm.to_dict()}), 201

@stock_bp.route('/api/stock/update/<name>', methods=['POST'])
def update_commodity(name):
    data = request.json or {}
    commodity = Commodity.query.filter_by(name=name).first()
    if not commodity:
        return jsonify({"message": f"Commodity '{name}' not found."}), 404
        
    if 'stock' in data:
        commodity.stock = float(data['stock'])
    if 'pricePerUnit' in data:
        commodity.price_per_unit = float(data['pricePerUnit'])
        
    db.session.commit()
    return jsonify({"message": f"Commodity '{name}' updated successfully.", "commodity": commodity.to_dict()})

@stock_bp.route('/api/stock/delete/<name>', methods=['POST', 'DELETE'])
def delete_commodity(name):
    commodity = Commodity.query.filter_by(name=name).first()
    if not commodity:
        return jsonify({"message": f"Commodity '{name}' not found."}), 404
        
    db.session.delete(commodity)
    db.session.commit()
    return jsonify({"message": f"Commodity '{name}' deleted successfully."})
