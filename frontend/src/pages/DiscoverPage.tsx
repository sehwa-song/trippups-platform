import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import FestivalGoogleMap, { type FestivalSelection } from '../features/discover/FestivalGoogleMap'
import KoreaMap from '../features/discover/KoreaMap'
import {
  defaultFestivalFilters, festivalMapsUrl, festivalPosition, filterFestivals, formatFestivalDate, readFestivals,
  type Festival, type FestivalFilters, type FestivalRegion,
} from '../features/discover/festivals'
import { googleMapsConfigured } from '../features/discover/googleMaps'
import { findRegions, keywords, regions, type RegionId } from '../features/discover/regions'
import './DiscoverPage.css'
import TravelSelect from '../components/ui/TravelSelect'

const iconPaths = {
  search: 'm21 21-4.4-4.4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  calendar: 'M8 3v4m8-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  landmark: 'm3 9 9-5 9 5M4 10h16M6 10v7m6-7v7m6-7v7M4 18h16m-17 3h18',
  close: 'm6 6 12 12M18 6 6 18',
}

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  )
}

type Filter = { value: string; source: 'search' | 'keyword' }
const festivalMonths = Array.from({ length: 12 }, (_, index) => index + 1)

function FestivalPeriod({ startDate, endDate }: Pick<Festival, 'startDate' | 'endDate'>) {
  return (
    <>
      <time dateTime={startDate}>{formatFestivalDate(startDate)}</time>
      {startDate !== endDate && <> ~ <time dateTime={endDate}>{formatFestivalDate(endDate)}</time></>}
    </>
  )
}

export default function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = regions.find(region => region.id === searchParams.get('region'))?.id ?? 'seoul'
  const [searchText, setSearchText] = useState(() => searchParams.get('q') ?? '')
  const [filter, setFilter] = useState<Filter | null>(() => searchParams.get('q') ? { value: searchParams.get('q')!, source: 'search' } : null)
  const [festivals, setFestivals] = useState<Festival[]>([])
  const [festivalsLoading, setFestivalsLoading] = useState(true)
  const [festivalError, setFestivalError] = useState<string | null>(null)
  const [mapView, setMapView] = useState<'regions' | 'festivals' | null>(null)
  const [festivalSelection, setFestivalSelection] = useState<FestivalSelection | null>(null)
  const [festivalFilters, setFestivalFilters] = useState<FestivalFilters>(defaultFestivalFilters)
  const [allFestivalRegions, setAllFestivalRegions] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setFestivalsLoading(true)
    setFestivalError(null)

    async function loadFestivals() {
      try {
        const response = await fetch('/api/festivals', { signal: controller.signal })
        if (!response.ok) throw new Error('Festival request failed')
        const payload: unknown = await response.json()
        if (!controller.signal.aborted) setFestivals(readFestivals(payload))
      } catch {
        if (!controller.signal.aborted) setFestivalError('축제 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
      } finally {
        if (!controller.signal.aborted) setFestivalsLoading(false)
      }
    }

    void loadFestivals()
    return () => controller.abort()
  }, [loadAttempt])

  const selected = regions.find(({ id }) => id === selectedId) ?? regions[0]
  const festivalRegion = allFestivalRegions ? 'all' : selectedId
  const filteredFestivals = useMemo(() => filterFestivals(festivals, festivalRegion, festivalFilters), [festivals, festivalRegion, festivalFilters])
  const selection = festivalSelection && filteredFestivals.includes(festivalSelection.festival) ? festivalSelection : null

  useEffect(() => {
    if (festivalSelection && !selection) setFestivalSelection(null)
  }, [festivalSelection, selection])

  const matches = findRegions(filter?.value ?? '')
  const matchingIds = new Set(matches.map(({ id }) => id))
  const festivalMapActive = mapView === 'festivals'
  const selectedFestival = selection?.festival
  const externalMapUrl = selectedFestival ? festivalMapsUrl(selectedFestival) : null
  const hasFestivalFilters = Boolean(festivalFilters.query.trim() || festivalFilters.status !== 'all' || festivalFilters.month)

  const selectFestivalFromMap = useCallback((festival: Festival) => {
    setFestivalSelection({ festival, focusMap: false })
  }, [])

  function selectFestivalFromList(festival: Festival) {
    const focusMap = Boolean(googleMapsConfigured && festivalPosition(festival))
    setFestivalSelection({ festival, focusMap })
    if (focusMap) setMapView('festivals')
  }

  function updateRegion(id: RegionId) {
    setSearchParams(previous => { const next = new URLSearchParams(previous); next.set('region', id); return next }, { replace: true })
    setAllFestivalRegions(false)
  }

  function clearFilter() {
    setFilter(null)
    setSearchText('')
  }

  function applyFilter(next: Filter) {
    setFilter(next)
    const [firstMatch] = findRegions(next.value)
    if (firstMatch) updateRegion(firstMatch.id)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = searchText.trim()
    if (value) applyFilter({ value, source: 'search' })
    else clearFilter()
  }

  function selectKeyword(value: string) {
    if (filter?.source === 'keyword' && filter.value === value) {
      clearFilter()
      return
    }

    setSearchText('')
    applyFilter({ value, source: 'keyword' })
  }

  function selectRegion(id: RegionId) {
    updateRegion(id)
    if (!matchingIds.has(id)) clearFilter()
  }

  function selectFestivalRegion(id: FestivalRegion) {
    if (id === 'all') setAllFestivalRegions(true)
    else selectRegion(id)
  }

  function resetFestivalFilters() {
    setFestivalFilters(defaultFestivalFilters)
    setAllFestivalRegions(true)
  }

  return (
    <section className="discover-page" aria-labelledby="discover-title">
      <div className="discover-shell">
        <header className="discover-heading">
          <div>
            <span className="page-eyebrow">EXPLORE KOREA</span><h1 id="discover-title">여행지 탐색</h1>
            <p>서울에서 제주까지, 지도에서 다음 여행지를 찾아보세요.</p>
          </div>

          <div className="discover-controls">
            <form className="discover-search" role="search" aria-label="여행지 검색" onSubmit={submitSearch}>
              <input
                type="search"
                aria-label="지역, 명소 또는 축제"
                placeholder="어디로 떠나고 싶으신가요? (예: 경주, 한옥)"
                value={searchText}
                onChange={(event) => {
                  const value = event.target.value
                  setSearchText(value)
                  if (!value && filter?.source === 'search') setFilter(null)
                }}
              />
              <button type="submit" aria-label="검색"><Icon name="search" /></button>
            </form>

            <div className="discover-keywords" role="group" aria-label="여행 키워드">
              {keywords.map((keyword) => (
                <button
                  type="button"
                  key={keyword}
                  aria-pressed={filter?.source === 'keyword' && filter.value === keyword}
                  onClick={() => selectKeyword(keyword)}
                >
                  #{keyword}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="discover-filter-feedback">
          <p role="status">
            {filter && (matches.length
              ? `“${filter.value}”에 해당하는 지역 ${matches.length}곳`
              : `“${filter.value}”에 해당하는 지역이 없습니다. 다른 검색어를 사용해 보세요.`)}
          </p>
          {filter && <button type="button" onClick={clearFilter}><Icon name="close" /> 검색 초기화</button>}
        </div>

        <div className="discover-workspace">
          <div className="discover-map-column">
            <div className="festival-map-switch" role="group" aria-label="지도 보기 방식">
              <button type="button" aria-pressed={!festivalMapActive} onClick={() => { if (festivalMapActive) setMapView('regions') }}>지역 지도</button>
              <button type="button" aria-pressed={festivalMapActive} onClick={() => setMapView('festivals')}>축제 지도</button>
            </div>
            {!festivalMapActive && <KoreaMap selectedId={selectedId} matchingIds={matchingIds} onSelect={selectRegion} />}
            {mapView && (
              <div hidden={!festivalMapActive}>
                <FestivalGoogleMap
                  active={festivalMapActive}
                  festivals={filteredFestivals}
                  regionId={festivalRegion}
                  selection={selection}
                  onSelect={selectFestivalFromMap}
                  onSelectRegion={selectFestivalRegion}
                />
              </div>
            )}
          </div>

          <aside id="discover-region-panel" className="discover-panel" aria-labelledby="discover-region-name">
            <div className="discover-region-cover" data-region={selected.id}>
              <img src={selected.photo} alt="" style={{ objectPosition: selected.photoPosition }} />
              <div className="discover-region-title">
                <span lang="en">{selected.english}</span>
                <h2 id="discover-region-name" aria-live="polite">{selected.name}</h2>
              </div>
            </div>
            {selected.credit && (
              <p className="discover-photo-credit">
                사진 <a href={selected.credit.source} rel="noreferrer" target="_blank">{selected.credit.author}</a>
                {' · '}
                <a href={selected.credit.license} rel="noreferrer" target="_blank">{selected.credit.licenseName}</a>
                {' · 크기 조정'}
              </p>
            )}
            <p className="discover-region-description">{selected.description}</p>

            <section className="discover-panel-section" aria-labelledby="discover-festivals-title">
              <div className="discover-panel-heading">
                <h3 id="discover-festivals-title"><Icon name="calendar" /> {festivalRegion === 'all' ? '전국 축제' : '지역 축제'}</h3>
              </div>
              <div className="festival-filters" role="group" aria-label="축제 검색 및 필터">
                <label className="festival-search-field">
                  <span>축제 검색</span>
                  <input
                    type="search"
                    placeholder="축제명, 개최 장소, 주소"
                    value={festivalFilters.query}
                    onChange={(event) => setFestivalFilters({ ...festivalFilters, query: event.target.value })}
                  />
                </label>
                <div className="festival-filter-options">
                  <label>
                    <span>지역</span>
                    <TravelSelect label="축제 지역" value={festivalRegion} onChange={value => selectFestivalRegion(value as FestivalRegion)} options={[{value:'all',label:'전체 지역'},...regions.map(({id,name})=>({value:id,label:name}))]} />
                  </label>
                  <label>
                    <span>진행 상태</span>
                    <TravelSelect label="축제 진행 상태" value={festivalFilters.status} onChange={value => setFestivalFilters({ ...festivalFilters, status: value as FestivalFilters['status'] })} options={[{value:'all',label:'전체'},{value:'ongoing',label:'진행 중'},{value:'upcoming',label:'예정'}]} />
                  </label>
                  <label>
                    <span>개최 월</span>
                    <TravelSelect label="축제 개최 월" value={String(festivalFilters.month)} onChange={value => setFestivalFilters({ ...festivalFilters, month: Number(value) })} options={[{value:'0',label:'전체 월'},...festivalMonths.map(month=>({value:String(month),label:`${month}월`}))]} />
                  </label>
                </div>
                <div className="festival-filter-summary">
                  <p role="status">{!festivalsLoading && !festivalError && <>검색 결과 <strong>{filteredFestivals.length}건</strong></>}</p>
                  <button type="button" onClick={resetFestivalFilters} disabled={!hasFestivalFilters && festivalRegion === 'all'}>필터 초기화</button>
                </div>
              </div>
              {selectedFestival && (
                <section className="discover-festival-detail" aria-label="선택 축제 상세 정보">
                  <div className="festival-detail-heading">
                    <h4>{selectedFestival.name?.trim() || '이름 미등록 축제'}</h4>
                    <button type="button" aria-label="축제 상세 닫기" onClick={() => setFestivalSelection(null)}><Icon name="close" /></button>
                  </div>
                  <p><FestivalPeriod {...selectedFestival} /> · {selectedFestival.status === 'ongoing' ? '진행 중' : '예정'}</p>
                  {selectedFestival.place && <p>{selectedFestival.place}</p>}
                  {selectedFestival.address && selectedFestival.address !== selectedFestival.place && <p>{selectedFestival.address}</p>}
                  {!festivalPosition(selectedFestival) && <p>지도에 표시할 좌표가 없습니다.</p>}
                  {externalMapUrl && <a href={externalMapUrl} target="_blank" rel="noopener noreferrer">Google Maps에서 열기</a>}
                </section>
              )}
              {festivalsLoading && <p className="discover-festival-message" role="status">축제 정보를 불러오는 중입니다.</p>}
              {festivalError && <div className="discover-festival-message"><p role="alert">{festivalError}</p><button className="travel-button" type="button" onClick={() => setLoadAttempt(previous => previous + 1)}>다시 불러오기</button></div>}
              {!festivalsLoading && !festivalError && (
                filteredFestivals.length ? (
                  <ul className="discover-festivals">
                    {filteredFestivals.map((festival, index) => {
                      const { name, place, address, startDate, status } = festival
                      const venue = place?.trim() || address?.trim()
                      return (
                        <li key={`${name}-${startDate}-${place}-${index}`}>
                          <button type="button" aria-pressed={selectedFestival === festival} onClick={() => selectFestivalFromList(festival)}>
                            <span className="festival-row-text">
                              <span className="festival-row-title">{name?.trim() || '이름 미등록 축제'}</span>
                              {venue && <span className="festival-row-meta">{venue}</span>}
                              <span className="festival-row-meta"><FestivalPeriod {...festival} /></span>
                            </span>
                            <span className="festival-row-badge">{status === 'ongoing' ? '진행 중' : '예정'}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="discover-festival-message" role="status">
                    {hasFestivalFilters ? '조건에 맞는 축제가 없습니다.' : '현재 예정된 축제가 없습니다.'}
                  </p>
                )
              )}
            </section>

            <section className="discover-panel-section" aria-labelledby="discover-attractions-title">
              <div className="discover-panel-heading">
                <h3 id="discover-attractions-title"><Icon name="pin" /> 추천 명소</h3>
              </div>
              <ul className="discover-attractions">
                {selected.attractions.map(({ name, location, description }) => (
                  <li key={name}>
                    <span className="discover-place-icon"><Icon name="landmark" /></span>
                    <div>
                      <h4>{name} <span>{location}</span></h4>
                      <p>{description}</p>
                      <a className="travel-text-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location} ${name}`)}`} target="_blank" rel="noreferrer">위치 보기 ↗</a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </section>
  )
}
