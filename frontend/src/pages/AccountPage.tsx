import { useState, type ChangeEvent, type FormEvent } from 'react'
import TravelSelect from '../components/ui/TravelSelect'
import TravelCheckbox from '../components/ui/TravelCheckbox'
import { useAuth } from '../features/auth/AuthProvider'
import { useProfile } from '../features/profile/ProfileProvider'
import { prepareProfilePhoto } from '../features/profile/profilePhoto'
import { profileLanguages, saveUserProfile, type ProfileFields, type ProfileLanguage, type UserProfile } from '../features/profile/profileStore'
import { categoryOptions, travelCategories, type TravelCategory } from '../features/travel/destinations'
import './TravelPages.css'
import './AccountPage.css'

function ProfileEditor({ profile, email }: { profile: UserProfile; email: string | null }) {
  const [changes, setChanges] = useState<Partial<ProfileFields>>({})
  const [saving, setSaving] = useState(false)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [unavailablePhoto, setUnavailablePhoto] = useState('')
  const draft = { ...profile, ...changes }
  const busy = saving || preparingPhoto

  function edit(fields: Partial<ProfileFields>) {
    setChanges((previous) => ({ ...previous, ...fields }))
    setSaved(false)
    setError('')
  }

  function toggleInterest(category: TravelCategory) {
    const interests = draft.travelInterests
    edit({ travelInterests: interests.includes(category) ? interests.filter((item) => item !== category) : [...interests, category] })
  }

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setPreparingPhoto(true)
    setSaved(false)
    setError('')
    try {
      edit({ photoURL: await prepareProfilePhoto(file) })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '프로필 사진을 처리하지 못했습니다.')
    } finally {
      setPreparingPhoto(false)
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !Object.keys(changes).length) return
    setSaving(true)
    setError('')
    try {
      await saveUserProfile(profile.uid, {
        ...changes,
        ...(changes.displayName !== undefined ? { displayName: changes.displayName.trim() } : {}),
      })
      setChanges({})
      setSaved(true)
    } catch {
      setError('프로필을 저장하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="account-form" onSubmit={(event) => void save(event)}>
      <fieldset disabled={busy} aria-label="프로필 편집">
        <section className="account-photo">
          <span className="account-avatar" aria-hidden="true">
            {draft.photoURL && draft.photoURL !== unavailablePhoto
              ? <img src={draft.photoURL} alt="" referrerPolicy="no-referrer" onError={() => setUnavailablePhoto(draft.photoURL)} />
              : (draft.displayName.trim().slice(0, 1) || 'T')}
          </span>
          <div className="account-identity">
            <strong>{draft.displayName.trim() || '여행자'}</strong>
            {email && <p>{email}</p>}
          </div>
          <div className="account-photo-controls">
            <label className="account-field">
              <span>프로필 사진</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void choosePhoto(event)} />
            </label>
            {draft.photoURL && <button className="travel-button" type="button" onClick={() => edit({ photoURL: '' })}>사진 제거</button>}
          </div>
        </section>

        <div className="account-fields">
          <label className="account-field">
            <span>닉네임</span>
            <input name="displayName" maxLength={60} value={draft.displayName} onChange={(event) => edit({ displayName: event.target.value })} />
          </label>
          <label className="account-field">
            <span>선호 언어</span>
            <TravelSelect label="선호 언어" name="preferredLanguage" value={draft.preferredLanguage} onChange={value => edit({ preferredLanguage: value as ProfileLanguage })} options={Object.entries(profileLanguages).map(([value,label])=>({value,label}))} />
          </label>
          <label className="account-field account-field-wide">
            <span>자기소개</span>
            <textarea name="bio" rows={4} maxLength={500} value={draft.bio} onChange={(event) => edit({ bio: event.target.value })} />
          </label>
        </div>

        <div className="account-interests">
          <h2 id="account-interests-title">여행 취향</h2>
          <div className="travel-category-options" role="group" aria-labelledby="account-interests-title">
            {categoryOptions.map((category) => (
              <TravelCheckbox key={category} checked={draft.travelInterests.includes(category)} onChange={() => toggleInterest(category)}>
                {travelCategories[category]}
              </TravelCheckbox>
            ))}
          </div>
        </div>

        <button className="travel-button travel-button-primary" type="submit" disabled={!Object.keys(changes).length}>
          {saving ? '저장 중' : '프로필 저장'}
        </button>
      </fieldset>
      {preparingPhoto && <p role="status">사진을 준비하는 중입니다.</p>}
      {saved && <p role="status">프로필을 저장했습니다.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

export default function AccountPage() {
  const { user } = useAuth()
  const { profile, loading, error, retry } = useProfile()

  return (
    <section className="travel-page" aria-labelledby="account-title">
      <div className="travel-shell account-shell">
        <header className="travel-heading">
          <div>
            <span className="page-eyebrow">THIS IS MY KIND OF TRAVEL</span><h1 id="account-title">내 프로필</h1>
            <p>닉네임과 여행 취향을 관리할 수 있습니다.</p>
          </div>
        </header>
        {loading && <p className="travel-state" role="status">프로필을 불러오는 중입니다.</p>}
        {error && (
          <div className="travel-state">
            <p role="alert">프로필을 불러오지 못했습니다.</p>
            <button className="travel-button" type="button" onClick={retry}>다시 시도</button>
          </div>
        )}
        {profile && user && <ProfileEditor key={profile.uid} profile={profile} email={user.email} />}
      </div>
    </section>
  )
}
