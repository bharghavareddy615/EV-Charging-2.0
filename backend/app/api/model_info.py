from fastapi import APIRouter, Depends

from ..core.dependencies import DataStore, get_store
from ..schemas.forecast import ModelInfoResponse
from ..services.forecast_service import get_model_info

router = APIRouter(prefix="/model-info", tags=["Model Info"])


@router.get("", response_model=ModelInfoResponse)
def read_model_info(store: DataStore = Depends(get_store)):
    return get_model_info(store)
