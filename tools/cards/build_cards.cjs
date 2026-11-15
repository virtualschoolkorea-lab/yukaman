// 가이드 글을 카드뉴스로(11-15 운영자 "육아맨 내용 전부다 카드뉴스화"). 글(guide-data.js)의 문장을 그대로 카드에 나눠 담는다.
// 쓰기: node tools/cards/build_cards.cjs [글id …]  → public/cards/<id>-N.webp + public/card-data.js
// gear-car는 손으로 만든 카드(guide-data.js의 cards)라 건너뛴다.
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require('C:/Users/user/Desktop/claude/tools/playwright/node_modules/playwright-core');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'public', 'cards'), TMP = path.join(__dirname, 'tmp');
global.window = global; require(path.join(ROOT, 'public', 'guide-data.js'));
const G = window.YK_GUIDES, CAT = Object.fromEntries(G.cats.map(c => [c.key, c.name]));
const only = process.argv.slice(2);
(async () => {
  fs.mkdirSync(TMP, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  const dataFile = path.join(ROOT, 'public', 'card-data.js');
  let DATA = {}; try { global.window.YK_CARDS = undefined; require(dataFile); DATA = window.YK_CARDS || {}; } catch (e) {}
  const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.goto('file:///' + path.join(__dirname, 'card.html').replace(/\\/g, '/'));
  await p.evaluate(() => document.fonts.ready);
  for (const g of G.items) {
    if (g.cards) continue;
    if (only.length && !only.includes(g.id)) continue;
    const r = await p.evaluate(A => build(A), { title: g.title, sub: g.sub, cat: '아빠 가이드 · ' + (CAT[g.cat] || ''), points: g.points, body: g.body });
    await p.evaluate(() => document.fonts.ready);
    // 한 장씩만 보이게 하고 화면 맨 위를 찍는다(긴 쪽을 내려 찍으면 회색 빈칸이 끼는 일이 있었다)
    for (let i = 0; i < r.n; i++) {
      await p.evaluate(k => { document.querySelectorAll('section').forEach((s, j) => s.style.display = j === k ? '' : 'none'); window.scrollTo(0, 0); }, i);
      await p.screenshot({ path: path.join(TMP, `${g.id}-${i + 1}.png`), clip: { x: 0, y: 0, width: 1080, height: 1350 } });
    }
    for (const f of fs.readdirSync(OUT)) if (f.startsWith(g.id + '-') && /^\d+\.webp$/.test(f.slice(g.id.length + 1))) fs.unlinkSync(path.join(OUT, f));
    DATA[g.id] = { n: r.n, alt: r.alts };
    console.log(g.id, r.n, r.over ? 'OVER ' + r.over : '');
  }
  await b.close();
  execFileSync('python', ['-X', 'utf8', path.join(__dirname, 'to_webp.py'), TMP, OUT], { stdio: 'inherit' });
  fs.writeFileSync(dataFile, '// 가이드 카드뉴스 목록(tools/cards/build_cards.cjs가 만듦). 글 id → 장 수 · 장마다 글자(화면 읽기용)\nwindow.YK_CARDS = ' + JSON.stringify(DATA) + ';\n');
})();
