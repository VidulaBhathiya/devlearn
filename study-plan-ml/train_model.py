import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
import pickle
import random

random.seed(42)
np.random.seed(42)

#  Dataset directly code 
print(" Dataset generating...")

data = []
resource_durations = [20, 30, 45, 60, 90, 120]
hours_options = [0.5, 1.0, 1.5, 2.0, 3.0]

for _ in range(6000):
    resource_duration = random.choice(resource_durations)
    hours_per_day = random.choice(hours_options)
    days_per_week = random.randint(1, 7)
    mins_per_day = hours_per_day * 60
    sessions_needed = max(1, -(-resource_duration // int(mins_per_day)))

    data.append({
        "resource_duration_mins": resource_duration,
        "hours_per_day": hours_per_day,
        "days_per_week": days_per_week,
        "sessions_needed": sessions_needed
    })

df = pd.DataFrame(data)
print(f"    Dataset rows: {len(df)}")

#  Model Train 
print("\n Model training...")

X = df[['resource_duration_mins', 'hours_per_day', 'days_per_week']]
y = df['sessions_needed']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

model = RandomForestRegressor(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

mae = mean_absolute_error(y_test, model.predict(X_test))
print(f"    MAE: {mae:.3f}")

#  Model Save  
with open("sessions_model.pkl", "wb") as f:
    pickle.dump(model, f)
print("    Saved: sessions_model.pkl")

# Test Predictionsprint("\n─ Test Predictions ")
tests = [
    (90,  1.0, 3, "90min, 1h/day   → 60+30"),
    (120, 1.0, 5, "120min, 1h/day  → 60+60"),
    (30,  1.0, 5, "30min, 1h/day   → 30"),
    (60,  0.5, 3, "60min, 0.5h/day → 30+30"),
    (45,  1.5, 3, "45min, 1.5h/day → 45"),
]
for dur, hrs, days, desc in tests:
    pred = model.predict(pd.DataFrame([{
        "resource_duration_mins": dur,
        "hours_per_day": hrs,
        "days_per_week": days
    }]))[0]
    expected = max(1, -(-dur // int(hrs * 60)))
    match = "" if round(pred) == expected else "❌"
    print(f"  {match} {desc} → sessions={round(pred)}")

print("\n DONE! sessions_model.pkl ready!")