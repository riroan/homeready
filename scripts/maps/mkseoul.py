import json, math, sys
# 사용: python3 mkseoul.py seoul_municipalities_geo_simple.json apps/web/lib/seoulMap.ts
# 원본: https://github.com/southkorea/seoul-maps (juso/2015/json)
d=json.load(open(sys.argv[1]))
lat0=37.55; k=math.cos(math.radians(lat0))
pts=[p for f in d['features'] for poly in ([f['geometry']['coordinates']] if f['geometry']['type']=='Polygon' else f['geometry']['coordinates']) for ring in poly for p in ring]
minx=min(p[0] for p in pts)*k; maxx=max(p[0] for p in pts)*k
miny=min(p[1] for p in pts); maxy=max(p[1] for p in pts)
W=1000; s=W/(maxx-minx); H=round((maxy-miny)*s)
proj=lambda p: ((p[0]*k-minx)*s, (maxy-p[1])*s)
def dp(points, eps):
    if len(points)<3: return points
    (x1,y1),(x2,y2)=points[0],points[-1]
    L=math.hypot(x2-x1,y2-y1)
    dmax,idx=0,0
    for i in range(1,len(points)-1):
        x0,y0=points[i]
        dd=abs((y2-y1)*x0-(x2-x1)*y0+x2*y1-y2*x1)/L if L>0 else math.hypot(x0-x1,y0-y1)
        if dd>dmax: dmax,idx=dd,i
    if dmax>eps: return dp(points[:idx+1],eps)[:-1]+dp(points[idx:],eps)
    return [points[0],points[-1]]
out=[]
for f in d['features']:
    g=f['geometry']; polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    parts=[]; area=[]
    for poly in polys:
        r=dp([proj(p) for p in poly[0]],1.2)
        if len(r)<4: continue
        area+=r; parts.append('M'+'L'.join(f'{x:.0f},{y:.0f}' for x,y in r[:-1])+'Z')
    cx=sum(p[0] for p in area)/len(area); cy=sum(p[1] for p in area)/len(area)
    out.append({'code':f['properties']['SIG_CD'],'name':f['properties']['SIG_KOR_NM'],'d':''.join(parts),'cx':round(cx),'cy':round(cy)})
out.sort(key=lambda x:x['code'])
ts=f"""/**
 * 서울 25개 구 경계 (SVG 경로, 1000 × {H}).
 * 출처: 행정안전부 도로명주소(JUSO) 서울시 시군구 경계 2015, southkorea/seoul-maps 가공본.
 * 등장방형 투영(위도 37.55° 보정) 후 Douglas-Peucker(1.2px)로 단순화했다.
 * code는 시군구 코드로, 국토부 실거래가 API의 LAWD_CD와 같다.
 */
export const SEOUL_MAP = {{ width: 1000, height: {H} }} as const;

export interface MapDistrict {{
  code: string;
  name: string;
  d: string;
  /** 라벨 위치 */
  cx: number;
  cy: number;
}}

export const SEOUL_DISTRICTS: MapDistrict[] = {json.dumps(out, ensure_ascii=False, indent=2)};
"""
open(sys.argv[2],'w').write(ts)
print(H, sum(len(o['d']) for o in out), len(ts), [ (o['name'],o['cx'],o['cy']) for o in out[:3]])
