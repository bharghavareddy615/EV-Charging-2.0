from fastapi import APIRouter, Depends, HTTPException

from ..core.dependencies import DataStore, get_store
from ..schemas.station import StationHistoryPoint, StationSummaryItem
from ..services.station_service import get_station_history, get_stations_summary

router = APIRouter(prefix="/stations", tags=["Stations"])


@router.get("", response_model=list[StationSummaryItem])
def list_stations(store: DataStore = Depends(get_store)):
    return get_stations_summary(store)


@router.get("/{station_id}/history", response_model=list[StationHistoryPoint])
def read_station_history(station_id: str, store: DataStore = Depends(get_store)):
    history = get_station_history(store, station_id)
    if not history:
        raise HTTPException(status_code=404, detail=f"No historical data found for station '{station_id}'.")
    return history
