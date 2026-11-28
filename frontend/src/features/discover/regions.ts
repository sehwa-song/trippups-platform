import seoulImage from '../../assets/gyeongbokgung-night.jpg'
import suwonImage from '../../assets/suwon.jpg'
import gangwonImage from '../../assets/sokcho.jpg'
import buyeoImage from '../../assets/buyeo.jpg'
import jeonjuImage from '../../assets/jeonju.jpg'
import gyeongjuImage from '../../assets/gyeongju.jpg'
import busanImage from '../../assets/busan.jpg'
import jejuImage from '../../assets/jeju.jpg'

export type RegionId = 'seoul' | 'capital' | 'gangwon' | 'chungcheong' | 'jeolla' | 'gyeongsang' | 'busan' | 'jeju'

type TravelItem = {
  name: string
  location: string
  description: string
  keywords: readonly string[]
}

type Region = {
  id: RegionId
  name: string
  english: string
  description: string
  photo: string
  photoPosition?: string
  aliases: readonly string[]
  attractions: readonly TravelItem[]
  festivals: readonly TravelItem[]
  credit?: { author: string; source: string; license: string; licenseName: string }
}

export const keywords = ['야경', '한옥', '바다', '자연', '겨울축제'] as const

export const regions: readonly Region[] = [
  {
    id: 'seoul',
    name: '서울',
    english: 'Seoul',
    description: '고궁과 한옥 골목, 한강의 야경을 한 도시에서 만나보세요.',
    photo: seoulImage,
    photoPosition: 'center 37%',
    aliases: ['서울특별시'],
    attractions: [
      { name: '경복궁', location: '종로구', description: '조선의 궁궐을 따라 걷는 역사 산책', keywords: ['역사·문화', '고궁'] },
      { name: '북촌 한옥마을', location: '종로구', description: '전통 한옥이 이어지는 오래된 골목', keywords: ['한옥', '전통문화'] },
      { name: 'N서울타워', location: '용산구', description: '남산에서 내려다보는 서울의 밤', keywords: ['야경', '전망'] },
    ],
    festivals: [
      { name: '서울빛초롱축제', location: '서울', description: '도심을 밝히는 빛 조형물과 야간 산책', keywords: ['야경', '겨울축제'] },
    ],
  },
  {
    id: 'capital',
    name: '경기·인천',
    english: 'Gyeonggi & Incheon',
    description: '도시 가까이에서 성곽 길과 서해 풍경을 만나보세요.',
    photo: suwonImage,
    aliases: ['수도권', '경기도', '인천광역시', '수원'],
    attractions: [
      { name: '수원화성', location: '수원', description: '도시 풍경과 함께 걷는 성곽 길', keywords: ['역사·문화', '야경'] },
      { name: '을왕리해변', location: '인천', description: '서해로 지는 해를 바라보는 해변', keywords: ['바다', '자연'] },
    ],
    festivals: [
      { name: '수원화성문화제', location: '수원', description: '수원화성을 배경으로 만나는 역사문화 축제', keywords: ['전통문화'] },
    ],
  },
  {
    id: 'gangwon',
    name: '강원',
    english: 'Gangwon',
    description: '설악산의 능선에서 동해의 바닷길까지 이어지는 여행을 만나보세요.',
    photo: gangwonImage,
    aliases: ['강원도', '강원특별자치도', '속초', '강릉', '평창'],
    attractions: [
      { name: '설악산 울산바위', location: '속초', description: '바위 능선과 숲이 이어지는 산행', keywords: ['자연', '산'] },
      { name: '안목해변', location: '강릉', description: '커피 한 잔과 함께 걷는 바닷길', keywords: ['바다', '바다·카페'] },
    ],
    festivals: [
      { name: '평창송어축제', location: '평창', description: '겨울 낚시와 체험을 즐기는 축제', keywords: ['겨울축제', '자연'] },
    ],
  },
  {
    id: 'chungcheong',
    name: '충청',
    english: 'Chungcheong',
    description: '백제의 유적부터 호수와 바닷가까지 천천히 둘러보세요.',
    photo: buyeoImage,
    aliases: ['충남', '충북', '충청남도', '충청북도', '대전', '세종', '부여', '충주', '보령'],
    credit: {
      author: 'HaeeunJin',
      source: 'https://commons.wikimedia.org/wiki/File:부여_궁남지.jpg',
      license: 'https://creativecommons.org/licenses/by-sa/4.0/',
      licenseName: 'CC BY-SA 4.0',
    },
    attractions: [
      { name: '궁남지', location: '부여', description: '연못과 정자를 따라 즐기는 산책', keywords: ['자연', '역사·문화'] },
      { name: '충주호', location: '충주', description: '산과 물이 만나는 호수 풍경', keywords: ['자연', '호수'] },
    ],
    festivals: [
      { name: '보령머드축제', location: '보령', description: '대천해수욕장에서 즐기는 머드 체험', keywords: ['바다', '체험'] },
    ],
  },
  {
    id: 'jeolla',
    name: '전라',
    english: 'Jeolla',
    description: '한옥 골목을 지나 남도의 정원과 바다를 만나보세요.',
    photo: jeonjuImage,
    aliases: ['전남', '전북', '전라남도', '전북특별자치도', '전라북도', '광주', '전주', '순천'],
    attractions: [
      { name: '전주 한옥마을', location: '전주', description: '기와지붕 아래로 이어지는 전통 골목', keywords: ['한옥', '전통문화'] },
      { name: '순천만습지', location: '순천', description: '갈대밭과 갯벌을 따라 걷는 길', keywords: ['자연', '바다'] },
    ],
    festivals: [
      { name: '전주비빔밥축제', location: '전주', description: '전주의 음식을 맛보고 체험하는 축제', keywords: ['음식', '체험'] },
    ],
  },
  {
    id: 'gyeongsang',
    name: '경상',
    english: 'Gyeongsang',
    description: '경주의 신라 유적과 안동의 전통 마을을 둘러보세요.',
    photo: gyeongjuImage,
    aliases: ['경북', '경남', '경상북도', '경상남도', '대구', '울산', '경주', '안동', '진주'],
    attractions: [
      { name: '첨성대', location: '경주', description: '신라의 천문대와 주변 역사 유적', keywords: ['역사·문화', '야경'] },
      { name: '동궁과 월지', location: '경주', description: '연못에 비치는 신라 궁궐의 야경', keywords: ['야경', '역사·문화'] },
      { name: '하회마을', location: '안동', description: '낙동강이 감싸는 전통 마을', keywords: ['한옥', '전통문화'] },
    ],
    festivals: [
      { name: '진주남강유등축제', location: '진주', description: '남강을 수놓는 유등과 야경', keywords: ['야경', '전통문화'] },
    ],
  },
  {
    id: 'busan',
    name: '부산',
    english: 'Busan',
    description: '바다를 따라 걷고 해가 지면 광안리의 불빛을 감상해 보세요.',
    photo: busanImage,
    aliases: ['부산광역시', '해운대', '광안리'],
    credit: {
      author: '부산광역시',
      source: 'https://commons.wikimedia.org/wiki/File:Busan_City_Haeundae_Beach.jpg',
      license: 'https://www.kogl.or.kr/info/licenseType1.do',
      licenseName: '공공누리 제1유형',
    },
    attractions: [
      { name: '해운대', location: '해운대구', description: '도심과 푸른 바다가 만나는 해변', keywords: ['바다', '바다·휴양'] },
      { name: '광안리', location: '수영구', description: '광안대교 불빛을 바라보는 밤 산책', keywords: ['바다', '야경'] },
    ],
    festivals: [
      { name: '부산불꽃축제', location: '광안리', description: '광안리 바다 위로 펼쳐지는 불꽃', keywords: ['야경', '바다'] },
    ],
  },
  {
    id: 'jeju',
    name: '제주',
    english: 'Jeju',
    description: '오름과 해안 길을 따라 제주의 풍경을 만나보세요.',
    photo: jejuImage,
    aliases: ['제주도', '제주특별자치도', '제주시', '서귀포'],
    attractions: [
      { name: '성산일출봉', location: '서귀포', description: '푸른 바다 위로 솟은 화산 지형', keywords: ['바다', '자연'] },
      { name: '비자림', location: '제주시', description: '오래된 비자나무 사이를 걷는 숲길', keywords: ['자연', '숲'] },
    ],
    festivals: [
      { name: '제주올레걷기축제', location: '제주', description: '제주올레 길을 걸으며 만나는 지역 문화', keywords: ['자연', '체험'] },
    ],
  },
]

function normalize(text: string) {
  return text.toLowerCase().replace(/[\s#·]/g, '')
}

export function findRegions(query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/).map(normalize).filter(Boolean)
  if (!terms.length) return regions

  const exactQuery = normalize(query)
  const scored = regions.map((region) => {
    const names = [region.name, region.english, ...region.aliases]
    const items = [...region.attractions, ...region.festivals]
    const searchable = normalize([
      ...names,
      region.description,
      '축제',
      ...items.flatMap((item) => [item.name, item.location, item.description, ...item.keywords]),
    ].join(' '))

    if (!terms.every((term) => searchable.includes(term))) return { region, score: 0 }

    const exactRegion = names.some((name) => normalize(name) === exactQuery)
    const exactItem = items.some((item) => normalize(item.name) === exactQuery)
    return { region, score: exactRegion ? 3 : exactItem ? 2 : 1 }
  })

  return scored.filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ region }) => region)
}
