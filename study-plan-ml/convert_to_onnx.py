import pickle
import numpy as np
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType
import onnxruntime as rt

# 1. Model load
print("Loading model...")
with open("sessions_model.pkl", "rb") as f:
    model = pickle.load(f)
print("Model loaded!")

# 2. ONNX convert
print("Converting to ONNX...")
initial_type = [("float_input", FloatTensorType([None, 3]))]
onnx_model = convert_sklearn(model, initial_types=initial_type)

# 3. Save
with open("sessions_model.onnx", "wb") as f:
    f.write(onnx_model.SerializeToString())
print("Saved: sessions_model.onnx")

# 4. Test
print("\n-- Test Predictions --")
sess = rt.InferenceSession("sessions_model.onnx")

tests = [
    ([90,  1.0, 3], 2, "90min, 1h/day   -> 2 sessions"),
    ([120, 1.0, 5], 2, "120min, 1h/day  -> 2 sessions"),
    ([30,  1.0, 5], 1, "30min, 1h/day   -> 1 session"),
    ([60,  0.5, 3], 2, "60min, 0.5h/day -> 2 sessions"),
]
for inp, expected, desc in tests:
    x = np.array([inp], dtype=np.float32)
    pred = float(sess.run(None, {"float_input": x})[0][0][0])
    result = "PASS" if round(pred) == expected else "FAIL"
    print(f"  [{result}] {desc} -> sessions={round(pred)}")

print("\nDONE! sessions_model.onnx ready!")