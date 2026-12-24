from ..core.dependencies import DataStore
from ..schemas.station import StationHistoryPoint, StationSummaryItem


def get_stations_summary(store: DataStore) -> list[StationSummaryItem]:
    hs = store.hs_df
    stations = store.stations_df

    station_daily = hs.groupby(["station_id", "date"], as_index=False).agg(
        energy_kwh=("energy_kwh", "sum"),
        sessions=("sessions", "sum"),
        busy_min=("busy_min", "sum"),
    )
    station_summary = station_daily.groupby("station_id", as_index=False).agg(
        total_energy_kwh=("energy_kwh", "sum"),
        avg_daily_kwh=("energy_kwh", "mean"),
        total_sessions=("sessions", "sum"),
        avg_busy_min=("busy_min", "mean"),
    )
    merged = station_summary.merge(stations, on="station_id", how="left").sort_values(
        "total_energy_kwh", ascending=False
    )

    items = []
    for _, r in merged.iterrows():
        items.append(
            StationSummaryItem(
                station_id=str(r["station_id"]),
                station_name=str(r.get("station_name", r["station_id"])),
                area=str(r.get("area", "Kavali")),
                num_chargers=int(r.get("num_chargers", 1)),
                chargers=str(r.get("chargers", "")),
                rated_power_kw=round(float(r.get("rated_power_kw", 50.0)), 1),
                source_note=str(r.get("source_note", "")),
                total_energy_kwh=round(float(r["total_energy_kwh"]), 1),
                avg_daily_kwh=round(float(r["avg_daily_kwh"]), 1),
                total_sessions=int(r["total_sessions"]),
                avg_busy_min=round(float(r["avg_busy_min"]), 1),
            )
        )
    return items


def get_station_history(store: DataStore, station_id: str) -> list[StationHistoryPoint]:
    hs = store.hs_df
    station_daily = hs[hs["station_id"] == station_id].groupby("date", as_index=False).agg(
        energy_kwh=("energy_kwh", "sum"),
        sessions=("sessions", "sum"),
        busy_min=("busy_min", "sum"),
    ).sort_values("date")

    return [
        StationHistoryPoint(
            date=r["date"].strftime("%Y-%m-%d"),
            energy_kwh=round(float(r["energy_kwh"]), 2),
            sessions=int(r["sessions"]),
            busy_min=round(float(r["busy_min"]), 1),
        )
        for _, r in station_daily.iterrows()
    ]
