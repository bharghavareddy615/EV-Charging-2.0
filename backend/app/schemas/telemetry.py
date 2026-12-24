"""Future ESP32 IoT telemetry schema contracts (not active in current CSV-based phase)."""

from datetime import datetime
from pydantic import BaseModel, Field


class Esp32TelemetryPayload(BaseModel):
    device_id: str
    station_id: str
    charger_id: str
    voltage_v: float = Field(ge=0.0, le=1000.0)
    current_a: float = Field(ge=0.0, le=500.0)
    temperature_c: float = Field(ge=-40.0, le=150.0)
    power_kw: float = Field(ge=0.0, le=500.0)
    session_active: bool = False
    recorded_at: datetime
