from fastapi import APIRouter, Depends

from ..core.dependencies import DataStore, get_store
from ..services.analytics_service import get_historical_analytics

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("")
def read_analytics(store: DataStore = Depends(get_store)):
    return get_historical_analytics(store)
