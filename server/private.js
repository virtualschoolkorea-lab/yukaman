// 코스에 개인정보가 올라가지 않게 막는 거르기(2026-12-02 운영자 "그냥 네이버 남성으로만 두고 개인정보 안올리도록 하면 되잖아").
// 코스 글(제목 · 한마디 · 장소 이름 · 팁)과 코스에 단 댓글에 쓴다. 걸리면 무엇이 걸렸는지(kind)와 그 글자(word)를 돌려준다. public/app.js findPrivate와 같게.
// 가입 때 약속 세 줄: 아이 이름 · 얼굴 · 학교 · 어린이집은 적지 않기 / 집 주소 · 전화번호는 적지 않기 / 언제 갈지 날짜는 적지 않기.
// 아이 이름은 글자로 가려낼 수 없어 약속과 신고에 맡긴다. 장소의 지도 링크(카카오맵 · 네이버지도)는 개인정보가 아니라 통과시킨다.

// 지도 링크로 받는 주소(카카오맵 · 네이버지도의 '공유 → 링크 복사'가 주는 주소들)
export const MAP_HOST = /^(map\.kakao\.com|place\.map\.kakao\.com|m\.map\.kakao\.com|kko\.to|kko\.kakao\.com|map\.naver\.com|m\.map\.naver\.com|naver\.me|place\.naver\.com|m\.place\.naver\.com|pcmap\.place\.naver\.com)$/i;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"']+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|kr|me|to|io|co|org|link|ly)(?:\/[^\s<>"']*)?/gi;
const RULES = [
  // 휴대전화(010-1234-5678 · 010 1234 5678 · 01012345678 · +82 10-…). 가게 · 기관 대표번호(02-…, 1588-…)는 개인정보가 아니라 막지 않는다
  ['phone', /(?:\+?82[-.\s]?|\b0)1[016789][-.\s)]*\d{3,4}[-.\s]*\d{4}\b/],
  ['email', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  // 집 호수(101동 1203호 · 3동 201호 · 101-1203호)
  ['addr', /\d{1,4}\s*동\s*\d{1,4}\s*호|\d{1,4}\s*-\s*\d{2,4}\s*호\b/],
  // 아이가 다니는 곳의 이름(햇살어린이집 · 푸른초등학교 · 별빛유치원). 붙여 쓴 이름만 본다(띄어 쓴 '아이 어린이집'이나 '국공립 · 직장 어린이집' 같은 갈래 말은 통과)
  ['school', /(?:^|[^가-힣A-Za-z0-9])(?!(?:국공립|국립|공립|사립|시립|구립|군립|직장|가정|민간|병설|단설|협동|법인)(?:어린이집|유치원|초등학교|중학교|고등학교))[가-힣A-Za-z0-9]{2,8}(?:어린이집|유치원|초등학교|중학교|고등학교)/],
  // 언제 갈지 날짜(12월 25일 · 2026-12-25 · 2026.12.25). 순서와 머문 시간만 적는다. '1/2 할인' 같은 말과 헷갈리는 12/25 꼴은 보지 않는다
  ['date', /\d{1,2}\s*월\s*\d{1,2}\s*일|\b\d{4}\s*[-./]\s*\d{1,2}\s*[-./]\s*\d{1,2}\b/]
];
export function findPrivate(text) {
  const s = String(text || '');
  for (const [kind, re] of RULES) { const m = s.match(re); if (m) return { kind, word: m[0].replace(/^[^가-힣A-Za-z0-9+]+/, '').trim().slice(0, 30) }; }
  // 지도 링크가 아닌 주소(오픈채팅 · 블로그 · 쇼핑몰)는 글에 넣지 않는다
  const urls = s.match(URL_RE) || [];
  for (const u of urls) {
    let host = '';
    try { host = new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u).hostname; } catch (e) { host = u; }
    if (!MAP_HOST.test(host)) return { kind: 'link', word: u.slice(0, 30) };
  }
  return null;
}
// 장소 칸에 붙인 글에서 지도 링크 하나를 꺼낸다. 카카오맵 · 네이버지도의 공유 글('[네이버지도] 이름 주소 https://naver.me/…')을 통째로 붙여도 된다.
// 지도 링크가 아니면 null, 비었으면 ''
export function mapLink(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  const m = s.match(/https?:\/\/[^\s<>"']+/i);
  if (!m) return null;
  let u;
  try { u = new URL(m[0]); } catch (e) { return null; }
  if (!MAP_HOST.test(u.hostname)) return null;
  u.protocol = 'https:';
  const out = u.toString();
  return out.length > 300 ? null : out;
}
