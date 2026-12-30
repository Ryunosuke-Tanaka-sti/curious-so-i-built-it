// 月だと、空気は逃げる？
// 星をまるごと見ています。その高さで「逃げられる速さ」を超えた分子は、赤くなって帰ってきません。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const WORLDS = {            // gm：重力の強さ（m3/秒2）　size：半径（m）
  地球: { gm: 3.986e14, size: 6371e3, ink: [70, 255, 140] },
  月: { gm: 4.903e12, size: 1737.4e3, ink: [200, 205, 215] },
};
const GASES = {             // 分子1個の重さ（水素原子がだいたい1）
  窒素: { weight: 28, ink: "#7dbbff" },
  ヘリウム: { weight: 4, ink: "#ffb3e6" },
  水素: { weight: 2, ink: "#8dffe0" },
};
const COUNT = 600;          // 描く分子の数
const warm = 15;            // 温度（℃）
// ------------------------------------------

const PAPER = "#fcfbf6";
const INK = "#26345c";
const NIGHT = "#071018";
const LIGHT = "#eaf2ff";
const RED = "#ff6a4d";
const GOLD = "#ffe27a";
const TICK = 1 / 120;       // 計算のきざみ（画面の秒）
const TURN = 2 * Math.PI;

let world = "地球", gas = "水素";
let mols = [], gone = 0;    // 飛んでいる分子と、逃げた数
let half = 6000, rest = 0, sinceSort = 9;
let worldButtons, gasButtons;
let wide = 0, tall = 0, ball = 0;   // 絵の枠の横幅と高さ、星の半径

// 主役はここ：温度が高いほど、分子が軽いほど、速く飛ぶ
function push1() {          // 1つの向きの速さのばらつき（m/秒）
  return Math.sqrt(1.380649e-23 * (warm + 273.15) / (GASES[gas].weight * 1.66054e-27));
}
function meanSpeed() { return push1() * Math.sqrt(8 / Math.PI); }
function pull() { return WORLDS[world].gm / WORLDS[world].size ** 2; }        // 地面での重力
function runaway() { return Math.sqrt(2 * WORLDS[world].gm / WORLDS[world].size); }  // 逃げられる速さ
function spread() { return push1() ** 2 / pull(); }     // 空気の広がる高さの目安（m）
function fast() { return spread() > 200e3 ? 120 : 30; } // 早送り。画面の1秒が本当の何秒か

function bell() { return randomGaussian(); }
// 地面に着いた分子は、地面の温度に合った速さで、でたらめな向きに跳ね返る
function bounce(m) {
  m.r = WORLDS[world].size;
  m.up = push1() * Math.sqrt(-2 * Math.log(1 - Math.random()));
  m.side = push1() * Math.hypot(bell(), bell()) * (Math.random() < 0.5 ? -1 : 1);
}
function scatter(m) {       // 落ちついたときの高さと速さで置く
  m.r = WORLDS[world].size + Math.min(-Math.log(1 - Math.random()) * spread(), WORLDS[world].size);
  m.up = push1() * bell();
  m.side = push1() * Math.hypot(bell(), bell()) * (Math.random() < 0.5 ? -1 : 1);
  return m;
}
function newMol() { return scatter({ a: Math.random() * TURN, free: false }); }
function fillUp() {         // 逃げたぶんを入れなおす
  mols = mols.filter((m) => !m.free);
  while (mols.length < COUNT) mols.push(newMol());
  gone = 0;
}

function setup() {
  const canvas = makeStage("月だと、|空気は逃げる？", "同じ星のボタンをもう一度押すと、はじめから。",
    "分子の速さ、重力、高さは、本当の値で計算しています。" +
    "ただし、分子どうしはぶつからないことにしました。本当は、地面の近くだと1万分の1mmほど進むと次の分子とぶつかるので、1個がこんなに長くは飛びません。高さごとの濃さは、ぶつからなくても同じ形になります。" +
    "温度は15℃で、どの高さでも同じにし、分子の数は減らし、点は大きく描いています。地球と月は同じ大きさに描きました。" +
    "本当の地球でも、水素とヘリウムは、ずっと高い所から少しずつ宇宙へ逃げています。このデモには、そのしくみは入っていません。",
    346);
  canvas.elt.setAttribute("aria-label", "星をまるごと見た絵。まわりを飛ぶ分子と、逃げていく赤い分子");
  textFont("sans-serif");
  fillUp();
  addPicks();
  showMessage();
  windowResized();          // 中身がそろったので、もう一度高さを合わせる
}
// このデモだけの部品：星と気体を選ぶボタン
function addPicks() {
  const style = document.createElement("style"), row = document.createElement("div");
  style.textContent = `
.stage .slide{display:none}
.stage .pick{display:flex;gap:.5em}.stage .pick button{flex:1;height:44px}
.tall .pick{order:3;margin-top:8px}.tall .lead{margin-top:10px}
.wide .pick{position:absolute;left:28em;width:15.125em;top:7.6em}.wide .pick button{height:2.9em;min-height:0;font-size:.875em;padding:0}
.wide .push{top:3.9em}.wide .lead{top:11.2em}.wide .detail{top:17.6em}`;
  document.head.append(style);
  row.className = "pick";
  stage.el.box.append(row);
  const pick = (name, action) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = action;
    row.append(b);
    return b;
  };
  worldButtons = Object.keys(WORLDS).map((name) => stageButton(name, () => change(name, gas)));
  gasButtons = Object.keys(GASES).map((name) => pick(name, () => change(world, name)));
}

function change(newWorld, newGas) {
  if (newWorld === world && newGas === gas) {      // 同じボタンなら、はじめから
    mols = [];
    return fillUp();
  }
  const oldSize = WORLDS[world].size, old = push1();
  world = newWorld;
  gas = newGas;
  const k = push1() / old, size = WORLDS[world].size;
  mols = mols.filter((m) => !m.free);
  for (const m of mols) {
    const h = m.r - oldSize;
    m.r = size + h;
    m.up *= k;
    m.side *= k;
    if (h > Math.max(100e3, 3 * spread())) scatter(m);   // 高すぎる分子は置きなおす
  }
  fillUp();
}
function step() {
  const dt = TICK * fast(), { gm, size } = WORLDS[world];
  for (const m of mols) {
    const spin = m.r * m.side;               // 横向きの勢い（回っても変わらない）
    const force = () => spin * spin / m.r ** 3 - gm / m.r ** 2;
    m.up += force() * dt / 2;
    m.r += m.up * dt;
    m.up += force() * dt / 2;
    m.side = spin / m.r;
    m.a += m.side / m.r * dt;
    if (m.r <= size) bounce(m);
    // その高さで「逃げられる速さ」を超えたら、もう帰ってこない
    if (!m.free && m.up > 0 && (m.up ** 2 + m.side ** 2) / 2 > gm / m.r) { m.free = true; gone++; }
  }
}

function draw() {
  wide = stage.frame;
  tall = stage.view;
  ball = stage.wide ? 66 : 56;
  const seconds = min(deltaTime / 1000, 0.1);
  rest += seconds;
  while (rest >= TICK) { step(); rest -= TICK; }
  mols = mols.filter((m) => !(m.free && m.r > WORLDS[world].size * 14));

  sinceSort += seconds;
  if (sinceSort > 0.2) {                     // 半分の分子がいる高さを、数えて出す
    sinceSort = 0;
    const h = mols.filter((m) => !m.free).map((m) => m.r - WORLDS[world].size).sort((a, b) => a - b);
    const now = h.length ? h[h.length >> 1] : 0;
    half = half + (now - half) * 0.25;
  }
  clear();                  // 枠の外は透明。右のボタンが透けて見える
  scale(stage.k);
  noStroke();
  fill(NIGHT);
  rect(0, 0, wide, stage.view);
  drawWhole();
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, wide - 4, stage.view - 4);
  drawRunaways();
  drawNumbers();
  showMessage();
}

// ---- 言葉 ----
function kilo(m) {
  const k = m / 1000;
  return (k < 10 ? k.toFixed(1) : k < 100 ? Math.round(k) : (Math.round(k / 10) * 10).toLocaleString()) + "km";
}
function showMessage() {
  const v = meanSpeed(), ease = (runaway() / push1()) ** 2 / 2;   // 小さいほど逃げやすい
  const out = (runaway() / 1000).toFixed(1);
  let words, more;
  if (ease < 6) {
    words = gas + "は、目の前で逃げていく";
    more = `${world}から逃げられる速さは、秒速${out}km。それを超えた赤い分子は、もう帰ってこない`;
  } else if (ease < 14) {
    words = "たまに、速すぎる分子が逃げる";
    more = `ほとんどは落ちてくるけど、秒速${out}kmを超えた赤い分子は帰ってこない`;
  } else if (world === "月") {
    words = "月だと、地球の約6倍の高さまで広がる";
    more = `でも、すぐには逃げない。平均で秒速${Math.round(v)}m、逃げるには秒速${out}kmいる。月の空気が無くなったのは、ずっと長い時間の話`;
  } else if (gas !== "窒素") {
    words = "地球だと、" + gas + "でも逃げない";
    more = `平均で秒速${(v / 1000).toFixed(1)}km。地球から逃げられる秒速${out}kmには届かない。じゃあ、月だと？`;
  } else {
    words = "地球の空気は、こんなに薄い";
    more = `平均で秒速${Math.round(v)}m。逃げられる秒速${out}kmには、まるで届かない`;
  }
  stageSay(words, more);
  Object.keys(WORLDS).forEach((k, i) => worldButtons[i].setAttribute("aria-pressed", k === world));
  Object.keys(GASES).forEach((k, i) => gasButtons[i].setAttribute("aria-pressed", k === gas));
}

// ---- 絵：星をまるごと ----
function middle() { return [wide / 2, tall / 2 + 14]; }
function where(m) {
  const [cx, cy] = middle(), far = m.r / WORLDS[world].size * ball;
  return [cx + Math.cos(m.a) * far, cy - Math.sin(m.a) * far];
}
function drawWhole() {
  const [cx, cy] = middle(), ink = WORLDS[world].ink;
  noStroke();
  fill(GASES[gas].ink);
  for (const m of mols) {
    const [x, y] = where(m);
    if (!m.free && x > 0 && x < wide && y > 0 && y < tall) circle(x, y, 2.6);
  }
  fill("#0b2230");
  stroke(ink);
  strokeWeight(1.5);
  circle(cx, cy, ball * 2);
  noFill();
  stroke(ink[0], ink[1], ink[2], 90);
  strokeWeight(1);
  for (const w of [0.4, 0.8]) ellipse(cx, cy, ball * 2 * w, ball * 2);
  for (const h of [-0.5, 0, 0.5]) {
    const w = Math.sqrt(1 - h * h) * ball;
    line(cx - w, cy + h * ball, cx + w, cy + h * ball);
  }
}
// 小ネタ：逃げた分子は、絵の枠もこえて、ボタンの上へ出ていく
function drawRunaways() {
  noStroke();
  fill(RED);
  for (const m of mols) if (m.free) circle(...where(m), 3.8);
}
function drawNumbers() {     // 分子に隠れないように、最後に書く
  label(world + "と、" + gas, 8, 16, LIGHT, 14, LEFT);
  label("早送り 1秒＝" + (fast() < 60 ? fast() + "秒" : fast() / 60 + "分"), wide - 8, 16, LIGHT, 12, RIGHT);
  label("分子どうしは、ぶつからない設定", wide - 8, 36, LIGHT, 12, RIGHT);
  label("半分はこれより下", 8, tall - 42, LIGHT, 12, LEFT);
  label(kilo(half), 8, tall - 20, LIGHT, 17, LEFT);
  label("逃げた分子", wide - 8, tall - 42, LIGHT, 12, RIGHT);
  label(gone + " / " + COUNT, wide - 8, tall - 20, gone ? RED : LIGHT, 17, RIGHT);
}

function label(words, x, y, ink, size, side) {
  noStroke();
  textSize(size);
  textAlign(side, CENTER);
  const w = textWidth(words) + 8, left = side === LEFT ? x - 4 : side === RIGHT ? x - w + 4 : x - w / 2;
  fill(7, 16, 24, 190);
  rect(left, y - size * 0.75, w, size * 1.5, 3);
  fill(ink);
  text(words, x, y);
}

// ---- 共通の形：ブログに埋め込めるデモの枠（toolkit/stage.js） ----
// 広い所（幅640以上）：全体が16:9。左に絵、右に題・スライダー・結果の一言・ボタン・説明
// 狭い所（スマホ）　：上から、題・絵・ボタン・スライダー・結果の一言・説明
// 絵のキャンバスは枠より広くて透明。枠の外（ボタンの上など）にも描けて、ボタンはそのまま押せる
// 絵は stage.k 倍に拡大してから描く。中では、広い所はいつも 700×393.75 だと思って座標を決めてよい
const STAGE = {
  w: 700, h: 393.75,      // 広い所の全体（16:9）
  frame: 434,             // そのうち、左の絵の横幅
  shelf: 191,             // 右のボタンの上の辺の高さ。絵の地面をここにそろえると、ボタンの上に立てる
  most: 960,              // これより大きくはしない
  turn: 640,              // これより狭いと、縦に積む
  out: 24,                // 縦に積むとき、絵の下にはみ出して描ける高さ
  gap: 10,                // 縦に積むとき、絵とボタンの間
};
const stage = { wide: true, k: 1, frame: 0, view: 0, el: {} };

// phoneView：縦に積むときの、絵の高さ
function makeStage(title, foot, note, phoneView) {
  document.documentElement.style.colorScheme = "light";
  document.body.style.cssText = "margin:0;background:" + PAPER + ";color:" + INK + ";font-family:sans-serif";
  const style = document.createElement("style");
  style.textContent = `
.stage{position:relative;margin:0 auto;line-height:1.4;box-sizing:border-box}
.stage *{box-sizing:border-box}
.stage canvas{position:absolute;left:0;top:0;pointer-events:none;z-index:2;display:block}
.stage h1 span{display:inline-block}.stage .lead,.stage .detail{word-break:auto-phrase;text-wrap:pretty}
.stage h1{margin:0;font-size:1.0625em;line-height:1.35}
.stage button{font:inherit;color:${INK};background:transparent;border:1.5px solid ${INK};border-radius:4px;cursor:pointer;touch-action:manipulation;padding:0 4px}
.stage button[aria-pressed=true]{background:${INK};color:#fff}
.stage button:focus-visible,.stage input:focus-visible{outline:3px solid #3f7bff;outline-offset:2px}
.stage .push{display:flex;gap:.5em}.stage .push button{flex:1;height:3em;min-height:44px}
.stage .ask{position:absolute;z-index:3;right:0;top:0;width:2em;height:2em;border-radius:50%}
.stage .lead{font-weight:bold}
.stage .foot{border-top:1.5px solid ${INK};font-size:.8125em;padding-top:.4em}
.stage .note{font-size:.8125em;line-height:1.5}
.stage .note.over{position:absolute;z-index:4;right:0;bottom:0;max-height:100%;overflow:auto;background:${PAPER};border:1.5px solid ${INK};padding:.8em}
.stage .note summary{cursor:pointer;min-height:44px;line-height:44px}.stage .note.over summary{display:none}
.stage .note button{display:none;width:100%;min-height:44px;margin-top:.6em}.stage .note.over button{display:block}
.stage .slide{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between}
.stage input[type=range]{margin:0;height:40px;min-width:0}
.tall{display:flex;flex-direction:column;padding:10px 12px}
.tall .head{order:1;position:relative;min-height:2em;padding-right:2.4em;margin-bottom:6px}
.tall .view{order:2;position:relative}
.tall .push{order:3;margin-top:${STAGE.gap}px}.tall .slide{order:4}
.tall .slide input{flex:1;margin:0 8px}.tall .slide output{font-weight:bold;width:4.8em;text-align:right}
.tall .lead{order:5}.tall .detail{order:6;min-height:4.2em}.tall .foot{order:7}.tall .note{order:8}
.wide .head,.wide .slide,.wide .lead,.wide .push,.wide .detail,.wide .foot{position:absolute;left:28em;width:15.125em}
.wide .head{top:.6em;padding-right:2.4em}
.wide .slide{top:3.8em}.wide .slide output{font-weight:bold}.wide .slide input{order:3;width:100%;height:2.4em}
.wide .lead{top:7.9em;height:3.8em;display:flex;align-items:flex-end;line-height:1.35}
.wide .push{top:${STAGE.shelf / 16}em}.wide .detail{top:15.5em;font-size:.875em;left:32em;width:17.28em;top:17.6em}
.wide .foot{left:34.46em;width:18.6em;bottom:.5em}
.wide .note{position:absolute;top:100%;left:0;right:0;padding:0 1em}
.wide .note.over{top:auto;left:33.4em}`;
  document.head.append(style);
  const box = document.createElement("div");
  const add = (name, tag = "div") => {
    const e = document.createElement(tag);
    e.className = name;
    box.append(e);
    return stage.el[name] = e;
  };
  for (const name of ["head", "view", "slide", "lead", "push", "detail", "foot", "note"]) add(name);
  const el = stage.el;
  el.box = box;
  const h1 = document.createElement("h1");
  for (const part of title.split("|")) {   // 「|」の所でだけ、行を分けてよい
    const span = document.createElement("span");
    span.textContent = part;
    h1.append(span, document.createElement("wbr"));
  }
  const ask = document.createElement("button"), close = document.createElement("button");
  ask.className = "ask";
  ask.textContent = "？";
  ask.setAttribute("aria-label", "仮の値と、省いたこと");
  el.ask = ask;
  el.head.append(h1, ask);
  el.foot.textContent = foot;
  // 注意書きは1行に畳んでおき、押すと開く
  const fold = document.createElement("details"), line = document.createElement("summary"), words = document.createElement("div");
  line.textContent = "仮の値と、省いたこと";
  words.textContent = note;
  fold.append(line, words);
  el.note.append(fold);
  el.fold = fold;
  close.textContent = "閉じる";
  el.note.append(close);
  ask.onclick = () => { el.note.hidden = false; close.focus(); };
  close.onclick = () => { el.note.hidden = true; ask.focus(); };
  el.lead.setAttribute("aria-live", "polite");
  document.body.append(box);
  stage.phoneView = phoneView;
  const size = fitStage();
  const canvas = createCanvas(...size);
  el.view.append(canvas.elt);
  canvas.elt.setAttribute("role", "img");
  return canvas;
}
// 幅に合わせて並べ直し、キャンバスの大きさを返す
function fitStage() {
  const room = document.documentElement.clientWidth, el = stage.el;
  stage.wide = room >= STAGE.turn;
  el.box.className = "stage " + (stage.wide ? "wide" : "tall");
  const w = stage.wide ? Math.min(room, STAGE.most) : room;
  stage.k = stage.wide ? w / STAGE.w : 1;
  stage.frame = stage.wide ? STAGE.frame : w - 24;
  stage.view = stage.wide ? STAGE.h : stage.phoneView;
  el.box.style.width = w + "px";
  el.box.style.height = stage.wide ? Math.floor(STAGE.h * stage.k) + "px" : "auto";
  el.box.style.fontSize = 16 * stage.k + "px";
  el.view.style.height = stage.wide ? "0" : stage.view + "px";
  // 注意書きは、下に1行ぶんの高さがあれば畳んで置き、なければ「？」で開く
  const opened = el.fold.open && !el.note.classList.contains("over");
  el.fold.open = false;
  el.note.className = "note";
  el.note.hidden = false;
  const below = el.box.getBoundingClientRect().top + scrollY + (stage.wide ? el.box.offsetHeight + el.note.offsetHeight : el.box.offsetHeight);
  const fits = below <= innerHeight;
  el.note.classList.toggle("over", !fits);
  el.note.hidden = !fits;
  el.fold.open = !fits || opened;
  el.ask.style.display = fits ? "none" : "";
  return stage.wide ? [w, Math.floor(STAGE.h * stage.k)] : [stage.frame, stage.view + STAGE.out];
}
function windowResized() { resizeCanvas(...fitStage()); }
// ボタンとスライダー
function stageButton(name, action) {
  const b = document.createElement("button");
  b.textContent = name;
  b.onclick = action;   // キーボードでも押せるように click で受ける
  stage.el.push.append(b);
  return b;
}
function stageSlider(name, from, to, now, by, say, action) {
  const tag = document.createElement("label"), s = document.createElement("input"), out = document.createElement("output");
  tag.textContent = name;
  tag.htmlFor = s.id = "s-main";
  Object.assign(s, { type: "range", min: from, max: to, step: by });
  s.value = now;
  out.textContent = say(now);
  s.oninput = () => { out.textContent = say(Number(s.value)); action(Number(s.value)); };
  stage.el.slide.append(tag, s, out);
  return s;
}
function stageSay(lead, detail) {
  if (stage.el.lead.textContent !== lead) stage.el.lead.textContent = lead;
  if (stage.el.detail.textContent !== detail) stage.el.detail.textContent = detail;
}
