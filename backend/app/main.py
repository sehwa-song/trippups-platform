from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from fastapi.middleware.cors import CORSMiddleware
from app.festival_service import FestivalAPIError, fetch_festivals




app = FastAPI(title="TripPups API")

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
