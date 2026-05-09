from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import pandas as pd

app = Flask(__name__)
CORS(app)

with open("sessions_model.pkl", "rb") as f:
    model = pickle.load(f)

print("Model loaded!")

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok"})

@app.route('/predict-sessions', methods=['POST'])
def predict_sessions():
    try:
        data = request.json
        pred = model.predict(pd.DataFrame([{
            "resource_duration_mins": data.get('resource_duration_mins', 60),
            "hours_per_day": data.get('hours_per_day', 1.0),
            "days_per_week": data.get('days_per_week', 5)
        }]))[0]
        return jsonify({"sessions_needed": max(1, round(float(pred)))})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(port=5001, debug=True)