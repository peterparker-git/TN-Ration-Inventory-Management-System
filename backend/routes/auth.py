# backend/routes/auth.py
from flask import Blueprint, request, jsonify
from backend.models import User

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/api/login', methods=['POST'])
def login():
    data = request.json or {}
    username = data.get('username')
    password = data.get('password')
    user = User.query.filter_by(username=username).first()
    if user and user.password == password:
        return jsonify({
            "message": "Login successful",
            "username": user.username,
            "role": user.role,
            "cardType": user.card_type or 'N/A',
            "members": user.members,
        })
    return jsonify({"message": "Invalid credentials"}), 401
