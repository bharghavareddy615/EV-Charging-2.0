import numpy as np
import pandas as pd
from scipy.optimize import linprog

try:
    import pulp
    PULP_OK = True
except Exception:
    pulp = None
    PULP_OK = False


def check_dynamic_grid_power(
    ev_requests_df: pd.DataFrame,
    station_id: str,
    station_capacity_kw: float,
    max_grid_capacity_kw: float = 150.0,
) -> dict:
    """Simulated grid-power monitor; max_grid_capacity_kw is a strict ceiling."""
    station_capacity = max(0.0, float(station_capacity_kw))
    grid_limit = max(0.0, float(max_grid_capacity_kw))
    base_available = min(station_capacity, grid_limit)

    empty_result = {
        "alert": False,
        "requested_power_kw": 0.0,
        "available_grid_power_kw": round(base_available, 2),
        "extra_grid_power_kw": 0.0,
        "additional_grid_requested_kw": 0.0,
        "additional_grid_used_kw": 0.0,
        "max_grid_capacity_kw": round(grid_limit, 2),
        "grid_limit_reached": False,
        "message": "No active EV demand at this station.",
    }
    if ev_requests_df is None or ev_requests_df.empty or "station_id" not in ev_requests_df.columns:
        return empty_result

    reqs = ev_requests_df[ev_requests_df["station_id"].astype(str) == str(station_id)].copy()
    if reqs.empty:
        return empty_result

    requested_power_kw = 0.0
    for _, row in reqs.iterrows():
        battery = max(0.1, float(row.get("battery_capacity_kwh", 40.0)))
        current_soc = float(np.clip(row.get("current_soc", 20.0), 0.0, 100.0))
        target_soc = float(np.clip(row.get("target_soc", 80.0), 0.0, 100.0))
        remaining_time = max(0.25, float(row.get("remaining_time_hours", 1.0)))
        max_power = max(0.0, float(row.get("max_charging_power_kw", 30.0)))
        energy_needed = max(0.0, (target_soc - current_soc) * battery / 100.0)
        requested_power_kw += min(energy_needed / remaining_time, max_power)

    extra_needed = max(0.0, requested_power_kw - base_available)
    extra_available = min(extra_needed, max(0.0, grid_limit - base_available))
    available_capacity = base_available + extra_available
    limit_reached = requested_power_kw > grid_limit + 1e-9

    if limit_reached:
        message = (
            f"GRID LIMIT REACHED: requested EV power is {requested_power_kw:.1f} kW; "
            f"simulation limit is {grid_limit:.1f} kW. Allocation is capped."
        )
    elif extra_available > 0:
        message = (
            f"Additional simulated grid power: {extra_available:.1f} kW "
            f"for {requested_power_kw:.1f} kW requested."
        )
    else:
        message = "EV demand is within the station's available capacity."

    return {
        "alert": bool(extra_available > 0 or limit_reached),
        "requested_power_kw": round(requested_power_kw, 2),
        "available_grid_power_kw": round(available_capacity, 2),
        "extra_grid_power_kw": round(extra_available, 2),
        "additional_grid_requested_kw": round(extra_needed, 2),
        "additional_grid_used_kw": round(extra_available, 2),
        "max_grid_capacity_kw": round(grid_limit, 2),
        "grid_limit_reached": bool(limit_reached),
        "message": message,
    }


def optimize_charging_power_allocation(
    station_id: str,
    ev_requests_df: pd.DataFrame,
    station_capacity_kw: float,
    forecasted_demand_kwh: float,
    decision_interval_hours: float = 1.0,
    headroom_override_kw: float | None = None,
) -> dict:
    """Intelligent EV Charging Power Allocation using PuLP 4.0 with SciPy HiGHS fallback."""
    if ev_requests_df is None or ev_requests_df.empty:
        return {
            "status": "No Requests",
            "is_optimal": False,
            "station_id": station_id,
            "station_capacity_kw": float(station_capacity_kw),
            "usable_power_kw": float(station_capacity_kw),
            "estimated_background_load_kw": 0.0,
            "headroom_method": "no requests",
            "forecasted_demand_kwh": float(forecasted_demand_kwh) if forecasted_demand_kwh is not None else 0.0,
            "total_allocated_kw": 0.0,
            "total_required_kwh": 0.0,
            "total_delivered_kwh": 0.0,
            "df": pd.DataFrame(),
        }

    reqs = ev_requests_df[ev_requests_df["station_id"].astype(str) == str(station_id)].copy().reset_index(drop=True)
    if reqs.empty:
        return {
            "status": "No Active EVs",
            "is_optimal": False,
            "station_id": station_id,
            "station_capacity_kw": float(station_capacity_kw),
            "usable_power_kw": float(station_capacity_kw),
            "estimated_background_load_kw": 0.0,
            "headroom_method": "no active EVs",
            "forecasted_demand_kwh": float(forecasted_demand_kwh) if forecasted_demand_kwh is not None else 0.0,
            "total_allocated_kw": 0.0,
            "total_required_kwh": 0.0,
            "total_delivered_kwh": 0.0,
            "df": pd.DataFrame(),
        }

    dt = max(0.1, float(decision_interval_hours))
    aliases = {"current_soc": "current_soc_pct", "target_soc": "target_soc_pct"}
    for canonical, source in aliases.items():
        if canonical not in reqs.columns and source in reqs.columns:
            reqs[canonical] = reqs[source]
    if "ev_id" not in reqs.columns:
        reqs["ev_id"] = [f"EV-{i+1:03d}" for i in range(len(reqs))]
    if "vehicle_model" not in reqs.columns:
        reqs["vehicle_model"] = "EV"
    if "priority_tier" not in reqs.columns:
        reqs["priority_tier"] = "Normal"
    if "remaining_time_hours" not in reqs.columns:
        if {"arrival_datetime", "departure_deadline"}.issubset(reqs.columns):
            arr = pd.to_datetime(reqs["arrival_datetime"], errors="coerce")
            dep = pd.to_datetime(reqs["departure_deadline"], errors="coerce")
            reqs["remaining_time_hours"] = (dep - arr).dt.total_seconds() / 3600.0
        else:
            reqs["remaining_time_hours"] = 1.5

    for col, val in [
        ("battery_capacity_kwh", 40.0),
        ("current_soc", 20.0),
        ("target_soc", 80.0),
        ("max_charging_power_kw", 30.0),
    ]:
        if col not in reqs.columns:
            reqs[col] = val

    reqs["battery_capacity_kwh"] = pd.to_numeric(reqs["battery_capacity_kwh"], errors="coerce").fillna(40.0).clip(lower=0.1)
    reqs["current_soc"] = pd.to_numeric(reqs["current_soc"], errors="coerce").fillna(20.0).clip(0, 100)
    reqs["target_soc"] = pd.to_numeric(reqs["target_soc"], errors="coerce").fillna(80.0).clip(0, 100)
    reqs["max_charging_power_kw"] = pd.to_numeric(reqs["max_charging_power_kw"], errors="coerce").fillna(30.0).clip(lower=0.0)
    reqs["remaining_time_hours"] = pd.to_numeric(reqs["remaining_time_hours"], errors="coerce").fillna(1.5).clip(lower=0.1)

    tier_map = {"Emergency / Fleet": 4.0, "Emergency": 4.0, "Fleet": 3.5, "High": 3.0, "Normal": 2.0, "Low": 1.0}
    if "priority_score" not in reqs.columns:
        reqs["priority_score"] = reqs["priority_tier"].map(tier_map).fillna(2.0)
    else:
        reqs["priority_score"] = pd.to_numeric(reqs["priority_score"], errors="coerce").fillna(2.0)
    reqs["priority_tier"] = reqs["priority_tier"].fillna("Normal").astype(str)

    reqs["required_energy_kwh"] = (
        (reqs["target_soc"] - reqs["current_soc"]).clip(lower=0.0) * reqs["battery_capacity_kwh"] / 100.0
    )
    reqs["max_interval_power_kw"] = reqs["required_energy_kwh"] / dt
    reqs["effective_power_limit_kw"] = reqs[["max_charging_power_kw", "max_interval_power_kw"]].min(axis=1)

    reqs["min_power_needed_kw"] = reqs["required_energy_kwh"] / reqs["remaining_time_hours"].clip(lower=0.25)
    time_pressure = (reqs["min_power_needed_kw"] / reqs["max_charging_power_kw"].clip(lower=0.1)).clip(upper=3.0)
    soc_deficit = 1.0 - reqs["current_soc"] / 100.0
    prio_weight = reqs["priority_score"]
    reqs["urgency_score"] = 3.0 * time_pressure + 2.5 * soc_deficit + 1.2 * prio_weight

    rated_capacity = max(0.0, float(station_capacity_kw))
    forecast_val = max(0.0, float(forecasted_demand_kwh)) if forecasted_demand_kwh is not None else 0.0
    estimated_background_load_kw = min(rated_capacity, forecast_val / dt)
    if headroom_override_kw is not None:
        usable_power_kw = float(np.clip(float(headroom_override_kw), 0.0, rated_capacity))
        headroom_method = "manual override (clamped to rated capacity)"
    else:
        usable_power_kw = max(0.0, rated_capacity - estimated_background_load_kw)
        headroom_method = "rated capacity minus forecast average load (estimate)"

    allocations: list[float] = []
    status_str = "Optimal"
    is_optimal = True

    if PULP_OK:
        try:
            prob = pulp.LpProblem(f"EV_Power_Allocation_{station_id}", pulp.LpMaximize)
            p_base = {}
            p_boost = {}
            for _, r in reqs.iterrows():
                eid = str(r["ev_id"])
                p_lim = float(r["effective_power_limit_kw"])
                b_cap = min(p_lim, max(3.0, 0.30 * p_lim)) if p_lim > 0 else 0.0
                p_base[eid] = prob.add_variable(f"{eid}_base", lowBound=0.0, upBound=b_cap)
                p_boost[eid] = prob.add_variable(f"{eid}_boost", lowBound=0.0, upBound=max(0.0, p_lim - b_cap))

            prob += pulp.lpSum([p_base[str(r["ev_id"])] + p_boost[str(r["ev_id"])] for _, r in reqs.iterrows()]) <= usable_power_kw
            obj_terms = [
                (50.0 + float(r["urgency_score"])) * p_base[str(r["ev_id"])]
                + float(r["urgency_score"]) * p_boost[str(r["ev_id"])]
                for _, r in reqs.iterrows()
            ]
            prob += pulp.lpSum(obj_terms)

            solver = None
            try:
                if hasattr(pulp, "HiGHS") and pulp.HiGHS().available():
                    solver = pulp.HiGHS(msg=False)
            except Exception:
                pass
            if solver is None:
                for s_name in ["COIN_CMD", "GLPK_CMD", "SCIP_CMD"]:
                    try:
                        s = getattr(pulp, s_name)(msg=False)
                        if s.available():
                            solver = s
                            break
                    except Exception:
                        pass

            res = prob.solve(solver) if solver is not None else prob.solve()
            status_str = res.status_str if hasattr(res, "status_str") else "Optimal"
            is_optimal = (
                (res.status == pulp.LpSolveStatus.Optimal)
                if hasattr(res, "status") and hasattr(pulp, "LpSolveStatus")
                else True
            )

            for _, r in reqs.iterrows():
                eid = str(r["ev_id"])
                val_base = float(pulp.value(p_base[eid])) if pulp.value(p_base[eid]) is not None else 0.0
                val_boost = float(pulp.value(p_boost[eid])) if pulp.value(p_boost[eid]) is not None else 0.0
                total_p = min(max(0.0, val_base + val_boost), float(r["effective_power_limit_kw"]))
                allocations.append(round(total_p, 2))
        except Exception:
            allocations = []

    if not allocations or len(allocations) != len(reqs):
        try:
            n = len(reqs)
            c = []
            bounds = []
            for _, r in reqs.iterrows():
                u = float(r["urgency_score"])
                p_lim = float(r["effective_power_limit_kw"])
                b_cap = min(p_lim, max(3.0, 0.30 * p_lim)) if p_lim > 0 else 0.0
                c.extend([-(50.0 + u), -u])
                bounds.extend([(0.0, b_cap), (0.0, max(0.0, p_lim - b_cap))])

            res_lp = linprog(c, A_ub=[[1.0] * (2 * n)], b_ub=[usable_power_kw], bounds=bounds, method="highs")
            if res_lp.success:
                status_str = "Optimal"
                is_optimal = True
                allocations = [
                    round(min(float(reqs.loc[i, "effective_power_limit_kw"]), float(res_lp.x[2 * i] + res_lp.x[2 * i + 1])), 2)
                    for i in range(n)
                ]
            else:
                status_str = "Feasible"
                allocations = [round(min(float(r["effective_power_limit_kw"]), usable_power_kw / n), 2) for _, r in reqs.iterrows()]
        except Exception:
            status_str = "Feasible"
            n = len(reqs)
            allocations = [round(min(float(r["effective_power_limit_kw"]), usable_power_kw / n), 2) for _, r in reqs.iterrows()]

    delivered_kwh = []
    projected_soc = []
    for idx, r in reqs.iterrows():
        total_p = allocations[idx]
        e_del = round(total_p * dt, 2)
        delivered_kwh.append(e_del)
        new_soc = min(float(r["target_soc"]), float(r["current_soc"]) + (e_del / float(r["battery_capacity_kwh"])) * 100.0)
        projected_soc.append(round(new_soc, 1))

    if "station_name" not in reqs.columns:
        reqs["station_name"] = station_id
    else:
        reqs["station_name"] = reqs["station_name"].fillna(station_id).astype(str)
    reqs["forecast_demand_kwh"] = round(float(forecasted_demand_kwh), 1) if forecasted_demand_kwh is not None else 0.0
    reqs["station_capacity_kw"] = round(rated_capacity, 1)
    reqs["usable_charging_power_kw"] = round(usable_power_kw, 1)
    reqs["allocated_power_kw"] = allocations
    reqs["energy_delivered_next_hour_kwh"] = delivered_kwh
    reqs["projected_soc"] = projected_soc

    return {
        "status": status_str,
        "is_optimal": is_optimal,
        "station_id": station_id,
        "station_capacity_kw": rated_capacity,
        "usable_power_kw": usable_power_kw,
        "estimated_background_load_kw": round(estimated_background_load_kw, 2),
        "headroom_method": headroom_method,
        "forecasted_demand_kwh": forecast_val,
        "total_allocated_kw": round(sum(allocations), 2),
        "total_required_kwh": round(float(reqs["required_energy_kwh"].sum()), 1),
        "total_delivered_kwh": round(sum(delivered_kwh), 1),
        "df": reqs,
    }


def simulate_rolling_horizon(
    ev_requests_df: pd.DataFrame,
    station_capacity_kw: float,
    horizon_hours: float = 4.0,
    interval_minutes: int = 15,
    policy: str = "proposed",
) -> tuple[pd.DataFrame, pd.DataFrame]:
    if ev_requests_df is None or ev_requests_df.empty:
        return pd.DataFrame(), pd.DataFrame()
    df = ev_requests_df.copy().reset_index(drop=True)
    aliases = {"current_soc_pct": "current_soc", "target_soc_pct": "target_soc"}
    for source, target in aliases.items():
        if target not in df and source in df:
            df[target] = df[source]
    defaults = {
        "ev_id": None,
        "battery_capacity_kwh": 50.0,
        "current_soc": 20.0,
        "target_soc": 80.0,
        "max_charging_power_kw": 30.0,
        "remaining_time_hours": 2.0,
        "priority_tier": "Normal",
        "priority_score": 2.0,
    }
    for col, val in defaults.items():
        if col not in df:
            df[col] = val
    if df["ev_id"].isna().all():
        df["ev_id"] = [f"EV-{i+1:03d}" for i in range(len(df))]
    df["ev_id"] = df["ev_id"].fillna(pd.Series([f"EV-{i+1:03d}" for i in range(len(df))]))
    for col, default in [
        ("battery_capacity_kwh", 50), ("current_soc", 20), ("target_soc", 80),
        ("max_charging_power_kw", 30), ("remaining_time_hours", 2), ("priority_score", 2),
    ]:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(default)
    df["battery_capacity_kwh"] = df["battery_capacity_kwh"].clip(0.1, None)
    df["current_soc"] = df["current_soc"].clip(0, 100)
    df["target_soc"] = df["target_soc"].clip(0, 100)
    df["max_charging_power_kw"] = df["max_charging_power_kw"].clip(0, None)
    df["remaining_time_hours"] = df["remaining_time_hours"].clip(0, None)
    if "arrival_offset_min" not in df:
        df["arrival_offset_min"] = 0.0
    df["arrival_offset_min"] = pd.to_numeric(df["arrival_offset_min"], errors="coerce").fillna(0).clip(0, None)
    df["initial_soc"] = df["current_soc"]
    df["energy_need_initial"] = (df["target_soc"] - df["current_soc"]).clip(0) * df["battery_capacity_kwh"] / 100
    df["energy_remaining"] = df["energy_need_initial"]
    df["arrival_min"] = df["arrival_offset_min"]
    df["deadline_min"] = df["arrival_min"] + df["remaining_time_hours"] * 60
    df["first_charge_min"] = np.nan
    df["delivered_total"] = 0.0
    dt_min = max(5, int(interval_minutes))
    dt_h = dt_min / 60.0
    cap = max(0.0, float(station_capacity_kw))
    horizon_min = int(max(0.25, horizon_hours) * 60)
    rows = []
    tier = {"Emergency / Fleet": 4.0, "Emergency": 4.0, "Fleet": 3.5, "High": 3.0, "Normal": 2.0, "Low": 1.0}
    for t in range(0, horizon_min, dt_min):
        active = df.index[(df.arrival_min <= t) & (df.deadline_min > t) & (df.energy_remaining > 1e-6)].tolist()
        if not active or cap <= 0:
            continue
        power_limits = {
            i: min(float(df.at[i, "max_charging_power_kw"]), float(df.at[i, "energy_remaining"]) / dt_h)
            for i in active
        }
        if policy == "FCFS":
            order = sorted(active, key=lambda i: (df.at[i, "arrival_min"], i))
            alloc = {i: 0.0 for i in active}
            left = cap
            for i in order:
                p = min(power_limits[i], left)
                alloc[i] = p
                left -= p
        elif policy == "Priority-based":
            order = sorted(
                active,
                key=lambda i: (
                    -tier.get(str(df.at[i, "priority_tier"]), float(df.at[i, "priority_score"])),
                    df.at[i, "deadline_min"],
                    df.at[i, "arrival_min"],
                ),
            )
            alloc = {i: 0.0 for i in active}
            left = cap
            for i in order:
                p = min(power_limits[i], left)
                alloc[i] = p
                left -= p
        else:
            alloc = {i: 0.0 for i in active}
            left = cap
            weights = {}
            for i in active:
                rem = max(1.0, df.at[i, "deadline_min"] - t)
                need = float(df.at[i, "energy_remaining"])
                urgency = min(4.0, need / max(0.25, rem / 60.0) / max(1.0, power_limits[i]))
                age = max(0.0, t - df.at[i, "arrival_min"]) / max(15.0, dt_min)
                weights[i] = (
                    1.0
                    + 0.55 * tier.get(str(df.at[i, "priority_tier"]), float(df.at[i, "priority_score"])) / 4.0
                    + 0.35 * urgency
                    + min(1.5, 0.05 * age)
                )
            remaining = set(active)
            for _ in range(len(active) + 2):
                if left <= 1e-8 or not remaining:
                    break
                total_w = sum(weights[i] for i in remaining)
                saturated = []
                used = 0.0
                for i in list(remaining):
                    share = left * weights[i] / max(total_w, 1e-9)
                    add = min(share, power_limits[i] - alloc[i])
                    alloc[i] += add
                    used += add
                    if power_limits[i] - alloc[i] <= 1e-7:
                        saturated.append(i)
                left -= used
                remaining.difference_update(saturated)
                if used <= 1e-8:
                    break
        for i, p_kw in alloc.items():
            p_kw = max(0.0, min(float(p_kw), power_limits[i]))
            energy = min(float(df.at[i, "energy_remaining"]), p_kw * dt_h)
            if energy > 1e-8 and pd.isna(df.at[i, "first_charge_min"]):
                df.at[i, "first_charge_min"] = t
            df.at[i, "energy_remaining"] -= energy
            df.at[i, "delivered_total"] += energy
            rows.append({
                "minute": t,
                "interval_minutes": dt_min,
                "ev_id": str(df.at[i, "ev_id"]),
                "policy": policy,
                "allocated_power_kw": round(p_kw, 2),
                "energy_delivered_kwh": round(energy, 3),
                "soc_after_slot_pct": round(
                    min(
                        float(df.at[i, "target_soc"]),
                        float(df.at[i, "initial_soc"]) + 100 * float(df.at[i, "delivered_total"]) / float(df.at[i, "battery_capacity_kwh"]),
                    ),
                    2,
                ),
            })
    df["missed_deadline"] = (df["deadline_min"] <= horizon_min) & (df["energy_remaining"] > 0.05)
    df["wait_min"] = (
        (df["first_charge_min"] - df["arrival_min"])
        .fillna(np.minimum(df["deadline_min"], horizon_min) - df["arrival_min"])
        .clip(lower=0)
    )
    summary = pd.DataFrame([{
        "policy": policy,
        "energy_delivered_kwh": round(float(df.delivered_total.sum()), 2),
        "evs_missed_deadline": int(df.missed_deadline.sum()),
        "avg_wait_min": round(float(df.wait_min.mean()), 2) if len(df) else 0.0,
        "station_utilization_pct": round(
            100 * sum(r["allocated_power_kw"] for r in rows) / (max(1, len(range(0, horizon_min, dt_min))) * cap), 2
        ) if cap > 0 else 0.0,
        "evs_served": int((df.energy_remaining <= 0.05).sum()),
        "ev_count": len(df),
    }])
    return pd.DataFrame(rows), summary
