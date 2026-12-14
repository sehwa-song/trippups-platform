import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import TravelCheckbox from '../components/ui/TravelCheckbox'
import TravelSelect from '../components/ui/TravelSelect'
import { budgetLabels, budgetSummary, emptyTools, readTools, type Budget, type TravelTools } from '../features/tools/travelTools'
import './TravelPages.css'
import './TravelToolsPage.css'

const storageKey = 'trippups:travel-tools:v1'
const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`
export default function TravelToolsPage() {
  const [loaded] = useState(() => { try { return { data: readTools(localStorage.getItem(storageKey)), error: '' } } catch { return { data: emptyTools(), error: '저장한 준비 내용을 읽지 못했습니다. 새 내용을 저장하면 다시 시작할 수 있습니다.' } } })
  const [data, setData] = useState<TravelTools>(loaded.data)
  const [error, setError] = useState(loaded.error)
  const [message, setMessage] = useState('')
  const [item, setItem] = useState('')
  const [remainingOnly, setRemainingOnly] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [dirty, setDirty] = useState(false)
  const completed = data.items.filter(item => item.checked).length
  let summary: ReturnType<typeof budgetSummary> | null = null
  let validation = ''
  try { summary = budgetSummary(data.budget) } catch (error) { validation = (error as Error).message }
  function edit(next: TravelTools) { setData(next); setDirty(true); setMessage(''); setError('') }
  function save(next = data) {
    try { readTools(JSON.stringify(next)); localStorage.setItem(storageKey, JSON.stringify(next)); setData(next); setDirty(false); setError(''); setMessage('여행 준비 내용을 이 브라우저에 저장했습니다.'); setResetting(false) }
    catch (error) { setError(error instanceof Error && error.name !== 'QuotaExceededError' && error.name !== 'SecurityError' ? error.message : '준비 내용을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.') }
  }
  function add(event: FormEvent) { event.preventDefault(); const text = item.trim(); if (!text || data.items.length >= 50) return; edit({ ...data, items: [...data.items, { id: crypto.randomUUID(), text, checked: false, group: '나의 준비' }] }); setItem('') }
  function budget(value: Partial<Budget>) { edit({ ...data, budget: { ...data.budget, ...value } }) }
  return <section className="travel-page tools-page"><div className="travel-shell">
    <header className="travel-heading"><div><span className="page-eyebrow">BEFORE THE ADVENTURE</span><h1>가벼운 짐, 설레는 마음.</h1><p>놓친 준비는 없는지, 여행 예산은 충분한지 함께 살펴봐요.</p></div><Link className="travel-button" to="/guide">동네 가이드 둘러보기 ↗</Link></header>
    <div className="tools-layout"><section className="tools-card tools-packing" aria-labelledby="packing-title"><div className="tools-card-heading"><span className="tools-number">01</span><div><span className="page-eyebrow">PACK YOUR LITTLE THINGS</span><h2 id="packing-title">여행 준비 체크리스트</h2></div><strong>{completed}<small> / {data.items.length}</small></strong></div>
      <div className="packing-progress" role="progressbar" aria-label="여행 준비 진행률" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={data.items.length || 1}><span style={{ width: `${data.items.length ? completed / data.items.length * 100 : 0}%` }} /></div>
      <TravelCheckbox checked={remainingOnly} onChange={setRemainingOnly}>남은 준비만 보기</TravelCheckbox>
      {['출발 전', '가방 안', '나의 준비'].map(group => { const items = data.items.filter(value => value.group === group && (!remainingOnly || !value.checked)); return items.length > 0 && <div className="packing-group" key={group}><h3>{group}</h3>{items.map(value => <div className="packing-row" key={value.id}><TravelCheckbox checked={value.checked} onChange={checked => edit({ ...data, items: data.items.map(item => item.id === value.id ? { ...item, checked } : item) })}>{value.text}</TravelCheckbox>{group === '나의 준비' && <button type="button" aria-label={`${value.text} 준비물 삭제`} onClick={() => edit({ ...data, items: data.items.filter(item => item.id !== value.id) })}>×</button>}</div>)}</div> })}
      {remainingOnly && completed === data.items.length && <p className="packing-done">준비 끝! 이제 좋은 여행만 남았어요. ↗</p>}
      <form className="packing-add" onSubmit={add}><label className="sr-only" htmlFor="packing-new">새 준비물</label><input id="packing-new" value={item} maxLength={120} placeholder="나만의 준비물을 추가해 보세요" onChange={event => setItem(event.target.value)} disabled={data.items.length >= 50} /><button className="travel-button" disabled={!item.trim() || data.items.length >= 50}>추가 +</button></form><small className="tools-hint">최대 50개까지 추가할 수 있어요.</small>
    </section>
    <section className="tools-card tools-budget" aria-labelledby="budget-title"><div className="tools-card-heading"><span className="tools-number">02</span><div><span className="page-eyebrow">MAKE ROOM FOR GOOD MOMENTS</span><h2 id="budget-title">우리 여행 예산</h2></div></div><p className="tools-hint">일행 전체의 항목별 총액을 입력해 주세요.</p>
      <div className="budget-setting"><label>함께 가는 인원<TravelSelect label="예산 인원" value={String(data.budget.people)} onChange={value => budget({ people: Number(value) })} options={Array.from({length:20},(_,i)=>({value:String(i+1),label:`${i+1}명`}))} /></label><label>여행 기간<TravelSelect label="예산 여행 기간" value={String(data.budget.days)} onChange={value => budget({ days: Number(value) })} options={Array.from({length:30},(_,i)=>({value:String(i+1),label:`${i+1}일`}))} /></label></div>
      <div className="budget-costs">{Object.entries(budgetLabels).map(([key, label]) => <label key={key}><span>{label}</span><div><input type="number" inputMode="numeric" min={0} max={100000000} step={1} aria-label={`${label} 총예산`} value={data.budget.costs[key as keyof typeof budgetLabels] || ''} placeholder="0" onChange={event => budget({ costs: { ...data.budget.costs, [key]: Number(event.target.value) } })} /><span>원</span></div></label>)}</div>
      <label className="budget-limit">목표 예산 · 일행 전체<input type="number" inputMode="numeric" min={0} max={100000000} step={1} value={data.budget.limit || ''} placeholder="정해두었다면 입력해 주세요" onChange={event => budget({ limit: Number(event.target.value) })} /></label>
      {validation && <p role="alert" className="tools-error">{validation}</p>}
      {summary && <div className="budget-summary" aria-live="polite"><div><span>우리 여행 총예산</span><strong>{won(summary.total)}</strong></div><p>한 사람당 <b>{won(summary.perPerson)}</b><span>하루 한 사람당 약 {won(summary.daily)}</span></p>{summary.remaining !== null && <small data-over={summary.remaining < 0}>{summary.remaining < 0 ? `목표보다 ${won(-summary.remaining)} 초과했어요.` : `목표까지 ${won(summary.remaining)} 여유가 있어요.`}</small>}</div>}
    </section></div>
    <section className="tools-card tools-notes"><span className="page-eyebrow">A NOTE TO MY FUTURE SELF</span><h2 id="travel-note-title">잊지 않고 싶은 것</h2><textarea id="travel-note" aria-labelledby="travel-note-title" rows={3} maxLength={1000} placeholder="숙소 체크인 시간, 챙길 것, 꼭 가보고 싶은 곳을 메모해 두세요." value={data.note} onChange={event => edit({ ...data, note: event.target.value })} /><small>{data.note.length} / 1,000</small></section>
    <div className="tools-save-bar"><div><strong>{dirty ? '저장하지 않은 변경이 있어요.' : '여행 준비를 차근차근.'}</strong><p>이 브라우저에만 보관됩니다. 저장하면 새로고침 후에도 이어볼 수 있어요.</p></div><button className="travel-button travel-button-primary" type="button" disabled={Boolean(validation)} onClick={() => save()}>준비 내용 저장</button><button className="travel-button" type="button" onClick={() => setResetting(true)}>초기화</button></div>
    {resetting && <div className="travel-state"><p>체크리스트·예산·메모를 모두 초기화할까요?</p><button className="travel-button" onClick={() => save(emptyTools())}>초기화 확인</button><button className="travel-button" onClick={() => setResetting(false)}>취소</button></div>}
    {message && <p className="travel-state" role="status">{message}</p>}{error && <p className="travel-state" role="alert">{error}</p>}
  </div></section>
}
