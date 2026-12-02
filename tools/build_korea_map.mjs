// 코스 지도 탭의 우리나라 지도 그림(public/korea-map.svg)을 만든다.
// 12-02 운영자 "임의로 하나 올리면 되잖아" — 지도 열쇠 없이, 밖으로 나가는 요청 없이 그리는 지도. 지역마다 코스 수 단추는 app.js가 얹는다.
// 윤곽: Natural Earth 1:10m(퍼블릭 도메인, world-atlas countries-10m)을 Douglas-Peucker 0.006°로 줄인 것.
// 입력 파일은 저장소 밖에 둔다 — {"south": [[[경도, 위도], …], …], "north": [...]} (고리마다 점 목록)
// 쓰기: node tools/build_korea_map.mjs <korea.json>
// 투영은 app.js KMAP과 같게 둔다: x = (경도 - LON0) * KX * S, y = (LAT1 - 위도) * S
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LON0 = 124.5, LON1 = 132.05, LAT0 = 32.95, LAT1 = 38.75, KX = 0.81, S = 100;
const W = Math.round((LON1 - LON0) * KX * S), H = Math.round((LAT1 - LAT0) * S);
const xy = ([lon, lat]) => [Math.round((lon - LON0) * KX * S), Math.round((LAT1 - lat) * S)];

const src = process.argv[2];
if (!src) { console.error('쓰기: node tools/build_korea_map.mjs <korea.json>'); process.exit(1); }
const d = JSON.parse(readFileSync(src, 'utf8'));

// 북쪽은 그림 위 끝(위도 LAT1)보다 조금 위에서 자른다(점을 줄이려고 — 한 반평면 자르기)
function clipBelow(ring, latMax) {
  const out = [], n = ring.length, inside = p => p[1] <= latMax;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) { const t = (latMax - a[1]) / (b[1] - a[1]); out.push([a[0] + t * (b[0] - a[0]), latMax]); }
  }
  return out;
}
// 고리 → 상대 좌표 path(정수, 같은 점은 건너뜀)
function ringPath(ring) {
  const pts = []; let last = null;
  ring.map(xy).forEach(p => { if (!last || p[0] !== last[0] || p[1] !== last[1]) { pts.push(p); last = p; } });
  if (pts.length < 3) return '';
  let s = 'M' + pts[0][0] + ' ' + pts[0][1], px = pts[0][0], py = pts[0][1];
  for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - px, dy = pts[i][1] - py; s += 'l' + dx + (dy < 0 ? '' : ' ') + dy; px = pts[i][0]; py = pts[i][1]; }
  return s + 'z';
}
const south = d.south.map(ringPath).join('');
const north = d.north.map(r => clipBelow(r, LAT1 + 0.3)).filter(r => r.length > 2).map(ringPath).join('');
// 독도(동도 · 서도)는 1:10m 윤곽에 없어 점으로 더한다
const [dx, dy] = xy([131.867, 37.242]);

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">'
  + '<!-- 우리나라 윤곽: Natural Earth 1:10m(퍼블릭 도메인). tools/build_korea_map.mjs가 만든 파일 -->'
  + '<path class="nk" d="' + north + '"/>'
  + '<path class="sk" d="' + south + '"/>'
  + '<circle class="sk" cx="' + dx + '" cy="' + dy + '" r="2.6"/>'
  + '<text class="kn" x="' + dx + '" y="' + (dy + 17) + '" text-anchor="middle">독도</text>'
  + '</svg>\n';
const out = fileURLToPath(new URL('../public/korea-map.svg', import.meta.url));
writeFileSync(out, svg);
console.log('korea-map.svg', W + 'x' + H, svg.length + '자');
