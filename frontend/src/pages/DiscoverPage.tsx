import { useEffect, useState, type FormEvent } from 'react'
import KoreaMap from '../features/discover/KoreaMap'
import { festivalsForRegion, formatFestivalDate, readFestivals, type Festival } from '../features/discover/festivals'
import { findRegions, keywords, regions, type RegionId } from '../features/discover/regions'
import './DiscoverPage.css'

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

export default function DiscoverPage() {
  const [selectedId, setSelectedId] = useState<RegionId>('seoul')
  const [searchText, setSearchText] = useState('')
  const [filter, setFilter] = useState<Filter | null>(null)
  const [festivals, setFestivals] = useState<Festival[]>([])
  const [festivalsLoading, setFestivalsLoading] = useState(true)
  const [festivalError, setFestivalError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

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
  }, [])

  const selected = regions.find(({ id }) => id === selectedId) ?? regions[0]
  const regionalFestivals = festivalsForRegion(festivals, selected.id)
  const matches = findRegions(filter?.value ?? '')
  const matchingIds = new Set(matches.map(({ id }) => id))

  function clearFilter() {
    setFilter(null)
    setSearchText('')
  }

  function applyFilter(next: Filter) {
    setFilter(next)
    const [firstMatch] = findRegions(next.value)
    if (firstMatch) setSelectedId(firstMatch.id)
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
    setSelectedId(id)
    if (!matchingIds.has(id)) clearFilter()
  }

  return (
    <section className="discover-page" aria-labelledby="discover-title">
      <div className="discover-shell">
        <header className="discover-heading">
          <div>
            <h1 id="discover-title">여행지 탐색</h1>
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
          <KoreaMap selectedId={selectedId} matchingIds={matchingIds} onSelect={selectRegion} />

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
                <h3 id="discover-festivals-title"><Icon name="calendar" /> 지역 축제</h3>
              </div>
              {festivalsLoading && <p className="discover-festival-message" role="status">축제 정보를 불러오는 중입니다.</p>}
              {festivalError && <p className="discover-festival-message" role="alert">{festivalError}</p>}
              {!festivalsLoading && !festivalError && (
                regionalFestivals.length ? (
                  <ul className="discover-festivals">
                    {regionalFestivals.map(({ name, place, address, startDate, endDate, status }, index) => (
                      <li key={`${name}-${startDate}-${place}-${index}`}>
                        <div>
                          <h4>{name?.trim() || '이름 미등록 축제'}</h4>
                          {(place?.trim() || address?.trim()) && <p>{place?.trim() || address?.trim()}</p>}
                          <p>
                            <time dateTime={startDate}>{formatFestivalDate(startDate)}</time>
                            {startDate !== endDate && <> ~ <time dateTime={endDate}>{formatFestivalDate(endDate)}</time></>}
                          </p>
                        </div>
                        <span>{status === 'ongoing' ? '진행 중' : '예정'}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="discover-festival-message" role="status">현재 예정된 축제가 없습니다.</p>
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
