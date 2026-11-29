import asyncio
import logging
import os
from datetime import date, datetime
from time import monotonic

import httpx
from dotenv import load_dotenv

load_dotenv()

SERVICE_KEY = os.getenv("DATA_GO_KR_SERVICE_KEY")

FESTIVAL_API_URL = (
    "https://api.data.go.kr/openapi/"
    "tn_pubr_public_cltur_fstvl_api"
)
PAGE_SIZE = 1000
CACHE_TTL_SECONDS = 6 * 60 * 60
CACHE_RETRY_SECONDS = 60

logger = logging.getLogger(__name__)
_cache_lock = asyncio.Lock()
_cached_items: list[dict] | None = None
_refresh_at = 0.0


class FestivalAPIError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def parse_festival_page(data: object) -> tuple[list[dict], int]:
    if not isinstance(data, dict):
        raise FestivalAPIError("축제 API 응답 형식이 올바르지 않습니다.")

    envelope = data.get("response", data)
    header = envelope.get("header") if isinstance(envelope, dict) else None
    if not isinstance(header, dict) or header.get("resultCode") is None:
        raise FestivalAPIError("축제 API 응답에서 결과 코드를 찾을 수 없습니다.")

    code = str(header["resultCode"])
    if code not in {"00", "0"}:
        safe_code = f" (결과 코드 {code})" if len(code) <= 3 and code.isascii() and code.isdecimal() else ""
        raise FestivalAPIError(f"공공데이터포털이 축제 요청을 처리하지 못했습니다.{safe_code}")

    body = envelope.get("body")
    if not isinstance(body, dict):
        raise FestivalAPIError("축제 API 응답에서 본문을 찾을 수 없습니다.")

    total_count = body.get("totalCount")
    if isinstance(total_count, str) and total_count.isascii() and total_count.isdecimal():
        total_count = int(total_count)
    if type(total_count) is not int or total_count < 0:
        raise FestivalAPIError("축제 API 응답에서 전체 건수를 확인할 수 없습니다.")

    items = body.get("items")
    if isinstance(items, dict):
        items = items.get("item")
    if (items is None or items == "") and total_count == 0:
        return [], total_count
    if isinstance(items, dict):
        return [items], total_count
    if not isinstance(items, list) or not all(isinstance(item, dict) for item in items):
        raise FestivalAPIError("축제 API 응답에서 축제 목록을 읽을 수 없습니다.")
    return items, total_count


async def fetch_festival_page(client: httpx.AsyncClient, key: str, page: int) -> tuple[list[dict], int]:
    params = {
        "serviceKey": key,
        "pageNo": page,
        "numOfRows": PAGE_SIZE,
        "type": "json",
    }

    try:
        response = await client.get(FESTIVAL_API_URL, params=params, timeout=10.0)
    except httpx.TimeoutException:
        raise FestivalAPIError("축제 API 응답 시간이 초과되었습니다.", 504) from None
    except httpx.RequestError:
        raise FestivalAPIError("공공데이터포털 축제 API에 연결할 수 없습니다.") from None

    if not response.is_success:
        raise FestivalAPIError(f"축제 API가 HTTP {response.status_code} 오류를 반환했습니다.")
    try:
        data = response.json()
    except ValueError:
        raise FestivalAPIError("축제 API가 JSON 응답을 반환하지 않았습니다.") from None

    return parse_festival_page(data)


def normalized_text(value: object) -> str:
    return "".join(value.split()).casefold() if isinstance(value, str) else ""


def deduplicate_festivals(items: list[dict]) -> list[dict]:
    seen = set()
    unique = []
    for item in items:
        name = normalized_text(item.get("fstvlNm"))
        start = parse_date(item.get("fstvlStartDate"))
        end = parse_date(item.get("fstvlEndDate"))
        location = (
            normalized_text(item.get("rdnmadr"))
            or normalized_text(item.get("lnmadr"))
            or normalized_text(item.get("opar"))
        )
        if name and start and end and location:
            identity = (name, start, end, location)
            if identity in seen:
                continue
            seen.add(identity)
        unique.append(item)
    return unique


async def collect_festival_items() -> list[dict]:
    key = (SERVICE_KEY or "").strip()
    if not key:
        raise FestivalAPIError("백엔드에 DATA_GO_KR_SERVICE_KEY가 설정되어 있지 않습니다.", 503)

    async with httpx.AsyncClient() as client:
        items, total_count = await fetch_festival_page(client, key, 1)
        if len(items) != min(PAGE_SIZE, total_count):
            raise FestivalAPIError("축제 API의 첫 페이지 건수가 전체 건수와 일치하지 않습니다.")

        page_count = max(1, (total_count + PAGE_SIZE - 1) // PAGE_SIZE)
        for page in range(2, page_count + 1):
            page_items, page_total = await fetch_festival_page(client, key, page)
            if page_total != total_count or len(page_items) != min(PAGE_SIZE, total_count - len(items)):
                raise FestivalAPIError("축제 API의 페이지 건수가 전체 건수와 일치하지 않습니다.")
            items.extend(page_items)

    unique = deduplicate_festivals(items)
    logger.info("축제 API 수집 완료: %d페이지, 전체 %d건, 중복 제거 후 %d건", page_count, total_count, len(unique))
    return unique


async def get_cached_festival_items() -> list[dict]:
    global _cached_items, _refresh_at

    async with _cache_lock:
        if _cached_items is not None and monotonic() < _refresh_at:
            return _cached_items

        try:
            items = await collect_festival_items()
        except FestivalAPIError as error:
            if _cached_items is None:
                raise
            _refresh_at = monotonic() + CACHE_RETRY_SECONDS
            logger.warning("축제 API 갱신 실패로 기존 캐시를 사용합니다. %s", error)
            return _cached_items

        _cached_items = items
        _refresh_at = monotonic() + CACHE_TTL_SECONDS
        return _cached_items


async def fetch_festivals() -> list[dict]:
    items = await get_cached_festival_items()
    today = date.today()

    festivals = []

    for item in items:
        start_date = parse_date(item.get("fstvlStartDate", ""))
        end_date = parse_date(item.get("fstvlEndDate", ""))

        if not start_date or not end_date:
            continue

        status = get_festival_status(start_date, end_date, today)

        if status == "ended":
            continue

        festivals.append({
            "name": item.get("fstvlNm"),
            "place": item.get("opar"),
            "startDate": item.get("fstvlStartDate"),
            "endDate": item.get("fstvlEndDate"),
            "status": status,
            "address": item.get("rdnmadr") or item.get("lnmadr"),
            "homepage": item.get("homepageUrl"),
            "latitude": item.get("latitude"),
            "longitude": item.get("longitude"),
        })

    return festivals


def parse_date(value: object) -> date | None:
    if not isinstance(value, str) or not value:
        return None

    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        return None


def get_festival_status(
    start_date: date,
    end_date: date,
    today: date | None = None,
) -> str:
    if today is None:
        today = date.today()

    if start_date <= today <= end_date:
        return "ongoing"

    if today < start_date:
        return "upcoming"

    return "ended"
