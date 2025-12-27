# BatteryAI Predictor

BatteryAI is a smart battery usage prediction and analysis tool. It uses a Machine Learning model (Random Forest Regressor) to estimate battery drain based on various usage factors and provides a simulator for charging times.

## Features

- **Real-Time Battery Monitoring**: Displays current battery percentage, charging status, and estimated time remaining.
- **AI-Powered Drain Prediction**: Predicts how much battery specific apps (Instagram, YouTube, Gaming, etc.) will consume based on usage duration, screen brightness, and background load.
- **Smart Charge Simulator**: Estimates how long it will take to charge your device to a target percentage using different charger wattages (Standard, Fast, Super).
- **Visual Analytics**: Interactive visualizations including a "Shutdown Clock" and dynamic progress rings for drain/charge predictions.
- **Adaptive Estimations**: Falls back to intelligent estimates (AI-based) when system battery reporting is unreliable or calibrating.

## Tech Stack

- **Backend**: Python, Flask
- **Machine Learning**: Scikit-Learn (RandomForestRegressor), Pandas, NumPy
- **Frontend**: HTML5, CSS3 (Modern/Glassmorphism), JavaScript (Vanilla)
- **Data Source**: Synthetic data generation for model training + `psutil` for real-time hardware battery access.

## Installation

1.  **Clone the repository** (or download source).
2.  **Install dependencies**:
    ```bash
    pip install -r requirements.txt
    ```
    *Stats/Monitoring library `psutil` and ML libraries `scikit-learn`, `pandas` are required.*

3.  **Run the Application**:
    ```bash
    python app.py
    ```

4.  **Access the Web Interface**:
    Open your browser and navigate to: `http://127.0.0.1:5000`

## Project Structure

- `app.py`: Main Flask application. Handles model training, API routes (`/api/stats`, `/api/predict`, `/api/charge`), and serving static files.
- `static/`: Contains frontend assets.
    - `index.html`: Main dashboard interface.
    - `style.css`: Styling (Dark mode, gradients, responsive design).
    - `script.js`: Frontend logic for API communication and UI interactions.
- `battery_analysis_model.py`: Standalone script for more in-depth model analysis (optional).

## Usage

1.  **Dashboard**: View your current battery status immediately upon loading.
2.  **Drain Predictor**:
    - Select an App (e.g., Gaming).
    - Adjust sliders for Duration, Brightness, and Background Load.
    - Click "Analyze Drain" to see the predicted battery usage.
3.  **Charge Simulator**:
    - Switch to the "Charge Simulator" tab.
    - Set your current and target battery percentages.
    - Select a charger type (5W, 20W, 65W).
    - Click "Estimate Charge Time".

## License

[MIT](https://choosealicense.com/licenses/mit/)
