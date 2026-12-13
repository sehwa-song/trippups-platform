"""화면 검증 전용: 실제 Auth Emulator 인증 + 고정 여행지. 운영 앱은 이 모듈을 import하지 않습니다."""
import os

os.environ["FIREBASE_PROJECT_ID"] = "demo-trippups"
os.environ["FIREBASE_AUTH_EMULATOR_HOST"] = "127.0.0.1:9099"

from app.main import app
from app import destinations, trip_planner


async def demo_places(request):
    names = ["경복궁", "국립민속박물관", "북촌한옥마을", "창덕궁"]
    return [trip_planner.TripPlace(
        id=str(100 + index), name=name, region=request.region, category="culture", address=f"{request.region} 검증용 주소",
        latitude=37.58 + index * 0.001, longitude=126.98 + index * 0.001,
    ) for index, name in enumerate(names)]


async def demo_items(_client, _key, operation, **params):
    if operation == "detailCommon2":
        return [{"contentid": params["contentId"], "overview": "로컬 검증용 여행지 설명"}], 1
    if params.get("contentTypeId") != "14" or params.get("pageNo", 1) != 1:
        return [], 0
    return [{"contentid": str(100 + i), "title": name, "areacode": "1", "addr1": "서울 종로구",
             "mapx": "126.98", "mapy": "37.58"} for i, name in enumerate(["경복궁", "국립민속박물관"])], 2


trip_planner.regional_places = demo_places
destinations.service_key = lambda: "local-demo"
destinations.tour_items = demo_items

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001)
