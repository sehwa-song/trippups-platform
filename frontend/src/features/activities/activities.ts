import exhibition from '../../assets/activities/meetup-1122-do-ho-suh-640.webp'
import exhibitionDinner from '../../assets/activities/meetup-1122-kalguksu-dinner-640.webp'
import dobongWalk from '../../assets/activities/meetup-1114-dobong-walk-640.webp'
import dobongDinner from '../../assets/activities/meetup-1114-dobong-dinner-640.webp'
import dobongGroup from '../../assets/activities/meetup-1114-dobong-afterparty-640.webp'

export type ActivityPhoto = {
  src: string
  alt: string
  width: number
  height: number
  position?: string
}

export type Activity = {
  id: string
  title: string
  date: string
  start: string
  end: string
  location: string
  description: string
  photos: [ActivityPhoto, ...ActivityPhoto[]]
}

export const weeklySource = 'https://trip-pups.com/hi/weekly'

export const activities: Activity[] = [
  {
    id: 'do-ho-suh-exhibition-and-dinner',
    title: 'Do Ho Suh Exhibition and Dinner',
    date: '2026-11-22',
    start: '15:40',
    end: '18:30',
    location: '삼청동',
    description: '외국인 참가자들과 함께 전시를 관람하고 저녁 식사를 했습니다.',
    photos: [
      { src: exhibition, alt: '전시장 붉은 설치 작품 앞에 모인 참가자들', width: 640, height: 701, position: '50% 76%' },
      { src: exhibitionDinner, alt: '삼청동 모임에서 저녁 식사를 함께하는 참가자들', width: 480, height: 640, position: '50% 58%' },
    ],
  },
  {
    id: 'hangeul-history-walk-in-dobong',
    title: 'Hangeul History Walk in Dobong',
    date: '2026-11-14',
    start: '14:00',
    end: '16:00',
    location: '서울 도봉구',
    description: '지역 해설사와 함께 도봉의 한글 역사길을 탐방했습니다.',
    photos: [
      { src: dobongWalk, alt: '낙엽이 쌓인 도봉 산책로에서 해설을 듣는 참가자들', width: 480, height: 640, position: '50% 62%' },
      { src: dobongDinner, alt: '도봉 모임에서 식탁에 둘러앉은 참가자들', width: 640, height: 534 },
      { src: dobongGroup, alt: '실내에서 함께 사진을 찍은 도봉 모임 참가자들', width: 640, height: 480 },
    ],
  },
]

const activityDate = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Seoul',
})

export function formatActivityDate(date: string) {
  return activityDate.format(new Date(`${date}T00:00:00+09:00`))
}
