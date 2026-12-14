export const budgetLabels = { stay: '숙박', transport: '교통', food: '식사·카페', activity: '관광·체험', other: '기타·쇼핑' }
export type Budget = { people: number; days: number; limit: number; costs: Record<keyof typeof budgetLabels, number> }
export type PackingItem = { id: string; text: string; checked: boolean; group: string }
export type TravelTools = { version: 1; items: PackingItem[]; budget: Budget; note: string }
export function emptyTools(): TravelTools {
  return { version: 1, items: [
    ['id', '신분증·여권과 필요한 증명서', '출발 전'], ['booking', '숙소·교통 예약 내역 확인', '출발 전'], ['route', '방문 장소 운영일·시간 확인', '출발 전'], ['weather', '출발 전 날씨 확인', '출발 전'],
    ['charger', '충전기·보조 배터리', '가방 안'], ['clothes', '날씨에 맞는 옷과 편한 신발', '가방 안'], ['medicine', '상비약·개인 위생용품', '가방 안'], ['umbrella', '작은 우산·물병', '가방 안'],
  ].map(([id, text, group]) => ({ id, text, group, checked: false })), budget: { people: 1, days: 1, limit: 0, costs: { stay: 0, transport: 0, food: 0, activity: 0, other: 0 } }, note: '' }
}
export function budgetSummary(budget: Budget) {
  if (!Number.isInteger(budget.people) || budget.people < 1 || budget.people > 20 || !Number.isInteger(budget.days) || budget.days < 1 || budget.days > 30) throw new Error('인원은 1~20명, 기간은 1~30일로 입력해 주세요.')
  const amounts = [budget.limit, ...Object.keys(budgetLabels).map(key => budget.costs[key as keyof typeof budgetLabels])]
  if (amounts.some(value => !Number.isSafeInteger(value) || value < 0 || value > 100_000_000)) throw new Error('금액은 0~1억 원의 정수로 입력해 주세요.')
  const total = amounts.slice(1).reduce((sum, value) => sum + value, 0)
  return { total, perPerson: Math.ceil(total / budget.people), daily: Math.ceil(total / budget.people / budget.days), remaining: budget.limit ? budget.limit - total : null }
}
export function readTools(value: string | null): TravelTools {
  if (!value) return emptyTools()
  const data = JSON.parse(value) as TravelTools
  if (!data || data.version !== 1 || !Array.isArray(data.items) || data.items.length > 50 || typeof data.note !== 'string' || data.note.length > 1000
    || data.items.some(item => !item || typeof item.id !== 'string' || !/^[\w-]{1,80}$/.test(item.id) || typeof item.text !== 'string' || !item.text.trim() || item.text.length > 120 || typeof item.checked !== 'boolean' || !['출발 전', '가방 안', '나의 준비'].includes(item.group))
    || new Set(data.items.map(item => item.id)).size !== data.items.length) throw new Error('저장된 여행 준비 내용을 읽을 수 없습니다.')
  budgetSummary(data.budget)
  return data
}
