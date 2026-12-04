// 코스 지도판(12-02) 서버 시험: 코스 올리기 · 목록 · 거르기 · 즐겨찾기 · 개인정보 막기 · 점수 · 지우기 · 차단.
// 내 컴퓨터 미리 보기(deploy.py dev --fresh, .dev.vars는 저장소 CLAUDE.md '돌리기')에 대고 돌린다. 공개 주소에는 돌리지 않는다.
//   node test/course-test.mjs [http://127.0.0.1:8799]      가짜 네이버(8798)를 스스로 띄우니 api-test와 동시에 돌리지 않는다
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-kakao.mjs';

const ORIGIN = process.argv[2] || 'http://127.0.0.1:8799', BASE = ORIGIN + '/api', RED = ORIGIN + '/';
if (!/127\.0\.0\.1|localhost/.test(BASE)) throw new Error('내 컴퓨터 주소에서만 돌립니다');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let WRANGLER = process.env.WRANGLER_JS;
for (let d = ROOT; !WRANGLER && dirname(d) !== d; d = dirname(d)) { const p = join(dirname(d), 'tools', 'cf-wrangler', 'node_modules', 'wrangler', 'bin', 'wrangler.js'); if (existsSync(p)) WRANGLER = p; }
const localSql = sql => execFileSync(process.execPath, [WRANGLER, 'd1', 'execute', 'yukaman', '--local', '--command', sql], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
const stamp = String(Date.now() % 100000);
let n = 0;
const ok = (cond, what) => { n++; assert.ok(cond, what); };
async function call(method, path, token, body) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json() };
}
// 가짜 네이버 남성 계정으로 가입(바로 인증)
async function dad(name, i) {
  const t = rnd();
  let r = await call('POST', '/login/naver', t, { code: 'n' + stamp + i, state: 'st', redirect_uri: RED });
  assert.ok(r.data.need_nick, '네이버 로그인 ' + name + ' ' + JSON.stringify(r.data));
  r = await call('POST', '/join', t, { terms: true, nick: name + stamp.slice(-3) + '/수원/22' });
  assert.ok(r.data.ok && r.data.user.verified, '가입 ' + name + ' ' + JSON.stringify(r.data));
  return { t, id: r.data.user.id };
}
const stop = (name, x) => Object.assign({ name, link: '', stay: 60, tip: '' }, x || {});
const base = x => Object.assign({ title: '비 오는 날 실내 코스', body: '', sido: 'gyeonggi', area: '수원', age: 'kid', when: 'am', tags: ['rain', 'indoor'], stops: [stop('어린이 과학관'), stop('도서관 어린이실')] }, x || {});
const pts = async t => (await call('GET', '/me', t)).data.points;

const mock = await startMock(8798);
try {
  localSql("DELETE FROM acts WHERE kind IN ('join', 'code', 'naver', 'kakao', 'apply', 'invite', 'course', 'cedit', 'comment', 'fav', 'block')");

  // 로그인 없이는 아무것도 못 본다
  let r = await call('GET', '/courses');
  ok(r.status === 401 && !r.data.courses, '토큰 없으면 코스 목록 401');
  r = await call('GET', '/courses/regions');
  ok(r.status === 401 && !r.data.regions, '토큰 없으면 지역 수 401');
  r = await call('POST', '/favs', null, { kind: 'guide', ref: 'play-rain', on: true });
  ok(r.status === 401, '토큰 없으면 즐겨찾기 401');
  const U = rnd();
  await call('POST', '/join', U, { terms: true, nick: '미인증' + stamp.slice(-3) + '/수원/22' });
  r = await call('GET', '/courses', U);
  ok(r.status === 403 && r.data.error === 'verify', '인증 전 코스 목록 403');
  r = await call('POST', '/courses', U, base());
  ok(r.status === 403 && r.data.error === 'verify', '인증 전 코스 올리기 403');

  const A = await dad('코스가', 1), B = await dad('코스나', 2), C = await dad('코스다', 3);

  // 올리기 검사: 무엇이 틀렸는지, 장소면 몇 번째인지(at)
  const bad = async (x, error, what) => { const q = await call('POST', '/courses', A.t, base(x)); ok(q.status === 400 && q.data.error === error, what + ' → ' + error + ' ' + JSON.stringify(q.data)); return q.data; };
  await bad({ title: '짧' }, 'c_title', '제목 한 글자');
  await bad({ sido: 'tokyo' }, 'c_sido', '없는 시도');
  await bad({ area: 'Suwon' }, 'c_area', '동네는 한글');
  await bad({ area: '' }, 'c_area', '동네 빈칸');
  await bad({ tags: ['rain', 'indoor', 'free', 'food', 'water'] }, 'c_tags', '태그 다섯');
  await bad({ tags: ['beer'] }, 'c_tags', '없는 태그');
  await bad({ when: 'night' }, 'bad_json', '없는 때');
  await bad({ stops: [] }, 'c_stops', '장소 없음');
  await bad({ tags: ['etc', 'nope'] }, 'c_tags', '없는 태그');
  await bad({ stops: [1, 2, 3, 4, 5, 6].map(i => stop('장소' + i)) }, 'c_stops', '장소 여섯');
  let e = await bad({ stops: [stop('첫째'), stop('')] }, 'c_name', '둘째 장소 이름 빈칸');
  ok(e.at === 1, '걸린 장소 번호(0부터)');
  e = await bad({ stops: [stop('첫째'), stop('둘째', { link: 'https://blog.naver.com/x/1' })] }, 'c_link', '블로그 링크');
  ok(e.at === 1, '링크 걸린 장소 번호');
  e = await bad({ stops: [stop('첫째', { stay: 45 }), stop('둘째')] }, 'c_stay', '없는 머문 시간');
  ok(e.at === 0, '머문 시간 걸린 장소 번호');
  // 개인정보: 무엇이(what) 어느 글자에서(word)
  e = await bad({ stops: [stop('첫째', { tip: '12월 25일에 가면 한산' }), stop('둘째')] }, 'private', '날짜');
  ok(e.what === 'date' && e.word === '12월 25일', '날짜 글자 ' + JSON.stringify(e));
  e = await bad({ body: '궁금하면 010-1234-5678로' }, 'private', '휴대전화');
  ok(e.what === 'phone', '휴대전화 종류');
  e = await bad({ title: '햇살어린이집 친구들과' }, 'private', '어린이집 이름');
  ok(e.what === 'school', '어린이집 종류');
  e = await bad({ body: '우리 집 101동 1203호 근처' }, 'private', '집 호수');
  ok(e.what === 'addr', '집 호수 종류');
  e = await bad({ body: '오픈채팅 https://open.kakao.com/o/abc 로' }, 'private', '지도 아닌 링크');
  ok(e.what === 'link', '링크 종류');
  e = await bad({ body: '메일은 dad@example.com' }, 'private', '메일');
  ok(e.what === 'email', '메일 종류');
  await bad({ title: '씨발 코스' }, 'bad_word', '비속어');

  // 올리기: 공유 글을 통째로 붙여도 링크만, 대표번호 · 갈래 말('국공립 어린이집') · '1/2 할인'은 통과
  r = await call('POST', '/courses', A.t, base({ title: '비 오는 토요일 수원 실내 ' + stamp, body: '국공립 어린이집 다니는 아이도 좋아했어요. 1/2 할인, 문의 031-123-4567',
    stops: [stop('어린이 과학관', { link: '[카카오맵] 어린이과학관 경기 수원시 https://kko.to/AbCd12', stay: 120, tip: '문 열 때 가면 한산' }), stop('칼국수집', { link: 'https://naver.me/xYz' }), stop('시립 도서관', { stay: 0 })] }));
  ok(r.data.ok && r.data.id, '코스 올리기 ' + JSON.stringify(r.data));
  const c1 = r.data.id;
  ok(r.data.rank === 0, '올린 뒤 계급(이병)');
  ok(r.data.gained === 3, '올린 뒤 받은 점수(gained) 3');
  r = await call('POST', '/courses', B.t, base({ title: '부산 바다 아침 ' + stamp, sido: 'busan', area: '해운대', age: 'high', tags: ['outdoor', 'water'], stops: [stop('해변 산책로'), stop('아쿠아리움', { stay: 120 })] }));
  ok(r.data.ok, '다른 아빠 코스(부산)');
  const c2 = r.data.id;

  // 읽기
  r = await call('GET', '/posts/' + c1, B.t);
  ok(r.status === 200 && r.data.post.cat === 'course' && r.data.post.course.sido === 'gyeonggi', '코스는 글 주소로 읽음');
  ok(r.data.post.course.stops[0].link === 'https://kko.to/AbCd12' && r.data.post.course.stops[1].link === 'https://naver.me/xYz', '공유 글에서 링크만 남김');
  ok(r.data.post.course.stops[0].tip === '문 열 때 가면 한산' && r.data.post.course.stops.length === 3, '장소 셋과 팁');
  ok(r.data.post.favs === 0 && r.data.post.faved === false, '즐겨찾기 0');
  r = await call('GET', '/courses', B.t);
  const row = r.data.courses.find(x => x.id === c1);
  ok(row && row.course.stops.length === 3 && row.course.stops[0].link === undefined && row.course.stops[0].tip === undefined, '목록에는 장소 이름 · 머문 시간만');
  ok(r.data.courses[0].id === c2, '새로 올라온 순');
  r = await call('GET', '/courses?sido=busan', A.t);
  ok(r.data.courses.length >= 1 && r.data.courses.every(x => x.course.sido === 'busan'), '시도로 거르기');
  r = await call('GET', '/courses?tag=water', A.t);
  ok(r.data.courses.some(x => x.id === c2) && !r.data.courses.some(x => x.id === c1), '태그로 거르기');
  r = await call('GET', '/courses?age=high', A.t);
  ok(r.data.courses.some(x => x.id === c2) && !r.data.courses.some(x => x.id === c1), '나이로 거르기');
  r = await call('GET', '/courses?q=' + encodeURIComponent('칼국수'), A.t);
  ok(r.data.courses.length === 1 && r.data.courses[0].id === c1, '장소 이름으로 찾기');
  r = await call('GET', '/courses?q=' + encodeURIComponent('해운대'), A.t);
  ok(r.data.courses.some(x => x.id === c2), '동네 이름으로 찾기');
  r = await call('GET', '/courses?limit=1', A.t);
  ok(r.data.courses.length === 1 && r.data.next === c2, '다음 쪽 번호');
  r = await call('GET', '/courses?limit=1&before=' + r.data.next, A.t);
  ok(r.data.courses[0].id === c1, '다음 쪽');
  r = await call('GET', '/courses/regions', A.t);
  ok(r.data.regions.gyeonggi >= 1 && r.data.regions.busan >= 1 && r.data.total >= 2, '지역 수');
  r = await call('GET', '/posts?limit=50', A.t);
  ok(!r.data.posts.some(p => p.cat === 'course'), '질문 목록에는 코스 없음');

  // 고치기(12-02 양쪽 입장 점검): 글쓴이만, 올리기와 같은 검사, 올린 날 · 점수는 그대로
  r = await call('PUT', '/courses/' + c1, B.t, base({ title: '남의 코스 고치기' }));
  ok(r.status === 403 && r.data.error === 'forbidden', '남의 코스는 못 고침');
  r = await call('PUT', '/courses/' + c1, A.t, base({ title: '짧' }));
  ok(r.status === 400 && r.data.error === 'c_title', '고칠 때도 같은 검사');
  r = await call('PUT', '/courses/' + c1, A.t, base({ body: '연락은 010-1234-5678' }));
  ok(r.data.error === 'private' && r.data.what === 'phone', '고칠 때도 개인정보 막기');
  r = await call('PUT', '/courses/999999', A.t, base());
  ok(r.status === 404, '없는 코스 고치기');
  const created1 = (await call('GET', '/posts/' + c1, A.t)).data.post.created;
  r = await call('PUT', '/courses/' + c1, A.t, base({ title: '비 오는 토요일 수원 실내 ' + stamp, body: '고친 한마디',
    stops: [stop('어린이 과학관', { link: 'https://kko.to/AbCd12', stay: 120, tip: '문 열 때 가면 한산' }), stop('칼국수집', { link: 'https://naver.me/xYz' }), stop('시립 도서관', { stay: 0 })] }));
  ok(r.data.ok && r.data.id === c1, '내 코스 고치기');
  r = await call('GET', '/posts/' + c1, B.t);
  ok(r.data.post.body === '고친 한마디' && r.data.post.created === created1 && r.data.post.course.stops.length === 3 && r.data.post.course.stops[0].link === 'https://kko.to/AbCd12', '고친 내용 · 올린 날 그대로');

  // 즐겨찾기와 점수: 코스 3(하루 1개) · 내 코스 ☆ 2 · 남의 코스 댓글 1(코스마다 1번)
  ok(await pts(A.t) === 3, '코스 하나 3점');
  r = await call('POST', '/courses', A.t, base({ title: '같은 날 두 번째 ' + stamp }));
  const c3 = r.data.id;
  ok(r.data.ok && r.data.gained === 0 && await pts(A.t) === 3, '같은 날 두 번째 코스는 점수 없음(gained 0)');
  r = await call('POST', '/favs', B.t, { kind: 'course', ref: String(c1), on: true });
  ok(r.data.ok && r.data.on === true && r.data.n === 1, '즐겨찾기 켜기와 수');
  r = await call('POST', '/favs', B.t, { kind: 'course', ref: String(c1), on: true });
  ok(r.data.n === 1, '두 번 켜도 하나');
  ok(await pts(A.t) === 5, '남이 ☆ 2점');
  r = await call('POST', '/favs', A.t, { kind: 'course', ref: String(c1), on: true });
  ok(r.data.n === 2 && await pts(A.t) === 5, '내 코스를 내가 ☆하면 점수 없음');
  r = await call('GET', '/posts/' + c1, B.t);
  ok(r.data.post.favs === 2 && r.data.post.faved === true, '읽을 때 ☆ 수와 내 ☆');
  r = await call('GET', '/courses?sort=fav', C.t);
  ok(r.data.courses[0].id === c1 && r.data.next === null, '즐겨찾기 많은 순');
  r = await call('POST', '/favs', B.t, { kind: 'guide', ref: 'play-rain', on: true });
  ok(r.data.ok && r.data.n === null, '가이드 ☆');
  r = await call('POST', '/favs', B.t, { kind: 'dad', ref: 'national-100-dads-mohw', on: true });
  ok(r.data.ok, '아빠단 ☆');
  r = await call('POST', '/favs', B.t, { kind: 'shop', ref: 'x', on: true });
  ok(r.data.error === 'bad_json', '없는 종류');
  r = await call('POST', '/favs', B.t, { kind: 'course', ref: 'abc', on: true });
  ok(r.data.error === 'bad_json', '코스 번호가 아님');
  r = await call('POST', '/favs', B.t, { kind: 'course', ref: '999999', on: true });
  ok(r.status === 404, '없는 코스');
  r = await call('GET', '/me', B.t);
  ok(r.data.favs.course.some(x => x.id === c1 && x.course) && r.data.favs.guide.includes('play-rain') && r.data.favs.dad.includes('national-100-dads-mohw'), 'MY 즐겨찾기 세 칸');
  ok(r.data.courses.some(x => x.id === c2) && !r.data.posts.some(p => p.cat === 'course'), 'MY 내 코스는 따로');

  // 댓글: 개인정보 막기, 점수는 남의 코스에 코스마다 1번
  r = await call('POST', '/posts/' + c1 + '/comments', B.t, { body: '연락 주세요 010 9876 5432' });
  ok(r.status === 400 && r.data.error === 'private' && r.data.what === 'phone', '코스 댓글 휴대전화 막기');
  r = await call('POST', '/posts/' + c1 + '/comments', B.t, { body: '다음 달 12월 25일에 가 볼게요' });
  ok(r.data.error === 'private' && r.data.what === 'date', '코스 댓글 날짜 막기');
  const before = await pts(B.t);
  r = await call('POST', '/posts/' + c1 + '/comments', B.t, { body: '주차 정보 고마워요. 비 오는 날 가 볼게요.' });
  ok(r.data.ok, '코스 댓글');
  ok(r.data.gained === 0 && await pts(B.t) === before, '남의 코스 댓글은 점수 없음(12-02 댓글 점수 뺌)');
  r = await call('POST', '/posts/' + c1 + '/comments', B.t, { body: '하나 더 남겨요. 다음에 또 갈게요' });
  ok(r.data.gained === 0 && await pts(B.t) === before, '같은 코스 두 번째 댓글도 점수 없음');
  await call('POST', '/posts/' + c1 + '/comments', A.t, { body: '고마워요. 즐거운 나들이 되세요' });
  ok(await pts(A.t) === 5, '내 코스에 내 댓글은 점수 없음');
  r = await call('GET', '/me', A.t);
  ok(r.data.new_list && r.data.new_list.some(c => c.post_id === c1 && c.post_cat === 'course'), 'MY 내 코스의 새 댓글(post_cat)');

  // 계급 점검(12-02 운영자 "특히 계급제도 관련해서는 더 꼼꼼히"): 10자 안 되는 댓글은 점수 없음 · 댓글 점수는 하루 3개 코스까지
  const cc = [];
  for (let i = 0; i < 3; i++) { r = await call('POST', '/courses', C.t, base({ title: '제주 코스 ' + i + ' ' + stamp, sido: 'jeju', area: '제주' })); ok(r.data.ok, '셋째 아빠 코스 ' + i); cc.push(r.data.id); }
  ok(await pts(C.t) === 3, '같은 날 코스 셋은 3점');
  r = await call('POST', '/posts/' + cc[0] + '/comments', B.t, { body: '좋아요!' });
  ok(r.data.ok && r.data.gained === 0 && await pts(B.t) === before, '10자 안 되는 댓글 점수 없음');
  r = await call('POST', '/posts/' + cc[0] + '/comments', B.t, { body: '아이가 정말 좋아했어요. 추천해요' });
  ok(r.data.gained === 0 && await pts(B.t) === before, '10자 넘는 댓글도 점수 없음');
  r = await call('POST', '/posts/' + cc[1] + '/comments', B.t, { body: '주차장이 넓어서 편했어요 정말로' });
  ok(r.data.gained === 0 && await pts(B.t) === before, '셋째 코스 댓글도 점수 없음');
  r = await call('POST', '/posts/' + cc[2] + '/comments', B.t, { body: '비 오는 날 가기 좋은 곳이네요' });
  ok(r.data.ok && r.data.gained === 0 && await pts(B.t) === before, '넷째 코스 댓글도 점수 없음');
  // 이용이 제한된 계정이 단 ☆는 세지 않는다. ☆를 끄면 빠진다
  const D = await dad('코스라', 4);
  r = await call('POST', '/favs', D.t, { kind: 'course', ref: String(c1), on: true });
  ok(r.data.n === 3 && await pts(A.t) === 7, '다른 아빠 ☆ 하나 더 2점');
  localSql('UPDATE users SET blocked = 1 WHERE id = ' + D.id);
  ok(await pts(A.t) === 5, '이용이 제한된 계정의 ☆는 점수에서 빠짐');
  localSql('UPDATE users SET blocked = 0 WHERE id = ' + D.id);
  ok(await pts(A.t) === 7, '제한을 풀면 다시 셈');
  r = await call('POST', '/favs', D.t, { kind: 'course', ref: String(c1), on: false });
  ok(r.data.on === false && r.data.n === 2 && await pts(A.t) === 5, '☆를 끄면 2점 빠짐');

  // 지우기: 댓글 없는 코스
  r = await call('DELETE', '/posts/' + c3, A.t);
  ok(r.data.ok, '댓글 없는 코스 지우기');
  r = await call('GET', '/posts/' + c3, B.t);
  ok(r.status === 404, '지운 코스는 없음');
  ok(await pts(A.t) === 5, '같은 날 다른 코스가 남아 있어 3점 그대로');

  // 차단: 차단한 아빠의 코스는 목록 · 지역 수에서 빠진다
  const regC = (await call('GET', '/courses/regions', C.t)).data.regions.gyeonggi;
  r = await call('POST', '/blocks', C.t, { user_id: A.id });
  ok(r.data.ok, '차단(12-03 다시 켬)');
  r = await call('GET', '/courses/regions', C.t);
  ok(r.data.regions.gyeonggi < regC, '차단한 아빠의 코스는 지역 수에서 빠짐');
  r = await call('GET', '/courses?limit=50', C.t);
  ok(!r.data.courses.some(c => c.uid === A.id), '차단한 아빠의 코스는 목록에서 빠짐');
  await call('DELETE', '/blocks/' + A.id, C.t);
  // 장소 찾기(12-03 카카오 로컬): 로그인 필요 · 두 글자 이상 · 열쇠가 없거나 카카오가 안 되면 place_off / place_bad
  r = await call('GET', '/places?q=' + encodeURIComponent('박물관'), null);
  ok(r.status === 401, '장소 찾기는 로그인 필요');
  r = await call('GET', '/places?q=a', C.t);
  ok(r.data.error === 'place_short', '한 글자는 거절');
  r = await call('GET', '/places?q=' + encodeURIComponent('어린이 박물관'), C.t);
  ok(r.data.ok ? r.data.places.every(p => p.name && !/</.test(p.name) && p.link.startsWith('https://place.map.kakao.com/')) : ['place_off', 'place_bad'].includes(r.data.error), '장소 찾기 결과 꼴(또는 꺼짐)');
  r = await call('GET', '/courses/regions', C.t);
  ok((r.data.regions.gyeonggi || 0) === regC, '지역 수 그대로');

  // 코스는 남의 댓글이 달려도 글쓴이가 지운다(12-02, 질문은 has_answers로 막힘). 그 코스의 점수 · ☆도 빠진다
  const bBefore = await pts(B.t);
  r = await call('DELETE', '/posts/' + c1, B.t);
  ok(r.status === 403, '남의 코스는 못 지움');
  r = await call('DELETE', '/posts/' + c1, A.t);
  ok(r.data.ok, '남의 댓글이 달린 내 코스 지우기');
  ok(await pts(A.t) === 0, '지운 코스의 코스 · ☆ 점수 빠짐');
  ok(await pts(B.t) === bBefore, '지운 코스의 댓글이 빠져도 오늘 다른 코스 댓글이 하루 3개 안에서 셈');
  r = await call('GET', '/me', B.t);
  ok(!r.data.favs.course.some(x => x.id === c1), '지운 코스는 즐겨찾기에서도 빠짐');
  r = await call('PUT', '/courses/' + c1, A.t, base());
  ok(r.status === 404, '지운 코스는 못 고침');

  console.log('코스 시험 통과 ' + n + '건');
} finally { mock.server.close(); }
