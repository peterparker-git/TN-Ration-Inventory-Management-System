# backend/services/alert.py
from datetime import datetime
import time

def simulate_alert(booking, user_data):
    """Simulates the email/SMS alert (prints to console)."""
    print("="*60)
    print(f"[{datetime.now().strftime('%H:%M:%S')}] ALERT SERVICE: Processing booking ID {booking['id'][:8]}...")
    time.sleep(0.1) 
    
    # booking is a parsed dict containing an "items" key
    items_list = booking.get("items", [])
    
    # Calculate approved items and details
    approved_items = [item for item in items_list if item.get("status") == "APPROVED"]
    denied_items = [item for item in items_list if "DENIED" in item.get("status", "")]
    
    if approved_items:
        total_cost = sum(item["pricePerUnit"] * item["quantity"] for item in approved_items)
        print(f"  --> EMAIL TRIGGERED to {user_data.get('email', 'N/A')}:")
        cost_message = f"Total Cost: Rs.{total_cost:.2f}. Please collect soon."
        if total_cost == 0: 
            cost_message = "All items are FREE. Please collect soon."
            
        approved_desc = ", ".join([f"{item['quantity']}{item['unit']} of {item['commodity']}" for item in approved_items])
        print(f"  Body: Your reservation for {approved_desc} is APPROVED. {cost_message}")
        
    if denied_items:
        denied_desc = ", ".join([f"{item['quantity']}{item['unit']} of {item['commodity']}" for item in denied_items])
        print(f"  Body: The following items in your reservation were DENIED due to insufficient stock: {denied_desc}")
        
    print("="*60)
