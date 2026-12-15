import asyncio
import os
import re
from html import unescape
from itertools import zip_longest
from typing import Annotated, Literal
from urllib.parse import unquote, urlsplit, urlunsplit

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Path, Query
from pydantic import BaseModel

load_dotenv()

DestinationCategory = Literal["nature", "culture", "food", "festival", "activity", "local"]
TOUR_API = "https://apis.data.go.kr/B551011/KorService2"
ROWS_PER_CATEGORY = 5
CATEGORIES: dict[DestinationCategory, tuple[str, dict[str, str]]] = {
    "nature": ("자연·관광 명소", {"contentTypeId": "12", "lclsSystm1": "NA"}),
    "culture": ("역사·문화", {"contentTypeId": "14"}),
    "food": ("음식·맛집", {"contentTypeId": "39"}),
    "festival": ("축제·행사", {"contentTypeId": "15"}),
    "activity": ("액티비티·체험", {"contentTypeId": "28"}),
    "local": ("지역 명소", {"contentTypeId": "12", "lclsSystm1": "VE"}),
}
LEGACY_REGIONS = {
    "1": "서울", "2": "인천", "3": "대전", "4": "대구", "5": "광주", "6": "부산",
    "7": "울산", "8": "세종", "31": "경기", "32": "강원", "33": "충북", "34": "충남",
    "35": "경북", "36": "경남", "37": "전북", "38": "전남", "39": "제주",
}
REGIONS = {
    "11": "서울", "26": "부산", "27": "대구", "28": "인천", "29": "광주", "30": "대전",
    "31": "울산", "36": "세종", "41": "경기", "43": "충북", "44": "충남", "46": "전남",
    "47": "경북", "48": "경남", "50": "제주", "51": "강원", "52": "전북",
}

router = APIRouter(prefix="/api/destinations", tags=["여행지"])


class Destination(BaseModel):
    id: str
    name: str
    category: DestinationCategory
    region: str
    address: str
    imageUrl: str
    imageLicense: str
    latitude: float | None
    longitude: float | None
    tags: list[str]


class DestinationPage(BaseModel):
    items: list[Destination]
    nextPage: int | None


class DestinationDescription(BaseModel):
    description: str


def service_key() -> str:
    key = os.environ.get("TOUR_API_SERVICE_KEY", "").strip()
    if not key:
        raise HTTPException(503, "한국관광공사 관광정보 API의 활용 승인과 TOUR_API_SERVICE_KEY 설정이 필요합니다.")
    return unquote(key)


async def tour_items(client: httpx.AsyncClient, key: str, operation: str, **params) -> tuple[list[dict], int]:
    try:
        response = await client.get(f"{TOUR_API}/{operation}", params={
            "serviceKey": key, "MobileOS": "ETC", "MobileApp": "TripPups", "_type": "json", **params,
        })
    except httpx.TimeoutException:
        raise HTTPException(504, "관광정보 API 응답 시간이 초과됐습니다.") from None
    except httpx.RequestError:
        raise HTTPException(502, "관광정보 API에 연결할 수 없습니다.") from None

    if response.status_code in (401, 403):
        raise HTTPException(503, "한국관광공사 관광정보 API의 활용 승인과 서비스 키를 확인해 주세요.")
    if not response.is_success:
        raise HTTPException(502, "관광정보 API 요청에 실패했습니다.")

    try:
        envelope = response.json()["response"]
        code = str(envelope["header"]["resultCode"])
        if code in {"20", "30", "31"}:
            raise HTTPException(503, "한국관광공사 관광정보 API의 활용 승인과 서비스 키를 확인해 주세요.")
        if code not in {"0000", "00", "0"}:
            raise HTTPException(502, "관광정보 API가 요청을 처리하지 못했습니다.")
        body = envelope["body"]
        total = int(body["totalCount"])
        raw_items = body.get("items")
        items = raw_items.get("item") if isinstance(raw_items, dict) else raw_items
        if items in (None, "") and total == 0:
            items = []
        if isinstance(items, dict):
            items = [items]
        if total < 0 or not isinstance(items, list) or not all(isinstance(item, dict) for item in items):
            raise ValueError
        return items, total
    except (KeyError, ValueError, TypeError, AttributeError):
        raise HTTPException(502, "관광정보 API 응답 형식을 확인할 수 없습니다.") from None


def text(row: dict, key: str) -> str:
    return str(row.get(key) or "").strip()


def parse_coordinate(value: str, maximum: int) -> float | None:
    try:
        coordinate = float(value)
    except ValueError:
        return None
    return coordinate if abs(coordinate) <= maximum else None


def public_image_url(value: str) -> str:
    try:
        image = urlsplit(value)
        if image.scheme in {"http", "https"} and image.hostname and not image.username and not image.password:
            return urlunsplit(image._replace(scheme="https"))
    except ValueError:
        pass
    return ""


def normalize_destination(row: dict, category: DestinationCategory) -> Destination | None:
    content_id = text(row, "contentid")
    name = text(row, "title")
    if not content_id or not content_id.isascii() or not content_id.isdecimal() or len(content_id) > 24 or not name:
        return None

    address = " ".join(filter(None, (text(row, "addr1"), text(row, "addr2"))))
    region_code = text(row, "lDongRegnCd") or text(row, "ldongregncd")
    region = REGIONS.get(region_code) or LEGACY_REGIONS.get(text(row, "areacode")) or next(iter(address.split()), "지역 미등록")
    latitude, longitude = parse_coordinate(text(row, "mapy"), 90), parse_coordinate(text(row, "mapx"), 180)
    if latitude is None or longitude is None or (latitude == 0 and longitude == 0):
        latitude = longitude = None
    # TourAPI의 자체 촬영 이미지 중 출처표시만 필요한 사진을 사용합니다.
    license_code = text(row, "cpyrhtDivCd")
    image_url = public_image_url(text(row, "firstimage")) if license_code == "Type1" else ""
    return Destination(
        id=content_id, name=name, category=category, region=region, address=address,
        imageUrl=image_url, imageLicense="공공누리 제1유형" if image_url else "",
        latitude=latitude, longitude=longitude, tags=[region, CATEGORIES[category][0]],
    )


@router.get("", response_model=DestinationPage)
async def destinations(
    page: Annotated[int, Query(ge=1)] = 1,
    category: Annotated[list[DestinationCategory] | None, Query(max_length=6)] = None,
) -> DestinationPage:
    key = service_key()
    categories = list(dict.fromkeys(category or CATEGORIES))
    async with httpx.AsyncClient(timeout=10) as client:
        groups = await asyncio.gather(*(
            tour_items(client, key, "areaBasedList2", pageNo=page, numOfRows=ROWS_PER_CATEGORY, arrange="Q", **CATEGORIES[group][1])
            for group in categories
        ), return_exceptions=True)

    normalized_groups = []
    has_more = False
    for group, result in zip(categories, groups):
        if isinstance(result, BaseException):
            raise result
        rows, total = result
        normalized_groups.append([item for row in rows if (item := normalize_destination(row, group))])
        has_more = has_more or total > page * ROWS_PER_CATEGORY

    # 카테고리별 순서를 유지하며 한 장씩 번갈아 보여줍니다.
    unique: dict[str, Destination] = {}
    for batch in zip_longest(*normalized_groups):
        for item in batch:
            if item is not None:
                unique.setdefault(item.id, item)
    return DestinationPage(items=list(unique.values()), nextPage=page + 1 if has_more else None)


@router.get("/{destination_id}", response_model=DestinationDescription)
async def destination_description(destination_id: Annotated[str, Path(pattern=r"^[0-9]{1,24}$")]) -> DestinationDescription:
    key = service_key()
    async with httpx.AsyncClient(timeout=10) as client:
        rows, _ = await tour_items(client, key, "detailCommon2", contentId=destination_id)
    if not rows:
        raise HTTPException(404, "여행지 상세 정보를 찾을 수 없습니다.")
    overview = unescape(re.sub(r"<[^>]+>", " ", text(rows[0], "overview")))
    return DestinationDescription(description=" ".join(overview.split())[:16000])
