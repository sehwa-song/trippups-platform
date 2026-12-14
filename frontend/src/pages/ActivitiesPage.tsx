import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { activities, formatActivityDate, weeklySource, type Activity, type ActivityPhoto } from '../features/activities/activities'
import './ActivitiesPage.css'

function Photo({ photo, eager = false }: { photo: ActivityPhoto; eager?: boolean }) {
  return <img
    src={photo.src}
    alt={photo.alt}
    width={photo.width}
    height={photo.height}
    loading={eager ? 'eager' : 'lazy'}
    decoding="async"
    style={{ objectPosition: photo.position }}
  />
}

function ActivityFacts({ activity }: { activity: Activity }) {
  return (
    <dl className="activity-facts">
      <div><dt>일시</dt><dd>
        <time dateTime={activity.date}>{formatActivityDate(activity.date)}</time>
        <span className="activity-time-range">
          <time dateTime={`${activity.date}T${activity.start}:00+09:00`}>{activity.start}</time>
          {'–'}
          <time dateTime={`${activity.date}T${activity.end}:00+09:00`}>{activity.end}</time>
        </span>
      </dd></div>
      <div><dt>장소</dt><dd>{activity.location}</dd></div>
    </dl>
  )
}

function PhotoCredit() {
  return <p className="activity-credit"><a href={weeklySource}>사진 출처 · TripPups Weekly</a></p>
}

function ActivityCard({ activity }: { activity: Activity }) {
  const path = `/activities/${activity.id}`
  return (
    <article className="activity-card">
      <Link className="activity-card-photos" to={path} aria-label={`${activity.title} 사진과 활동 상세 보기`}>
        <div className="activity-card-cover"><Photo photo={activity.photos[0]} /></div>
        {activity.photos.length > 1 && (
          <div className="activity-card-thumbs">
            {activity.photos.slice(1).map((photo) => <Photo key={photo.src} photo={photo} />)}
          </div>
        )}
      </Link>
      <div className="activity-card-body">
        <span className="activity-status">완료</span>
        <h3 lang="en"><Link to={path}>{activity.title}</Link></h3>
        <ActivityFacts activity={activity} />
        <p className="activity-description">{activity.description}</p>
        <Link className="activity-action" to={path}>활동 자세히 보기 <span aria-hidden="true">↗</span></Link>
      </div>
    </article>
  )
}

function ActivityArchive() {
  return (
    <div className="activity-shell">
      <section className="activity-hero" aria-labelledby="activity-title">
        <div className="activity-hero-copy">
          <span className="page-eyebrow">GOOD COMPANY, GREAT MEMORIES</span>
          <h1 id="activity-title">우리는 이렇게<br /> 활동해요.</h1>
          <p>여행과 문화, 사람을 연결하는 TripPups의 순간들</p>
          <p>서울에서 함께 전시를 보고 동네를 걸으며 만난 사람들. TripPups 커뮤니티가 함께한 순간을 사진으로 남겼습니다.</p>
          <a className="activity-action" href="#past-activities">지난 활동 보기 <span aria-hidden="true">↓</span></a>
        </div>
        <div className="activity-hero-photos">
          <Photo photo={activities[0].photos[0]} eager />
          <Photo photo={activities[1].photos[0]} eager />
        </div>
      </section>

      <section id="past-activities" className="activity-archive" aria-labelledby="activity-archive-title">
        <h2 id="activity-archive-title">지난 활동</h2>
        <div className="activity-grid">{activities.map((activity) => <ActivityCard key={activity.id} activity={activity} />)}</div>
      </section>
      <PhotoCredit />
    </div>
  )
}

function ActivityDetail({ activity }: { activity: Activity }) {
  return (
    <article className="activity-shell activity-detail">
      <Link className="activity-action activity-back" to="/activities"><span aria-hidden="true">←</span> 활동 기록</Link>
      <header className="activity-detail-heading">
        <span className="activity-status">완료</span>
        <h1 lang="en">{activity.title}</h1>
      </header>
      <div className="activity-detail-layout">
        <figure className="activity-detail-cover"><Photo photo={activity.photos[0]} eager /></figure>
        <section className="activity-overview" aria-labelledby="activity-overview-title">
          <h2 id="activity-overview-title">활동 개요</h2>
          <ActivityFacts activity={activity} />
          <h3>활동 내용</h3>
          <p>{activity.description}</p>
        </section>
      </div>
      {activity.photos.length > 1 && (
        <section className="activity-gallery" aria-labelledby="activity-gallery-title">
          <h2 id="activity-gallery-title">활동 사진</h2>
          <div className="activity-grid">
            {activity.photos.slice(1).map((photo) => (
              <figure key={photo.src}>
                <a href={photo.src} target="_blank" rel="noreferrer" aria-label={`${photo.alt} 사진 크게 보기 (새 탭)`}>
                  <Photo photo={photo} />
                </a>
                <figcaption>{photo.alt}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      <PhotoCredit />
    </article>
  )
}

export default function ActivitiesPage() {
  const { activityId } = useParams()
  const activity = activities.find(({ id }) => id === activityId)

  useEffect(() => {
    const previousTitle = document.title
    document.title = activity ? `${activity.title} · TripPups` : '활동 기록 · TripPups'
    if (!window.location.hash) window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [activity, activityId])

  if (!activityId) return <ActivityArchive />
  if (activity) return <ActivityDetail activity={activity} />
  return (
    <section className="activity-shell activity-not-found">
      <h1>활동을 찾을 수 없습니다.</h1>
      <Link className="activity-action" to="/activities">활동 기록으로 돌아가기</Link>
    </section>
  )
}
