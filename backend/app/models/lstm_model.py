import os

os.environ.setdefault("CUDA_VISIBLE_DEVICES", "-1")
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler

try:
    from tensorflow.keras.models import Sequential, load_model
    from tensorflow.keras.layers import LSTM, Dense, Dropout, Input
    from tensorflow.keras.callbacks import EarlyStopping
    TF_OK = True
except Exception:
    load_model = None
    TF_OK = False


def make_lstm_sequences(df: pd.DataFrame, feature_cols: list[str], target_col: str, lookback: int):
    arr = df[feature_cols].replace([np.inf, -np.inf], np.nan).fillna(0).values.astype("float32")
    target = df[target_col].values.astype("float32")
    scaler_x = MinMaxScaler()
    scaler_y = MinMaxScaler()
    xs = scaler_x.fit_transform(arr)
    ys = scaler_y.fit_transform(target.reshape(-1, 1)).ravel()
    X, Y = [], []
    for i in range(lookback, len(df)):
        X.append(xs[i - lookback : i])
        Y.append(ys[i])
    return np.array(X), np.array(Y), scaler_x, scaler_y


def build_lstm(input_shape: tuple[int, int]):
    model = Sequential([
        Input(shape=input_shape),
        LSTM(32, return_sequences=True),
        Dropout(0.12),
        LSTM(16),
        Dense(8, activation="relu"),
        Dense(1),
    ])
    model.compile(optimizer="adam", loss="mse")
    return model


def train_lstm(train_df: pd.DataFrame, feature_cols: list[str], lookback: int = 48, epochs: int = 4):
    if not TF_OK:
        return None
    base = train_df.copy()
    if len(base) > 2160:
        base = base.tail(2160)
    if len(base) <= lookback + 10:
        return None
    X, Y, scaler_x, scaler_y = make_lstm_sequences(base, list(feature_cols), "energy_kwh", lookback)
    model = build_lstm((X.shape[1], X.shape[2]))
    es = EarlyStopping(monitor="val_loss", patience=2, restore_best_weights=True)
    model.fit(
        X,
        Y,
        epochs=epochs,
        batch_size=128,
        validation_split=0.10,
        shuffle=False,
        callbacks=[es],
        verbose=0,
    )
    return model, scaler_x, scaler_y


def predict_lstm_24h(
    trained_bundle,
    train_df: pd.DataFrame,
    future: pd.DataFrame,
    feature_cols: list[str],
    lookback: int = 48,
) -> np.ndarray | None:
    if trained_bundle is None:
        return None
    model, scaler_x, scaler_y = trained_bundle
    combined = train_df.copy()
    predictions = []
    for _, row in future.iterrows():
        feat = row.copy()
        sequence_rows = pd.concat([combined.tail(lookback), pd.DataFrame([feat])], ignore_index=True)
        vals = scaler_x.transform(
            sequence_rows[list(feature_cols)].replace([np.inf, -np.inf], np.nan).fillna(0).values
        )[-lookback:]
        # Direct forward pass avoids 24x tf.data PrefetchDataset overhead on 0.1 CPU
        raw_out = model(vals[np.newaxis, :, :], training=False).numpy()
        p = float(scaler_y.inverse_transform(raw_out)[0, 0])
        p = max(0.0, p)
        predictions.append(p)
        combined = pd.concat([combined, pd.DataFrame([{**feat, "energy_kwh": p}])], ignore_index=True)
    return np.array(predictions)
