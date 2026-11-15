// 가이드 카드뉴스 2판(11-15 운영자 "카드뉴스 답게 제대로 시각화 … 한장에 하나씩 정보가 들어가도록").
// 글마다 specs/<id>.js(장마다 꼴과 짧은 글, 사실은 guide-data.js 그 글에서만)를 v2.html 틀로 그린다.
// 쓰기: node tools/cards/build_v2.cjs [글id …] [--out <폴더>]  기본은 public/cards(그리고 public/card-data.js를 고침)
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require('C:/Users/user/Desktop/claude/tools/playwright/node_modules/playwright-core');
const ROOT = path.join(__dirname, '..', '..'), TMP = path.join(__dirname, 'tmp');
global.window = global; require(path.join(ROOT, 'public', 'guide-data.js'));
const G = window.YK_GUIDES, CAT = Object.fromEntries(G.cats.map(c => [c.key, c.name]));
const args = process.argv.slice(2), oi = args.indexOf('--out');
const OUT = oi >= 0 ? path.resolve(args[oi + 1]) : path.join(ROOT, 'public', 'cards');
const only = args.filter((a, i) => !a.startsWith('--') && !(oi >= 0 && i === oi + 1));
(async () => {
  fs.mkdirSync(TMP, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  const dataFile = path.join(ROOT, 'public', 'card-data.js');
  let DATA = {}; try { require(dataFile); DATA = window.YK_CARDS || {}; } catch (e) {}
  const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.goto('file:///' + path.join(__dirname, 'v2.html').replace(/\\/g, '/'));
  await p.evaluate(() => document.fonts.ready);
  const ids = fs.readdirSync(path.join(__dirname, 'specs')).map(f => f.replace(/\.js$/, '')).filter(id => !only.length || only.includes(id));
  for (const id of ids) {
    const g = G.items.find(x => x.id === id); if (!g) { console.log('글 없음', id); continue; }
    const cards = require(path.join(__dirname, 'specs', id + '.js'));
    const r = await p.evaluate(A => build(A), { cat: '아빠 가이드 · ' + (CAT[g.cat] || ''), cards });
    await p.evaluate(() => document.fonts.ready);
    for (let i = 0; i < r.n; i++) {
      await p.evaluate(k => { document.querySelectorAll('section').forEach((s, j) => s.style.display = j === k ? '' : 'none'); window.scrollTo(0, 0); }, i);
      await p.screenshot({ path: path.join(TMP, `${id}-${i + 1}.png`), clip: { x: 0, y: 0, width: 1080, height: 1350 } });
    }
    for (const f of fs.readdirSync(OUT)) if (new RegExp('^' + id + '-\\d+\\.(webp|png)$').test(f)) fs.unlinkSync(path.join(OUT, f));
    DATA[id] = { n: r.n, alt: r.alts };
    console.log(id, r.n, r.over.length ? '넘침 ' + r.over.join(',') : '');
  }
  await b.close();
  execFileSync('python', ['-X', 'utf8', path.join(__dirname, 'to_webp.py'), TMP, OUT], { stdio: 'inherit' });
  if (oi < 0) fs.writeFileSync(dataFile, '// 가이드 카드뉴스 목록(tools/cards/build_v2.cjs가 만듦). 글 id → 장 수 · 장마다 글자(화면 읽기용)\nwindow.YK_CARDS = ' + JSON.stringify(DATA) + ';\n');
})();
