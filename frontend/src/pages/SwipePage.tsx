import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { categoryOptions, describeDestination, listDestinations, travelCategories, type Destination, type TravelCategory } from '../features/travel/destinations'
import { recordChoice, useTravelChoices, type Decision, type TravelChoice } from '../features/travel/choices'
import { useAuth } from '../features/auth/AuthProvider'
import { useProfile } from '../features/profile/ProfileProvider'
import { saveUserProfile } from '../features/profile/profileStore'
import DestinationContent from '../features/travel/DestinationContent'
import './TravelPages.css'
import TravelCheckbox from '../components/ui/TravelCheckbox'

const swipeDistance = 75
const exitDuration = 220

type PendingChoice = { destination: Destination; decision: Decision; exiting: boolean }

function SwipeDeck({ uid, choices, categories }: { uid?: string; choices: TravelChoice[]; categories: TravelCategory[] }) {
  const [items, setItems] = useState<Destination[]>([])
  const [nextPage, setNextPage] = useState<number | null>(1)
  const [feedError, setFeedError] = useState('')
  const [choiceError, setChoiceError] = useState('')
  const [seenHere, setSeenHere] = useState<ReadonlySet<string>>(() => new Set())
  const [details, setDetails] = useState<{ id: string; description: string }>()
  const [pending, setPending] = useState<PendingChoice | null>(null)
  const [dragOffset, setDragOffset] = useState(0)
  const dragStart = useRef<{ id: number; x: number; y: number } | null>(null)
  const saving = useRef(false)
  const recorded = new Set(choices.map(({ destination }) => destination.id))
  const destination = pending?.destination ?? items.find(({ id }) => !recorded.has(id) && !seenHere.has(id))
  const id = destination?.id

  useEffect(() => {
    if (id || nextPage === null || feedError) return
    const controller = new AbortController()
    void listDestinations(nextPage, categories, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setItems((previous) => {
        const unique = new Map(previous.map((item) => [item.id, item]))
        for (const item of result.items) if (!unique.has(item.id)) unique.set(item.id, item)
        return [...unique.values()]
      })
      setNextPage(result.nextPage)
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setFeedError(error instanceof Error ? error.message : '여행지를 불러오지 못했습니다.')
    })
    return () => controller.abort()
  }, [id, nextPage, categories, feedError])

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    void describeDestination(id, controller.signal).then(({ description }) => {
      if (!controller.signal.aborted) setDetails({ id, description })
    }).catch(() => {
      if (!controller.signal.aborted) setDetails({ id, description: '' })
    })
    return () => controller.abort()
  }, [id])

  useEffect(() => {
    if (!pending?.exiting) return
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : exitDuration
    const timer = window.setTimeout(() => {
      setPending(null)
      saving.current = false
    }, duration)
    return () => window.clearTimeout(timer)
  }, [pending])

  function advance(destinationId: string) {
    setSeenHere((previous) => new Set([...previous, destinationId]))
  }

  async function choose(decision: Decision) {
    if (!uid || !destination || saving.current) return
    saving.current = true
    setChoiceError('')
    setPending({ destination, decision, exiting: false })
    try {
      await recordChoice(uid, destination, details?.id === id ? details?.description ?? '' : '', decision)
      advance(destination.id)
      setPending({ destination, decision, exiting: true })
    } catch {
      setPending(null)
      saving.current = false
      setChoiceError('선택을 저장하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.')
    }
  }

  function beginDrag(event: PointerEvent<HTMLElement>) {
    if (!uid || saving.current || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('a, button')) return
    dragStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    const start = dragStart.current
    if (!start || start.id !== event.pointerId) return
    const x = event.clientX - start.x
    if (Math.abs(x) > Math.abs(event.clientY - start.y)) setDragOffset(x)
  }

  function cancelDrag() {
    dragStart.current = null
    setDragOffset(0)
  }

  function finishDrag(event: PointerEvent<HTMLElement>) {
    const start = dragStart.current
    if (!start || start.id !== event.pointerId) return
    cancelDrag()
    const x = event.clientX - start.x
    if (Math.abs(x) >= swipeDistance && Math.abs(x) > Math.abs(event.clientY - start.y)) {
      void choose(x > 0 ? 'interested' : 'dismissed')
    }
  }

  if (feedError) return (
    <div className="travel-state" role="alert">
      <p>{feedError}</p>
      <button className="travel-button" type="button" onClick={() => setFeedError('')}>다시 불러오기</button>
      <Link className="travel-button" to="/guide">로컬 가이드에서 여행지 둘러보기 ↗</Link>
    </div>
  )

  if (!destination) return <p className="travel-state" role="status">{nextPage === null ? '선택한 카테고리의 여행지를 모두 둘러봤습니다.' : '여행지를 불러오는 중입니다.'}</p>

  return (
    <div className="travel-deck">
      <article
        className="travel-card swipe-card"
        key={destination.id}
        data-exit={pending?.exiting ? pending.decision : undefined}
        data-dragging={dragOffset !== 0}
        style={dragOffset ? { transform: `translateX(${dragOffset}px) rotate(${dragOffset / 24}deg)` } : undefined}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        onPointerUp={finishDrag}
      >
        <DestinationContent destination={destination} description={details?.id === id ? details?.description ?? '' : ''} loading={details?.id !== id} />
        {Math.abs(dragOffset) > 18 && <span className="swipe-direction" data-direction={dragOffset > 0 ? 'right' : 'left'} aria-hidden="true">{dragOffset > 0 ? '관심 있음' : '관심 없음'}</span>}
      </article>
      {choiceError && <p className="travel-state" role="alert">{choiceError}</p>}
      {uid ? (
        <div className="swipe-actions" aria-label="여행지 선택">
          <button className="travel-button" type="button" disabled={Boolean(pending)} onClick={() => void choose('dismissed')}>← 관심 없음</button>
          <button className="travel-button travel-button-primary" type="button" disabled={Boolean(pending)} onClick={() => void choose('interested')}>관심 있음 →</button>
        </div>
      ) : <button className="travel-button" type="button" onClick={() => advance(destination.id)}>다음 여행지 미리보기</button>}
    </div>
  )
}

const emptyCategories: TravelCategory[] = []

export default function SwipePage() {
  const { user } = useAuth()
  const { choices, loading, error } = useTravelChoices(user?.uid)
  const { profile, loading: profileLoading, error: profileError, retry } = useProfile()
  const categories = profile?.travelInterests ?? emptyCategories
  const [saving, setSaving] = useState(false)
  const [preferenceError, setPreferenceError] = useState('')

  async function toggleCategory(category: TravelCategory) {
    if (!user || !profile || saving) return
    const next = categories.includes(category) ? categories.filter((value) => value !== category) : [...categories, category]
    setSaving(true)
    setPreferenceError('')
    try {
      await saveUserProfile(user.uid, { travelInterests: next })
    } catch {
      setPreferenceError('카테고리 설정을 저장하지 못했습니다.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="travel-page" aria-labelledby="swipe-title">
      <div className="travel-shell">
        <header className="travel-heading">
          <div>
            <span className="page-eyebrow">FOLLOW YOUR CURIOSITY</span><h1 id="swipe-title">여행지 스와이프</h1>
            <p>오른쪽으로 밀면 관심 여행지에 저장되고, 왼쪽으로 밀면 다음 여행지로 넘어갑니다.</p>
          </div>
          <Link className="travel-button" to="/saved">관심 여행지 모아보기</Link>
        </header>

        {user === null && <p className="travel-state"><Link className="travel-text-link" to="/login">로그인</Link>하면 여행지 선택과 카테고리 설정이 계정에 저장됩니다.</p>}
        {user && (
          <div className="travel-category-panel">
            <h2>선호 카테고리</h2>
            <div className="travel-category-options" role="group" aria-label="선호 카테고리">
              {categoryOptions.map((category) => (
                <TravelCheckbox key={category} checked={categories.includes(category)} disabled={!profile || loading || error || saving} onChange={() => void toggleCategory(category)}>
                  {travelCategories[category]}
                </TravelCheckbox>
              ))}
            </div>
            {!profileLoading && !categories.length && <p>카테고리 전체 표시</p>}
            {profileError && <p role="alert">저장된 여행 취향을 불러오지 못했습니다. <button className="travel-button" type="button" onClick={retry}>다시 시도</button></p>}
            {preferenceError && <p role="alert">{preferenceError}</p>}
          </div>
        )}

        {error && <p className="travel-state" role="alert">저장된 여행지 정보를 불러오지 못했습니다. 설정과 연결 상태를 확인해 주세요.</p>}
        {!error && (user === undefined || loading || profileLoading ? <p className="travel-state" role="status">계정과 여행지 선택 이력을 확인하는 중입니다.</p> : (
          <SwipeDeck key={JSON.stringify([user?.uid, categories])} uid={user?.uid} choices={choices} categories={categories} />
        ))}
      </div>
    </section>
  )
}
