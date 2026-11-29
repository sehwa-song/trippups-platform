from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from fastapi.middleware.cors import CORSMiddleware
from app.festival_service import FestivalAPIError, fetch_festivals
from app.destinations import router as destinations_router
from app.firebase_auth import router as firebase_auth_router
from app.trip_planner import router as trip_planner_router




app = FastAPI(title="TripPups API")
app.include_router(destinations_router)
app.include_router(firebase_auth_router)
app.include_router(trip_planner_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    status: Literal["ok"]


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")

@app.get("/api/festivals")
async def get_festivals():
    try:
        return await fetch_festivals()
    except FestivalAPIError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from None
