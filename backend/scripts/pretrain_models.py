import json
import sys
from pathlib import Path
import joblib

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.core.dependencies import ARTIFACTS_DIR, DataStore
from app.models.features import FEATURES
from app.models.xgboost_model import xgb_train
from app.models.lstm_model import train_lstm
from app.models.hybrid_model import compute_validation_scores


def main():
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    ds = DataStore()
    ds.load_defaults()

    print("Data hash:", ds._data_hash)
    (ARTIFACTS_DIR / "default_data_hash.txt").write_text(ds._data_hash, encoding="utf-8")

    print("Training XGBoost...")
    xgb_model = xgb_train(ds.city_df, FEATURES)
    joblib.dump(xgb_model, ARTIFACTS_DIR / "xgb_default.joblib", compress=3)

    print("Training LSTM...")
    bundle = train_lstm(ds.city_df, FEATURES, lookback=48, epochs=4)
    if bundle is not None:
        lstm_model, scaler_x, scaler_y = bundle
        lstm_model.save(ARTIFACTS_DIR / "lstm_default.keras")
        joblib.dump((scaler_x, scaler_y), ARTIFACTS_DIR / "lstm_scalers.joblib", compress=3)
        print("Saved LSTM artifact.")

    print("Computing validation metrics...")
    scores = compute_validation_scores(ds.city_df)
    (ARTIFACTS_DIR / "validation_default.json").write_text(json.dumps(scores), encoding="utf-8")
    print("Pre-training complete:", scores)


if __name__ == "__main__":
    main()
