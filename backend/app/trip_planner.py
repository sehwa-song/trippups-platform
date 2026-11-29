import asyncio
from datetime import date, timedelta
from math import asin, cos, radians, sin, sqrt
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator

from app.destinations import CATEGORIES, REGIONS, DestinationCategory, normalize_destination, service_key, text, tour_items
from app.firebase_auth import AuthenticatedUser, require_user

router = APIRouter(prefix="/api/trips", tags=["내 여행"])

TravelStyle = Literal["relaxed", "balanced", "active"]
ContentId = Annotated[str, StringConstraints(pattern=r"^[0-9]{1,24}$")]
REGION_CODES = {name: code for code, name in REGIONS.items()}
STYLE_CATEGORIES = {
    "relaxed": {"nature", "culture"},
    "balanced": set(),
    "active": {"activity", "local"},
}
VISIT_TIMES = {
    "relaxed": ("10:30", "15:00"),
    "balanced": ("09:30", "12:30", "15:30"),
    "active": ("09:00", "11:30", "14:00", "16:30"),
}
DETAIL_CATEGORIES = {
    "12": "local", "14": "culture", "25": "local", "28": "activity", "39": "food",
}
ROWS_PER_SOURCE = 24
MAX_RECOMMENDATIONS = 36


class PlanRequest(BaseModel):
    region: str
    startDate: date
    endDate: date
    budget: int = Field(ge=0, le=100_000_000)
    style: TravelStyle
    travelInterests: list[DestinationCategory] = Field(default_factory=list, max_length=6)
    savedIds: list[ContentId] = Field(default_factory=list, max_length=12)

    @field_validator("region")
    @classmethod
    def known_region(cls, value: str) -> str:
        if value not in REGION_CODES:
            raise ValueError("지원하는 여행 지역을 선택해 주세요.")
        return value

    @model_validator(mode="after")
    def travel_dates(self):
        if not (date(2000, 1, 1) <= self.startDate <= self.endDate <= date(2100, 12, 31)):
            raise ValueError("여행 시작일과 종료일을 확인해 주세요.")
        if (self.endDate - self.startDate).days >= 7:
            raise ValueError("한 번에 최대 7일 일정을 만들 수 있습니다.")
        return self


class TripPlace(BaseModel):
    id: str
    name: str
    region: str
    category: DestinationCategory
    address: str
    latitude: float
    longitude: float
    eventStart: date | None = None
    eventEnd: date | None = None


class Recommendation(BaseModel):
    place: TripPlace
    reason: str


class Visit(Recommendation):
    time: str


class TripDay(BaseModel):
    visits: list[Visit]


class PlanResponse(BaseModel):
    days: list[TripDay]
    recommendations: list[Recommendation]


def recommended_place(row: dict, category: DestinationCategory, request: PlanRequest) -> TripPlace | None:
    destination = normalize_destination(row, category)
    if (destination is None or destination.region != request.region
            or destination.latitude is None or destination.longitude is None):
        return None

    event_start = event_end = None
    if category == "festival":
        try:
            event_start = date.fromisoformat(text(row, "eventstartdate"))
            event_end = date.fromisoformat(text(row, "eventenddate"))
        except ValueError:
            return None
        if not (event_start <= event_end and event_start <= request.endDate and request.startDate <= event_end):
            return None

    return TripPlace(
        id=destination.id, name=destination.name[:500], region=destination.region, category=destination.category,
        address=destination.address[:1000], latitude=destination.latitude, longitude=destination.longitude,
        eventStart=event_start, eventEnd=event_end,
    )


def distance_km(first: TripPlace, second: TripPlace) -> float:
    start_lat, end_lat = radians(first.latitude), radians(second.latitude)
    lat_delta = end_lat - start_lat
    lon_delta = radians(second.longitude - first.longitude)
    haversine = sin(lat_delta / 2) ** 2 + cos(start_lat) * cos(end_lat) * sin(lon_delta / 2) ** 2
    return 6371 * 2 * asin(sqrt(min(1, max(0, haversine))))


def make_plan(request: PlanRequest, places: list[TripPlace]) -> PlanResponse:
    interests, saved = set(request.travelInterests), set(request.savedIds)
    style_categories = STYLE_CATEGORIES[request.style]
    count = (request.endDate - request.startDate).days + 1
    # 예산은 가격 추정 대신 일정 밀도와 거리 우선순위에만 반영합니다.
    compact = 0 < request.budget < 60_000 * count
    times = VISIT_TIMES[request.style][:2] if compact else VISIT_TIMES[request.style]

    def priority(place: TripPlace) -> int:
        return 8 * (place.id in saved) + 4 * (place.category in interests) + 2 * (place.category in style_categories)

    def reason(place: TripPlace) -> str:
        if place.id in saved:
            return "관심 여행지로 저장한 장소입니다."
        if place.category in interests:
            return f"선호 카테고리인 {CATEGORIES[place.category][0]}에 해당합니다."
        if place.category in style_categories:
            return "선택한 여행 스타일과 어울리는 카테고리입니다."
        if place.category == "festival":
            return "여행 기간과 공식 개최 일정이 겹치는 축제입니다."
        return "선택한 지역의 관광공사 등록 여행지입니다."

    ranked = sorted(places, key=lambda place: (-priority(place), place.id))
    selected: dict[str, Recommendation] = {}
    days = []
    for offset in range(count):
        day = request.startDate + timedelta(days=offset)
        pool = [place for place in ranked if place.id not in selected and (
            place.eventStart is None or (place.eventEnd is not None and place.eventStart <= day <= place.eventEnd)
        )]
        visits: list[Visit] = []
        for time in times:
            if not pool:
                break
            if visits:
                last_place = visits[-1].place
                place = min(pool, key=lambda candidate: (
                    distance_km(last_place, candidate) - priority(candidate) * (0.4 if compact else 1.2),
                    candidate.id,
                ))
            else:
                place = pool[0]
            pool.remove(place)
            recommendation = Recommendation(place=place, reason=reason(place))
            selected[place.id] = recommendation
            visits.append(Visit(**recommendation.model_dump(), time=time))
        days.append(TripDay(visits=visits))

    for place in ranked[:MAX_RECOMMENDATIONS]:
        selected.setdefault(place.id, Recommendation(place=place, reason=reason(place)))
    return PlanResponse(days=days, recommendations=list(selected.values()))


async def regional_places(request: PlanRequest) -> list[TripPlace]:
    key = service_key()
    region = {"lDongRegnCd": REGION_CODES[request.region], "pageNo": 1, "numOfRows": ROWS_PER_SOURCE}
    categories = [category for category in CATEGORIES if category != "festival"]
    async with httpx.AsyncClient(timeout=10) as client:
        groups = await asyncio.gather(*(
            tour_items(client, key, "areaBasedList2", **region, arrange="C", **CATEGORIES[category][1])
            for category in categories
        ), tour_items(
            client, key, "searchFestival2", **region, arrange="A",
            eventStartDate=(request.startDate - timedelta(days=30)).strftime("%Y%m%d"),
            eventEndDate=request.endDate.strftime("%Y%m%d"),
        ))
        places: dict[str, TripPlace] = {}
        for category, (rows, _) in zip([*categories, "festival"], groups):
            for row in rows:
                if place := recommended_place(row, category, request):
                    places.setdefault(place.id, place)

        missing_ids = [content_id for content_id in dict.fromkeys(request.savedIds) if content_id not in places]
        saved_groups = await asyncio.gather(*(
            tour_items(client, key, "detailCommon2", contentId=content_id) for content_id in missing_ids
        ))
        for content_id, (rows, _) in zip(missing_ids, saved_groups):
            for row in rows:
                category = DETAIL_CATEGORIES.get(text(row, "contenttypeid"))
                if category and text(row, "contentid") == content_id:
                    if category == "local" and (text(row, "lclsSystm1") or text(row, "lclssystm1")) == "NA":
                        category = "nature"
                    if place := recommended_place(row, category, request):
                        places.setdefault(place.id, place)
    return list(places.values())


@router.post("/plan", response_model=PlanResponse)
async def plan_trip(
    request: PlanRequest, response: Response, _user: Annotated[AuthenticatedUser, Depends(require_user)],
) -> PlanResponse:
    response.headers["Cache-Control"] = "no-store"
    return make_plan(request, await regional_places(request))
