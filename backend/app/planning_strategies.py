from typing import Protocol

from app.destinations import DestinationCategory


class TravelStrategy(Protocol):
    """Strategy: 스타일별 선호 점수와 방문 시각을 같은 계약으로 교체합니다."""

    def category_bonus(self, category: DestinationCategory) -> int: ...

    def visit_times(self) -> tuple[str, ...]: ...


class RelaxedStrategy:
    def category_bonus(self, category: DestinationCategory) -> int:
        return 2 if category in {"nature", "culture"} else 0

    def visit_times(self) -> tuple[str, ...]:
        return "10:30", "15:00"


class BalancedStrategy:
    def category_bonus(self, category: DestinationCategory) -> int:
        return 0

    def visit_times(self) -> tuple[str, ...]:
        return "09:30", "12:30", "15:30"


class ActiveStrategy:
    def category_bonus(self, category: DestinationCategory) -> int:
        return 2 if category in {"activity", "local"} else 0

    def visit_times(self) -> tuple[str, ...]:
        return "09:00", "11:30", "14:00", "16:30"


TRAVEL_STRATEGIES: dict[str, TravelStrategy] = {
    "relaxed": RelaxedStrategy(),
    "balanced": BalancedStrategy(),
    "active": ActiveStrategy(),
}
