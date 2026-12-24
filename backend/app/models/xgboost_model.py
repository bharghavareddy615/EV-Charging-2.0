import numpy as np
import pandas as pd
from xgboost import XGBRegressor


def xgb_train(train: pd.DataFrame, features: list[str]) -> XGBRegressor:
    X = train[list(features)].replace([np.inf, -np.inf], np.nan).fillna(0)
    y = train["energy_kwh"].astype(float)
    model = XGBRegressor(
        n_estimators=120,
        max_depth=6,
        learning_rate=0.045,
        subsample=0.85,
        colsample_bytree=0.85,
        min_child_weight=3,
        reg_alpha=0.05,
        reg_lambda=1.2,
        objective="reg:squarederror",
        random_state=42,
        n_jobs=-1,
        tree_method="hist",
    )
    model.fit(X, y, verbose=False)
    return model


def predict_xgb_24h(model: XGBRegressor, fut: pd.DataFrame, features: list[str]) -> list[float]:
    xgb_pred = []
    for _, r in fut.iterrows():
        xx = pd.DataFrame([r])[features].replace([np.inf, -np.inf], np.nan).fillna(0)
        prediction = float(model.predict(xx)[0])
        prediction = max(0.0, prediction)
        prediction *= max(0.0, 1 + r.get("event_impact_pct", 0.0) / 100.0)
        xgb_pred.append(prediction)
    return xgb_pred
