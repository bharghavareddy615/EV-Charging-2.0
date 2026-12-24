    import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .core.config import settings
from .core.dependencies import store
from .api import analytics, forecast, model_info, optimization, stations, trip_planner

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("kavali_ev")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Loading default Kavali EV datasets...")
    store.load_defaults()
    logger.info("Default datasets loaded (%d hourly rows, %d stations).", len(store.hs_df), len(store.stations_df))
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Production-oriented FastAPI backend for Kavali EV Charging Intelligence.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled exception: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME, "version": settings.APP_VERSION}


app.include_router(forecast.router, prefix="/api")
app.include_router(stations.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(optimization.router, prefix="/api")
app.include_router(trip_planner.router, prefix="/api")
app.include_router(model_info.router, prefix="/api")
