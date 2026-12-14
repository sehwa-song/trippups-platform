import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import TravelSelect from '../components/ui/TravelSelect'
import TravelCheckbox from '../components/ui/TravelCheckbox'
import { courseMapUrl, filterGuide, guideAreas, guideCourses, guideMapLinks, guidePlaces, readGuideSaved, type GuidePlace } from '../features/guide/guide'
import './TravelPages.css'
import './GuidePage.css'

const savedKey = 'trippups:guide-saved:v1'
const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`
function GuideImage({ place }: { place: GuidePlace }) {
  const [failed, setFailed] = useState(false)
  return place.image && !failed ? <img src={place.image.src} alt={place.name} loading="lazy" onError={() => setFailed(true)} /> : <div className={`guide-art guide-art-${place.kind}`} aria-hidden="true"><svg viewBox="0 0 200 120" fill="none" stroke="currentColor" strokeWidth="1.2">{place.kind === 'food' ? <><ellipse cx="100" cy="80" rx="48" ry="12" /><path d="M55 78c0-43 90-43 90 0M45 95h110M87 32c-8-10 10-13 2-23m19 23c-8-10 10-13 2-23" /></> : <><circle cx="135" cy="35" r="17" /><path d="m18 94 52-53 43 53m-22 0 34-35 50 35M14 102h172M70 41l-8 28 11-7 12 9" /></>}</svg><span>{guideAreas[place.area]} · {place.kind === 'food' ? 'A TASTE OF LOCAL' : 'A LITTLE DISCOVERY'}</span></div>
}
function GuideDetail({ place, close, saved, toggle }: { place: GuidePlace; close: () => void; saved: boolean; toggle: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement
    dialog.current?.showModal()
    return () => { dialog.current?.close(); previous?.focus({ preventScroll: true }) }
  }, [])
  const maps = guideMapLinks(place)
  return <dialog ref={dialog} className="guide-dialog" onCancel={close} onClick={event => { if (event.target === event.currentTarget) { const b = event.currentTarget.getBoundingClientRect(); if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) close() } }} aria-labelledby="guide-detail-title">
    <div className="guide-dialog-photo"><GuideImage place={place} /><button className="guide-close" type="button" onClick={close} aria-label="장소 상세 닫기">×</button></div>
    <div className="guide-dialog-body"><span className="page-eyebrow">{guideAreas[place.area]} · LOCAL NOTES</span><h2 id="guide-detail-title">{place.name}</h2><p>{place.englishName}</p><p className="guide-address">{place.address}</p>
      <dl className="guide-facts"><div><dt>예산 참고</dt><dd>{place.price ? `${won(place.price.min)}${place.price.min !== place.price.max ? ` ~ ${won(place.price.max)}` : ''} / 1인` : '확인된 가격 없음'}</dd></div><div><dt>실내 여부</dt><dd>{place.indoor === null ? '미확인' : place.indoor ? '실내 중심 · 장소 유형 기준' : '야외 중심'}</dd></div><div><dt>혼자 방문</dt><dd>{place.solo === true ? '가능 안내 있음' : '확인 필요'}</dd></div></dl>
      <div className="guide-map-actions"><a className="travel-button" href={maps.naver} target="_blank" rel="noreferrer">네이버 지도 ↗</a><a className="travel-button" href={maps.google} target="_blank" rel="noreferrer">Google Maps ↗</a><button className="travel-button travel-button-primary" type="button" aria-pressed={saved} onClick={toggle}>{saved ? '관심 장소 해제' : '관심 장소에 담기'}</button></div>
      <div className="guide-source"><strong>방문 전, 한 번 더 확인해 주세요.</strong><p>기존 사이트가 {place.checkedOn}에 정리한 자료입니다. 현재 영업·가격·이용 조건은 지도와 공식 안내에서 확인해 주세요.</p>{place.sources.slice(0, 3).map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer">자료 출처 {index + 1} ↗</a>)}{place.image && <p>사진: {place.image.author} · <a href={place.image.file_page_url} target="_blank" rel="noreferrer">원본</a> · <a href={place.image.license_url} target="_blank" rel="noreferrer">{place.image.license}</a></p>}</div>
    </div>
  </dialog>
}

export default function GuidePage() {
  const [params, setParams] = useSearchParams()
  const [stored] = useState(() => { try { return { ids: readGuideSaved(localStorage.getItem(savedKey)), error: '' } } catch { return { ids: [], error: '이 기기의 관심 장소를 읽지 못했습니다. 새로 저장하면 목록을 다시 만들 수 있습니다.' } } })
  const [saved, setSaved] = useState<string[]>(stored.ids)
  const [error, setError] = useState(stored.error)
  const [limit, setLimit] = useState(12)
  const [detail, setDetail] = useState<string | null>(null)
  const filters = { query: params.get('q') ?? '', area: params.get('area') ?? '', kind: params.get('kind') ?? '', indoor: params.get('indoor') === '1', solo: params.get('solo') === '1', vegetarian: params.get('vegetarian') === '1', savedOnly: params.get('saved') === '1' }
  const matches = filterGuide(guidePlaces, filters, saved)
  const selected = guidePlaces.find(place => place.id === detail)
  const course = guideCourses.find(item => item.id === params.get('course'))
  function filter(key: string, value: string) { setLimit(12); setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); return next }, { replace: true }) }
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id]
    try { localStorage.setItem(savedKey, JSON.stringify(next)); setSaved(next); setError('') }
    catch { setError('관심 장소를 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.') }
  }
  return <section className="travel-page guide-page"><div className="travel-shell">
    <header className="travel-heading"><div><span className="page-eyebrow">SMALL STREETS, GOOD STORIES</span><h1>동네를 만나는 여행.</h1><p>익숙한 도시에서도 새로운 취향을 발견할 수 있으니까요.</p></div><Link to="/tools" className="travel-button">여행 준비하기 ↗</Link></header>
    <section className="guide-course-section" aria-label="추천 산책 코스"><div className="guide-course-intro"><span className="page-eyebrow">TAKE THE SCENIC ROUTE</span><h2>지도에 없는<br /> 나만의 속도로.</h2><p>기존 가이드의 두 가지 동네 산책.</p></div>{guideCourses.map((item, index) => <button className={`guide-course-card guide-course-${index}`} key={item.id} type="button" aria-pressed={course?.id === item.id} onClick={() => filter('course', course?.id === item.id ? '' : item.id)}><span>WALK NO. 0{index + 1}</span><strong>{item.title}</strong><small>{guideAreas[item.area]} · {item.placeIds.length}곳 · 약 {item.minutes}분</small><i aria-hidden="true">↗</i></button>)}</section>
    <p className="guide-course-credits">코스 사진: <a href="https://commons.wikimedia.org/wiki/File:Korail-P314-Sinchon-station-entrance-south-20191022-180726.jpg" target="_blank" rel="noreferrer">LERK</a> · <a href="https://commons.wikimedia.org/wiki/File:Yeontral_Park,_Hongdae.png" target="_blank" rel="noreferrer">Brit in Seoul</a> / <a href="https://creativecommons.org/licenses/by-sa/4.0" target="_blank" rel="noreferrer">CC BY-SA 4.0</a> · 화면 크롭</p>
    {course && <section className="guide-course-detail" aria-label={course.title}><div className="guide-section-title"><h2>{course.title}</h2><button className="travel-button" type="button" onClick={() => filter('course', '')}>코스 닫기</button></div><p>기존 자료 {course.checkedOn} 기준의 제안 코스입니다. 도보 시간은 추정치이며 실제 길과 다를 수 있습니다.</p><ol>{course.placeIds.map(id => { const place = guidePlaces.find(p => p.id === id)!; return <li key={id}><button type="button" onClick={() => setDetail(id)}>{place.name} <span>상세 보기 ↗</span></button></li> })}</ol>{courseMapUrl(course) && <a className="travel-text-link" href={courseMapUrl(course)!} target="_blank" rel="noreferrer">Google Maps에서 전체 코스 열기 ↗</a>}</section>}
    <div className="guide-filter-panel"><div className="guide-filter-row"><label className="guide-search-label">찾고 싶은 장소<input type="search" value={filters.query} placeholder="동네, 장소 이름, 주소로 검색" onChange={event => filter('q', event.target.value)} /></label><label>어떤 동네인가요?<TravelSelect label="가이드 동네" value={filters.area} onChange={value => filter('area', value)} options={[{value:'',label:'모든 동네'},...Object.entries(guideAreas).map(([value,label])=>({value,label}))]} /></label><label>무엇을 즐길까요?<TravelSelect label="가이드 종류" value={filters.kind} onChange={value => filter('kind', value)} options={[{value:'',label:'맛집과 볼거리 모두'},{value:'food',label:'맛집·카페'},{value:'see',label:'볼거리·산책'}]} /></label></div>
    <div className="guide-checks"><TravelCheckbox checked={filters.indoor} onChange={value => filter('indoor', value ? '1' : '')}>실내 중심</TravelCheckbox><TravelCheckbox checked={filters.solo} onChange={value => filter('solo', value ? '1' : '')}>혼자 방문 가능 안내</TravelCheckbox><TravelCheckbox checked={filters.vegetarian} onChange={value => filter('vegetarian', value ? '1' : '')}>채식 메뉴 안내</TravelCheckbox><TravelCheckbox checked={filters.savedOnly} onChange={value => filter('saved', value ? '1' : '')}>내가 담은 장소 {saved.length}</TravelCheckbox><button className="guide-reset" onClick={() => { setParams({}); setLimit(12) }}>필터 초기화 ↻</button></div></div>
    <div className="guide-results-bar"><p aria-live="polite"><strong>{matches.length}</strong>곳의 작은 발견</p><small>관심 장소는 이 브라우저에 저장됩니다.</small></div>
    {error && <p className="travel-state" role="alert">{error}</p>}
    <div className="guide-grid">{matches.slice(0, limit).map(place => <article className="guide-card" key={place.id}><button className="guide-photo" type="button" onClick={() => setDetail(place.id)} aria-label={`${place.name} 상세 보기`}><GuideImage place={place} /><span className="guide-area-badge">{guideAreas[place.area]}</span></button><div className="guide-card-body"><div className="guide-card-title"><div><small>{place.kind === 'food' ? 'TASTE & COFFEE' : 'SEE & WANDER'}</small><h2><button type="button" onClick={() => setDetail(place.id)}>{place.name}</button></h2></div><button className="guide-save" type="button" aria-label={`${place.name} ${saved.includes(place.id) ? '관심 장소 해제' : '관심 장소 저장'}`} aria-pressed={saved.includes(place.id)} onClick={() => toggle(place.id)}><svg viewBox="0 0 24 24" fill={saved.includes(place.id) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4V4Z" /></svg></button></div><p>{place.address}</p><div className="guide-card-meta"><span>{place.price ? `${won(place.price.min)}부터 · 자료 기준` : place.indoor ? '실내 중심' : '동네 한 바퀴'}</span><button onClick={() => setDetail(place.id)} type="button">둘러보기 ↗</button></div></div></article>)}</div>
    {matches.length === 0 && <div className="guide-empty"><span aria-hidden="true">⌁</span><h2>조금 다른 조건으로 찾아볼까요?</h2><p>조건이 확인된 장소만 표시합니다. 선택을 줄이면 더 많은 장소를 만날 수 있어요.</p></div>}
    {matches.length > limit && <button className="travel-button guide-load-more" onClick={() => setLimit(value => value + 12)}>다른 장소도 둘러보기 +{Math.min(12, matches.length - limit)}</button>}
    <p className="guide-data-note">기존 사이트의 공개 출처가 있는 장소 {guidePlaces.length}곳을 옮겼습니다. 실시간 영업 정보가 아니며 자료 확인일은 상세 화면에서 볼 수 있습니다.</p>
    {selected && <GuideDetail key={selected.id} place={selected} close={() => setDetail(null)} saved={saved.includes(selected.id)} toggle={() => toggle(selected.id)} />}
  </div></section>
}
