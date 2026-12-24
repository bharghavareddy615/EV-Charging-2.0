from ..core.dependencies import DataStore


def get_historical_analytics(store: DataStore) -> dict:
    city = store.city_df
    daily = city.groupby("date", as_index=False).agg(
        energy_kwh=("energy_kwh", "sum"),
        sessions=("sessions", "sum"),
        busy_min=("busy_min", "sum"),
    ).sort_values("date")

    monthly = (
        daily.assign(month=daily["date"].dt.to_period("M"))
        .groupby("month", as_index=False)
        .agg(energy_kwh=("energy_kwh", "sum"), sessions=("sessions", "sum"))
    )

    peak_day = daily.loc[daily["energy_kwh"].idxmax()]
    highest_month_idx = monthly["energy_kwh"].idxmax()

    pivot = city.pivot_table(index="hour", columns="dayofweek", values="energy_kwh", aggfunc="mean").fillna(0.0)
    day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    cols = [day_names[i] if i < len(day_names) else str(i) for i in pivot.columns]

    return {
        "kpis": {
            "peak_historical_day": str(peak_day["date"].date()),
            "peak_historical_kwh": round(float(peak_day["energy_kwh"]), 1),
            "highest_month": str(monthly.loc[highest_month_idx, "month"]),
            "highest_month_kwh": round(float(monthly["energy_kwh"].max()), 0),
            "avg_sessions_per_day": round(float(daily["sessions"].mean()), 1),
        },
        "daily": [
            {
                "date": r["date"].strftime("%Y-%m-%d"),
                "energy_kwh": round(float(r["energy_kwh"]), 2),
                "sessions": int(r["sessions"]),
            }
            for _, r in daily.iterrows()
        ],
        "monthly": [
            {
                "month": str(r["month"]),
                "energy_kwh": round(float(r["energy_kwh"]), 2),
                "sessions": int(r["sessions"]),
            }
            for _, r in monthly.iterrows()
        ],
        "heatmap": {
            "days": cols,
            "hours": [int(h) for h in pivot.index.tolist()],
            "values": [[round(float(v), 2) for v in row] for row in pivot.values.tolist()],
        },
    }
