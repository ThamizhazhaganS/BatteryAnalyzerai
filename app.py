from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
import random
import os

import psutil

app = Flask(__name__, static_folder='static')
CORS(app)

# --- Model & Data Logic (Simplified for caching) ---
model = None
feature_cols = None
app_stats = None

def initialize_model():
    global model, feature_cols, app_stats
    
    # Generate synthetic data
    apps = ['Instagram', 'WhatsApp', 'YouTube', 'Browser', 'Gaming', 'Music', 'Standby']
    data = []
    base_drain = {'Instagram': 12, 'WhatsApp': 8, 'YouTube': 10, 'Browser': 9, 'Gaming': 20, 'Music': 3, 'Standby': 1}
    
    for _ in range(1500):
        app_name = random.choice(apps)
        usage_min = random.randint(5, 120)
        brightness = random.randint(0, 100)
        bg_procs = random.randint(0, 10)
        
        hours = usage_min / 60
        bright_factor = 1 + (brightness - 50) / 200
        drain = (base_drain[app_name] * hours) * bright_factor * random.uniform(0.9, 1.1)
        
        data.append({
            'App': app_name,
            'Usage_Duration_Min': usage_min,
            'Screen_Brightness': brightness,
            'Background_Processes': bg_procs,
            'Battery_Drain_Percent': round(drain, 2)
        })
        
    df = pd.DataFrame(data)
    
    # Calculate stats
    app_stats = df.groupby('App')['Battery_Drain_Percent'].mean().to_dict() # Simple stat for UI
    
    # Train
    df_encoded = pd.get_dummies(df, columns=['App'], drop_first=False)
    X = df_encoded.drop('Battery_Drain_Percent', axis=1)
    y = df['Battery_Drain_Percent']
    
    feature_cols = X.columns.tolist()
    
    model = RandomForestRegressor(n_estimators=50, max_depth=10, random_state=42)
    model.fit(X, y)
    print("Model trained and ready.")

initialize_model()

# --- Routes ---

@app.route('/')
def serve_index():
    return send_from_directory('static', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('static', path)

import time

# --- Global State for Rate Calculation ---
last_check = {
    'percent': None,
    'timestamp': None,
    'status': 'Calculating...'
}

@app.route('/api/stats', methods=['GET'])
def get_stats():
    global last_check
    
    # Real Hardware Battery Data
    try:
        battery = psutil.sensors_battery()
    except Exception:
        battery = None

    charging_status = "Not Charging"
    
    if battery:
        percent = battery.percent
        plugged = battery.power_plugged
        secs_left = battery.secsleft
        
        # --- Charging Speed Calculation ---
        current_time = time.time()
        
        if plugged:
            if percent == 100:
                charging_status = "Fully Charged"
            else:
                charging_status = "Charging" # Default
                
                # Check delta if we have history
                if last_check['percent'] is not None and last_check['timestamp'] is not None:
                    # Only calculate if we are in the same plugged session (simplified assumption)
                    time_diff = current_time - last_check['timestamp']
                    pct_diff = percent - last_check['percent']
                    
                    if time_diff > 10 and pct_diff >= 0: # Minimum 10 seconds to avoid noise
                        # Rate: % per hour
                        # (pct_diff / time_diff_seconds) * 3600
                        rate_per_hour = (pct_diff / time_diff) * 3600
                        
                        if rate_per_hour > 40:
                            charging_status = "Super Fast Charging"
                        elif rate_per_hour > 20:
                            charging_status = "Fast Charging"
                        elif rate_per_hour > 5:
                            charging_status = "Standard Charging"
                        else:
                            charging_status = "Slow / Trickle Charging"
                            
                        # Update status in global for persistency if rate didn't change much? 
                        # actually, let's just return the calc for now.
                        last_check['status'] = charging_status

                # If we haven't updated the reference allowed time (e.g. 60s) or if status is still default
                # update the "last_check" anchor only if we have a significant change or startup
                if last_check['percent'] is None or (current_time - last_check['timestamp'] > 60):
                     last_check['percent'] = percent
                     last_check['timestamp'] = current_time
                
                # Use cached status if available
                if last_check['status'] != 'Calculating...':
                     charging_status = last_check['status']
                else:
                     charging_status = "Charging (Analyzing Speed...)"

        else:
             # Reset on unplug
             last_check = {'percent': percent, 'timestamp': current_time, 'status': 'Calculating...'}
             charging_status = "Discharging"

        # Define rational limits (e.g., 24 hours max for a laptop)
        
        # Define rational limits (e.g., 24 hours max for a laptop)
        # Windows sometimes returns UINT32_MAX (4294967295) for 'Calculated' status
        MAX_REASONABLE_SECONDS = 86400 * 2 # 48 Hours
        
        if secs_left == psutil.POWER_TIME_UNLIMITED:
            time_left_hours = -1 # Infinite/Plugged
            is_fallback = False
        elif secs_left == psutil.POWER_TIME_UNKNOWN or secs_left > MAX_REASONABLE_SECONDS:
            # Fallback Estimation Logic
            # Assume average battery life of ~5 hours (20% drain/hour)
            # This ensures the user always sees a number.
            avg_drain_rate = 20.0 # percent per hour
            time_left_hours = percent / avg_drain_rate
            is_fallback = True
        else:
            time_left_hours = secs_left / 3600
            is_fallback = False
    else:
        # Fallback for Desktops without battery
        percent = 100
        plugged = True
        time_left_hours = -1
        is_fallback = False

    return jsonify({
        'current_battery': percent,
        'plugged': plugged,
        'estimated_time_left_hours': time_left_hours,
        'is_fallback': is_fallback,
        'charging_status': charging_status,
        'app_averages': app_stats
    })

@app.route('/api/predict', methods=['POST'])
def predict():
    data = request.json
    
    # Expected: { app, duration, brightness, background }
    app_name = data.get('app', 'YouTube')
    duration = float(data.get('duration', 60))
    brightness = float(data.get('brightness', 50))
    bg = float(data.get('background', 5))
    
    # Prepare input vector
    input_data = {
        'Usage_Duration_Min': duration,
        'Screen_Brightness': brightness,
        'Background_Processes': bg
    }
    
    # One-hot encoding manual
    for col in feature_cols:
        if col.startswith('App_'):
            if col == f'App_{app_name}':
                input_data[col] = 1
            else:
                input_data[col] = 0
        elif col not in input_data:
             input_data[col] = 0
             
    # Create DataFrame with correct order
    input_df = pd.DataFrame([input_data])[feature_cols]
    
    prediction = model.predict(input_df)[0]
    
    return jsonify({
        'predicted_drain': round(prediction, 2),
        'message': f"Using {app_name} for {int(duration)} mins at {int(brightness)}% brightness will drain approx {round(prediction, 1)}%."
    })

@app.route('/api/charge', methods=['POST'])
def predict_charge():
    data = request.json
    current_pct = float(data.get('current_pct', 0))
    target_pct = float(data.get('target_pct', 100))
    charger_wattage = float(data.get('wattage', 20)) # 5, 20, 65
    
    # Simple physics simulation with a charging curve
    # Capacity assumption: 4000mAh ~ 15Wh (3.7V)
    # Time (h) = Wh / Watts
    # Efficiency factor included
    
    battery_capacity_wh = 15.0 
    
    # Curve: 0-80% is fast (efficiency 0.9), 80-100% is slow (efficiency 0.5 dropping to 0.1)
    
    time_minutes = 0
    temp_pct = current_pct
    
    while temp_pct < target_pct:
        # Step size 1%
        step = 1
        
        # Determine efficiency/speed at this percentage
        if temp_pct < 80:
            efficiency = 0.92
        elif temp_pct < 90:
            efficiency = 0.70
        else:
            efficiency = 0.40 # Trickle charge
        
        # Wh needed for 1%
        wh_needed = (battery_capacity_wh * 0.01)
        
        # Power effective
        power_effective = charger_wattage * efficiency
        
        # Time for 1% in hours
        time_hours = wh_needed / power_effective
        time_minutes += (time_hours * 60)
        
        temp_pct += 1
        
    return jsonify({
        'time_minutes': int(time_minutes),
        'message': f"Time to charge from {int(current_pct)}% to {int(target_pct)}% with {int(charger_wattage)}W charger."
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
