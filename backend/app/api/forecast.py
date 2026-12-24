from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile

from ..core.dependencies import DataStore, get_store
from ..schemas.forecast import CsvUploadResponse, ForecastResponse
from ..services.forecast_service import get_forecast

router = APIRouter(tags=["Forecast & Data"])


@router.get("/forecast", response_model=ForecastResponse)
def read_forecast(
    forecast_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    blend: float = Query(default=0.60, ge=0.0, le=1.0),
    store: DataStore = Depends(get_store),
):
    try:
        return get_forecast(store, forecast_date=forecast_date, blend=blend)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/data/upload", response_model=CsvUploadResponse)
async def upload_csv(
    dataset_type: str = Form(..., description="hourly | stations | sessions | events | ev_requests"),
    file: UploadFile = File(...),
    store: DataStore = Depends(get_store),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")
    try:
        content = await file.read()
        rows, cols = store.update_dataset(dataset_type, content)
        return CsvUploadResponse(
            dataset_type=dataset_type,
            rows_loaded=rows,
            columns=cols,
            message=f"Successfully loaded {rows:,} rows into '{dataset_type}' dataset.",
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"CSV validation failed: {exc}") from exc
