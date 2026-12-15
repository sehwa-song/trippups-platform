import unittest

import httpx
from fastapi import HTTPException

from app.destinations import tour_items


class TourAPIResponseTests(unittest.IsolatedAsyncioTestCase):
    async def call_provider(self, code):
        row = {"contentid": "123", "title": "문화시설"}
        transport = httpx.MockTransport(lambda request: httpx.Response(200, json={
            "response": {
                "header": {"resultCode": code, "resultMsg": "OK"},
                "body": {"totalCount": 1, "items": {"item": [row]}},
            },
        }))
        async with httpx.AsyncClient(transport=transport) as client:
            return await tour_items(client, "test-key", "areaBasedList2", numOfRows=1)

    async def test_current_four_digit_success_and_legacy_codes_read_items(self):
        for code in ("0000", "00", "0"):
            with self.subTest(code=code):
                rows, total = await self.call_provider(code)
                self.assertEqual(total, 1)
                self.assertEqual(rows, [{"contentid": "123", "title": "문화시설"}])

    async def test_error_codes_are_not_treated_as_success(self):
        for code, status in (("0001", 502), ("03", 502), ("30", 503)):
            with self.subTest(code=code):
                with self.assertRaises(HTTPException) as raised:
                    await self.call_provider(code)
                self.assertEqual(raised.exception.status_code, status)
