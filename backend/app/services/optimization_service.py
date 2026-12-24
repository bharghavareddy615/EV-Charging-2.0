import pandas as pd

from ..core.config import settings
from ..core.dependencies import DataStore
from ..models.hybrid_model import compute_hybrid_forecast, compute_station_forecasts
from ..optimization.power_allocator import (
    check_dynamic_grid_power,
    optimize_charging_power_allocation,
    simulate_rolling_horizon,
)
from ..schemas.optimization import (
    AllocatedEvItem,
    EvRequestItem,
    GridStatusResponse,
    OptimizationRunRequest,
    OptimizationRunResponse,
    RollingHorizonRequest,
    RollingHorizonResponse,
    RollingHorizonSlotItem,
    RollingHorizonSummaryItem,
)
from .forecast_service import parse_forecast_date

PRIO_MAP = {"Emergency / Fleet": 4, "Emergency": 4, "Fleet": 3.5, "High": 3, "Normal": 2, "Low": 1}


def list_ev_queue(store: DataStore, station_id: str | None = None) -> list[dict]:
    df = store.ev_requests_queue
    if df is None or df.empty:
        return []
    if station_id:
        df = df[df["station_id"].astype(str) == str(station_id)]
    return df.fillna("").to_dict(orient="records")


def add_ev_to_queue(store: DataStore, item: EvRequestItem) -> list[dict]:
    if not store.ev_requests_queue.empty and "ev_id" in store.ev_requests_queue.columns:
        dup = store.ev_requests_queue[
            (store.ev_requests_queue["ev_id"].astype(str) == item.ev_id)
            & (store.ev_requests_queue["station_id"].astype(str) == item.station_id)
        ]
        if not dup.empty:
            raise ValueError(f"EV ID '{item.ev_id}' already exists at station '{item.station_id}'.")

    new_row = pd.DataFrame([{
        "station_id": item.station_id,
        "ev_id": item.ev_id,
        "vehicle_model": item.vehicle_model,
        "battery_capacity_kwh": item.battery_capacity_kwh,
        "current_soc": item.current_soc,
        "target_soc": item.target_soc,
        "max_charging_power_kw": item.max_charging_power_kw,
        "remaining_time_hours": item.remaining_time_hours,
        "priority_tier": item.priority_tier,
        "priority_score": PRIO_MAP.get(item.priority_tier, 2),
    }])
    store.ev_requests_queue = pd.concat([store.ev_requests_queue, new_row], ignore_index=True)
    return list_ev_queue(store, item.station_id)


def reset_ev_queue(store: DataStore) -> list[dict]:
    store.ev_requests_queue = store.ev_requests_default.copy()
    return list_ev_queue(store)


def remove_ev_from_queue(store: DataStore, station_id: str, ev_id: str) -> list[dict]:
    df = store.ev_requests_queue
    if df is None or df.empty:
        raise ValueError(f"EV '{ev_id}' not found at station '{station_id}'.")
    mask = (df["station_id"].astype(str) == str(station_id)) & (df["ev_id"].astype(str) == str(ev_id))
    if not mask.any():
        raise ValueError(f"EV '{ev_id}' not found at station '{station_id}'.")
    store.ev_requests_queue = df[~mask].reset_index(drop=True)
    return list_ev_queue(store, station_id)


def run_optimization(store: DataStore, req: OptimizationRunRequest) -> OptimizationRunResponse:
    st_rows = store.stations_df[store.stations_df["station_id"] == req.station_id]
    if st_rows.empty:
        raise ValueError(f"Station '{req.station_id}' not found.")
    st_row = st_rows.iloc[0]
    rated_cap = float(st_row["rated_power_kw"])
    num_chargers = int(st_row.get("num_chargers", 1))
    chargers_desc = str(st_row.get("chargers", f"DC {rated_cap}kW"))
    station_name = str(st_row.get("station_name", req.station_id))
    area = str(st_row.get("area", "Kavali"))

    fdate = parse_forecast_date(req.forecast_date)
    fut = store.get_hybrid_forecast(fdate, req.blend)
    st_forecasts = compute_station_forecasts(
        fut["forecast_kwh"].values, store.hs_df, list(store.stations_df["station_id"].unique())
    )
    st_hourly_forecast = st_forecasts.get(req.station_id, [25.0] * 24)
    current_hour_idx = pd.Timestamp.now().hour % max(1, len(st_hourly_forecast))
    st_forecast_hour_demand = float(st_hourly_forecast[current_hour_idx])

    grid_raw = check_dynamic_grid_power(
        ev_requests_df=store.ev_requests_queue,
        station_id=req.station_id,
        station_capacity_kw=rated_cap,
        max_grid_capacity_kw=settings.MAX_GRID_CAPACITY_KW,
    )
    if grid_raw.get("grid_limit_reached"):
        alert_level = "limit"
    elif grid_raw["extra_grid_power_kw"] > 0:
        alert_level = "additional_grid"
    else:
        alert_level = "normal"

    headroom_override = req.headroom_override_kw if req.headroom_mode == "manual" else None
    opt_res = optimize_charging_power_allocation(
        station_id=req.station_id,
        ev_requests_df=store.ev_requests_queue,
        station_capacity_kw=grid_raw["available_grid_power_kw"],
        forecasted_demand_kwh=st_forecast_hour_demand,
        decision_interval_hours=req.decision_interval_hours,
        headroom_override_kw=headroom_override,
    )

    alloc_items = []
    opt_df = opt_res["df"]
    if opt_df is not None and not opt_df.empty:
        for _, r in opt_df.iterrows():
            alloc_items.append(
                AllocatedEvItem(
                    station_name=str(r["station_name"]),
                    forecast_demand_kwh=round(float(r["forecast_demand_kwh"]), 1),
                    station_capacity_kw=round(float(r["station_capacity_kw"]), 1),
                    usable_charging_power_kw=round(float(r["usable_charging_power_kw"]), 1),
                    ev_id=str(r["ev_id"]),
                    vehicle_model=str(r["vehicle_model"]),
                    battery_capacity_kwh=round(float(r["battery_capacity_kwh"]), 1),
                    current_soc=round(float(r["current_soc"]), 1),
                    target_soc=round(float(r["target_soc"]), 1),
                    required_energy_kwh=round(float(r["required_energy_kwh"]), 2),
                    remaining_time_hours=round(float(r["remaining_time_hours"]), 2),
                    priority_tier=str(r["priority_tier"]),
                    max_charging_power_kw=round(float(r["max_charging_power_kw"]), 2),
                    max_interval_power_kw=round(float(r["max_interval_power_kw"]), 2),
                    urgency_score=round(float(r["urgency_score"]), 2),
                    allocated_power_kw=round(float(r["allocated_power_kw"]), 2),
                    energy_delivered_next_hour_kwh=round(float(r["energy_delivered_next_hour_kwh"]), 2),
                    projected_soc=round(float(r["projected_soc"]), 1),
                )
            )

    return OptimizationRunResponse(
        station_id=req.station_id,
        station_name=station_name,
        area=area,
        rated_capacity_kw=rated_cap,
        num_chargers=num_chargers,
        chargers_desc=chargers_desc,
        status=opt_res["status"],
        is_optimal=bool(opt_res["is_optimal"]),
        station_capacity_kw=round(float(opt_res["station_capacity_kw"]), 1),
        usable_power_kw=round(float(opt_res["usable_power_kw"]), 1),
        estimated_background_load_kw=round(float(opt_res.get("estimated_background_load_kw", 0.0)), 2),
        headroom_method=str(opt_res.get("headroom_method", "")),
        forecasted_demand_kwh=round(float(opt_res["forecasted_demand_kwh"]), 1),
        total_allocated_kw=round(float(opt_res["total_allocated_kw"]), 2),
        total_required_kwh=round(float(opt_res["total_required_kwh"]), 1),
        total_delivered_kwh=round(float(opt_res["total_delivered_kwh"]), 1),
        grid_status=GridStatusResponse(alert_level=alert_level, **grid_raw),
        allocations=alloc_items,
    )


def run_rolling_horizon_benchmark(store: DataStore, req: RollingHorizonRequest) -> RollingHorizonResponse:
    df = store.ev_requests_queue
    base_requests = (
        df[df["station_id"].astype(str) == str(req.station_id)].copy()
        if df is not None and not df.empty and "station_id" in df.columns
        else pd.DataFrame()
    )
    if not base_requests.empty:
        base_requests["arrival_offset_min"] = 0.0

    if req.include_test_arrival:
        dynamic_row = {
            "station_id": req.station_id,
            "ev_id": req.test_ev_id,
            "vehicle_model": "Dynamic arrival",
            "battery_capacity_kwh": req.test_battery_kwh,
            "current_soc": req.test_soc,
            "target_soc": req.test_target_soc,
            "max_charging_power_kw": req.test_max_power_kw,
            "remaining_time_hours": req.test_deadline_hours,
            "priority_tier": req.test_priority,
            "priority_score": PRIO_MAP.get(req.test_priority, 2),
            "arrival_offset_min": float(req.test_arrival_offset_min),
        }
        sim_requests = pd.concat([base_requests, pd.DataFrame([dynamic_row])], ignore_index=True)
    else:
        sim_requests = base_requests

    if sim_requests.empty:
        return RollingHorizonResponse(summaries=[], timeline=[], proposed_schedule=[])

    schedules = []
    summaries = []
    for policy_name in ["FCFS", "Priority-based", "Proposed weighted-fair"]:
        sched, summ = simulate_rolling_horizon(
            sim_requests, req.usable_power_kw, float(req.horizon_hours), int(req.interval_minutes), policy_name
        )
        if not sched.empty:
            schedules.append(sched)
        if not summ.empty:
            summaries.append(RollingHorizonSummaryItem(**summ.iloc[0].to_dict()))

    timeline = []
    proposed_schedule = []
    if schedules:
        all_sched = pd.concat(schedules, ignore_index=True)
        grouped = all_sched.groupby(["minute", "policy"], as_index=False)["allocated_power_kw"].sum()
        piv = grouped.pivot(index="minute", columns="policy", values="allocated_power_kw").fillna(0.0).reset_index()
        timeline = piv.to_dict(orient="records")
        prop_df = all_sched[all_sched["policy"] == "Proposed weighted-fair"].head(100)
        proposed_schedule = [RollingHorizonSlotItem(**r) for r in prop_df.to_dict(orient="records")]

    return RollingHorizonResponse(
        summaries=summaries,
        timeline=timeline,
        proposed_schedule=proposed_schedule,
    )
