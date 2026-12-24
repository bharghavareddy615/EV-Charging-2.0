from fastapi import APIRouter, Depends

from ..core.dependencies import DataStore, get_store
from ..schemas.station import TripPlannerRequest, TripPlannerResponse
from ..services.trip_service import recommend_stations

router = APIRouter(prefix="/trip-planner", tags=["Trip Planner"])


@router.post("/recommend", response_model=TripPlannerResponse)
def get_trip_recommendations(req: TripPlannerRequest, store: DataStore = Depends(get_store)):
    return recommend_stations(store, req)
