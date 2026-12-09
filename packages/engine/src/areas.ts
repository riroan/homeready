import type { Region } from './types';

/**
 * 투기과열지구·조정대상지역 지정 현황 (2026.7.1 이후).
 * - 2025.10.15: 서울 25개구 전역, 경기 12곳
 * - 2026.7.1: 화성 동탄구, 용인 기흥구, 구리시 추가
 * 지정·해제가 있으면 이 목록과 asOf를 고친다.
 */
export const REGULATED_AREAS = {
  asOf: '2026-07-01',
  seoul: [
    '강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구', '노원구',
    '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구', '성북구', '송파구',
    '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구',
  ],
  gyeonggi: [
    '과천시', '광명시', '성남시 분당구', '성남시 수정구', '성남시 중원구', '수원시 영통구',
    '수원시 장안구', '수원시 팔달구', '안양시 동안구', '의왕시', '하남시', '용인시 수지구',
    '용인시 기흥구', '화성시 동탄구', '구리시',
  ],
} as const;

export type Province = 'seoul' | 'gyeonggi' | 'incheon' | 'other';

export const PROVINCES: Array<[Province, string]> = [
  ['seoul', '서울'],
  ['gyeonggi', '경기'],
  ['incheon', '인천'],
  ['other', '지방 (그 외 지역)'],
];

/** 수도권 밖 시·도 (규제는 모두 '지방'으로 같고, 이름으로 조건을 구분하려고 고른다) */
export const LOCAL_AREAS = ['부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'] as const;

/** 경기에서 규제지역이 아닌 곳을 고를 때 쓰는 값 */
export const GYEONGGI_OTHER = '그 외 경기';

/** 시도·시군구로 대출 규제 구분을 정한다 */
export function regionOf(province: Province, district?: string): Region {
  if (province === 'seoul') return 'regulated';
  if (province === 'gyeonggi') {
    // 시·군을 아직 모르면 규제지역으로 본다 (한도를 크게 잡지 않게)
    if (!district) return 'regulated';
    return (REGULATED_AREAS.gyeonggi as readonly string[]).includes(district) ? 'regulated' : 'metro';
  }
  if (province === 'incheon') return 'metro';
  return 'local';
}

export function districtsOf(province: Province): string[] {
  if (province === 'seoul') return [...REGULATED_AREAS.seoul];
  if (province === 'gyeonggi') return [...REGULATED_AREAS.gyeonggi, GYEONGGI_OTHER];
  if (province === 'other') return [...LOCAL_AREAS];
  return [];
}
