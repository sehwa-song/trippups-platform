import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.firebase_auth import AuthenticatedUser, require_user
from app.main import app
from app.trip_planner import PlanRequest, make_plan, recommended_place


def tour_row(content_id, longitude="127.000", area="1", **fields):
    return {
        "contentid": str(content_id), "title": f"테스트 장소 {content_id}", "areacode": area,
        "addr1": "서울", "mapx": longitude, "mapy": "37.50", **fields,
    }


async def tour_fixture(_client, _key, operation, **params):
    if operation == "searchFestival2":
        return [tour_row(8, eventstartdate="20261206", eventenddate="20261206"),
                tour_row(9, eventstartdate="20261201", eventenddate="20261202")], 2
    if operation == "detailCommon2":
        return [tour_row(params["contentId"], contenttypeid="14")], 1
    if operation == "areaBasedList2" and params["contentTypeId"] == "14":
        return [tour_row(1), tour_row(2, "127.001"), tour_row(3, "127.200"), tour_row(4, "NaN"),
                tour_row(5, area="32")], 5
    return [], 0


class TripPlannerTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.request = dict(
            region="서울", startDate="2026-12-05", endDate="2026-12-06",
            budget=100_000, style="active", travelInterests=["culture", "festival"], savedIds=["42"],
        )

    def tearDown(self):
        app.dependency_overrides.pop(require_user, None)
        self.client.close()

    def authorize(self):
        app.dependency_overrides[require_user] = lambda: AuthenticatedUser(uid="fixture-owner")

    def test_requires_authentication_and_preserves_health_endpoint(self):
        self.assertEqual(self.client.post("/api/trips/plan", json=self.request).status_code, 401)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertEqual(self.client.get("/health").json(), {"status": "ok"})

    def test_existing_discovery_routes_keep_their_response_contracts(self):
        with patch("app.destinations.service_key", return_value="fixture"), patch("app.destinations.tour_items", side_effect=tour_fixture):
            destinations = self.client.get("/api/destinations", params={"category": "culture"})
        self.assertEqual(destinations.status_code, 200)
        self.assertEqual(set(destinations.json()), {"items", "nextPage"})
        self.assertEqual(destinations.json()["items"][0]["id"], "1")
        with patch("app.main.fetch_festivals", return_value=[]):
            festivals = self.client.get("/api/festivals")
        self.assertEqual(festivals.status_code, 200)
        self.assertEqual(festivals.json(), [])

    def test_rejects_invalid_region_dates_and_ids_without_calling_provider(self):
        self.authorize()
        with patch("app.trip_planner.service_key") as key:
            for update in ({"region": "invalid"}, {"endDate": "2026-12-12"}, {"endDate": "2026-12-04"}, {"savedIds": ["not-an-id"]}):
                with self.subTest(update=update):
                    self.assertEqual(self.client.post("/api/trips/plan", json=self.request | update).status_code, 422)
            key.assert_not_called()

    def test_authenticated_plan_ranks_saved_ids_and_filters_coordinates_region_and_festival_dates(self):
        self.authorize()
        with patch("app.trip_planner.service_key", return_value="fixture"), patch("app.trip_planner.tour_items", side_effect=tour_fixture) as tour_api:
            result = self.client.post("/api/trips/plan", json=self.request)
        self.assertTrue(all(call.kwargs.get("lDongRegnCd") == "11" for call in tour_api.call_args_list if "detailCommon2" not in call.args))
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers["Cache-Control"], "no-store")
        plan = result.json()
        visits = [day["visits"] for day in plan["days"]]
        self.assertEqual([len(day) for day in visits], [2, 2])
        self.assertEqual(visits[0][0]["place"]["id"], "42")
        self.assertIn("관심 여행지", visits[0][0]["reason"])
        self.assertNotIn("8", {visit["place"]["id"] for visit in visits[0]})
        self.assertEqual({item["place"]["id"] for item in plan["recommendations"]}, {"1", "2", "3", "8", "42"})

    def test_nearest_visit_is_preferred_for_equal_scores_and_not_repeated(self):
        request = PlanRequest(**(self.request | {"savedIds": ["1"], "budget": 300_000}))
        rows = [tour_row(1), tour_row(2, "127.200"), tour_row(3, "127.001")]
        places = [place for row in rows if (place := recommended_place(row, "culture", request))]
        plan = make_plan(request, places)
        self.assertEqual([visit.place.id for visit in plan.days[0].visits], ["1", "3", "2"])
        self.assertEqual(plan.days[1].visits, [])

    def test_missing_tour_api_configuration_returns_service_error(self):
        self.authorize()
        with patch.dict("os.environ", {"TOUR_API_SERVICE_KEY": ""}):
            self.assertEqual(self.client.post("/api/trips/plan", json=self.request).status_code, 503)

    def test_style_strategies_change_priorities_and_visit_density(self):
        rows = [tour_row(index, "127.001") for index in range(1, 7)]
        for style, first_id, count, first_time in (
            ("relaxed", "2", 2, "10:30"), ("balanced", "1", 3, "09:30"), ("active", "1", 4, "09:00"),
        ):
            with self.subTest(style=style):
                request = PlanRequest(**(self.request | {
                    "style": style, "savedIds": [], "travelInterests": [], "budget": 300_000,
                }))
                places = [recommended_place(row, "activity" if index == 0 else "culture", request)
                          for index, row in enumerate(rows)]
                plan = make_plan(request, places)
                self.assertEqual(plan.days[0].visits[0].place.id, first_id)
                self.assertEqual(len(plan.days[0].visits), count)
                self.assertEqual(plan.days[0].visits[0].time, first_time)

    def test_budget_limit_and_saved_priority_are_shared_by_all_strategies(self):
        for style in ("relaxed", "balanced", "active"):
            with self.subTest(style=style):
                request = PlanRequest(**(self.request | {
                    "style": style, "savedIds": ["6"], "travelInterests": [], "budget": 1,
                }))
                places = [recommended_place(tour_row(index), "culture", request) for index in range(1, 7)]
                plan = make_plan(request, places)
                self.assertEqual(plan.days[0].visits[0].place.id, "6")
                self.assertTrue(all(len(day.visits) <= 2 for day in plan.days))
