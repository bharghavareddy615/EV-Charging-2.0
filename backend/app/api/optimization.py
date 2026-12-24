from fastapi import APIRouter, Depends, HTTPException, Query

from ..core.dependencies import DataStore, get_store
from ..schemas.optimization import (
    EvRequestItem,
    OptimizationRunRequest,
    OptimizationRunResponse,
    RollingHorizonRequest,
    RollingHorizonResponse,
)
from ..services.optimization_service import (
    add_ev_to_queue,
    list_ev_queue,
    remove_ev_from_queue,
    reset_ev_queue,
    run_optimization,
    run_rolling_horizon_benchmark,
)

router = APIRouter(prefix="/optimization", tags=["Optimization"])


@router.post("/run", response_model=OptimizationRunResponse)
def execute_optimization(req: OptimizationRunRequest, store: DataStore = Depends(get_store)):
    try:
        return run_optimization(store, req)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/queue")
def get_queue(station_id: str | None = Query(default=None), store: DataStore = Depends(get_store)):
    return {"requests": list_ev_queue(store, station_id=station_id)}


@router.post("/queue")
def add_queue_item(item: EvRequestItem, store: DataStore = Depends(get_store)):
    try:
        updated = add_ev_to_queue(store, item)
        return {"message": f"Added {item.ev_id} to {item.station_id}.", "requests": updated}
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/queue/reset")
def reset_queue(store: DataStore = Depends(get_store)):
    return {"message": "EV queue restored from source dataset.", "requests": reset_ev_queue(store)}


@router.delete("/queue/{station_id}/{ev_id}")
def delete_queue_item(station_id: str, ev_id: str, store: DataStore = Depends(get_store)):
    try:
        updated = remove_ev_from_queue(store, station_id, ev_id)
        return {"message": f"Removed {ev_id} from {station_id}.", "requests": updated}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/rolling-horizon", response_model=RollingHorizonResponse)
def execute_rolling_horizon(req: RollingHorizonRequest, store: DataStore = Depends(get_store)):
    return run_rolling_horizon_benchmark(store, req)
