export const settings = { region: '서울', startDate: '2026-12-13', endDate: '2026-12-14', budget: 200000, style: 'balanced' }
export function recommendation(id = '1', overrides = {}) {
  return { place: { id, name: `장소 ${id}`, region: '서울', category: 'culture', address: '서울 종로구',
    latitude: 37.58, longitude: 126.98, eventStart: null, eventEnd: null, ...overrides }, reason: '선호 문화 여행지' }
}
export function draft() {
  return { ...settings, title: '서울 여행', days: [
    { visits: [{ ...recommendation('1'), time: '09:30' }, { ...recommendation('2'), time: '12:30' }] },
    { visits: [] },
  ] }
}
