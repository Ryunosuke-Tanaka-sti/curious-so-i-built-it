// 棒に巻いて書いて、ほどくと、暗号になる
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
// [棒に書く文, 読み]。文は30文字
const MESSAGES = [
  ["こんやれいじとけいだいのうえにひとりでこいかさをわすれるなよ", "「今夜0時、時計台の上に一人で来い。傘を忘れるなよ」"],
  ["たからのちずはだいどころのいちばんしたのひきだしにかくしたよ", "「宝の地図は、台所の一番下の引き出しに隠したよ」"],
];
const THICKS = [3, 5, 6, 10];   // 選べる太さ（1周に何文字か）。30を割り切れる数
const WRITE = 3.6;       // 書くのにかける秒数（演出の値）
const WIND = 2.6;        // ほどく、巻くのにかける秒数（演出の値）
// ------------------------------------------

const PAPER = "#fcfbf6";
const INK = "#26345c";
const LIGHT = "#eaf2ff";
const TAPE = [226, 188, 138];        // 革ひも
const DARK = "#2b1a12";
const GOLD = "#ffe27a";
const PHONE_VIEW = 334;
const TALL = 34, WIDE = 27;      // ひもの1文字ぶんの長さと、ひもの幅

let turn = 0, pick = 1, thick, strip, order, size;
let written = 0;         // 何文字書いたか
let wound = 0;           // 何文字ぶん巻いてあるか
let goal = 0;            // 巻く向かう先。size なら巻く、0ならほどく
let again = false;       // 一度ほどいて、巻き直したか
let spin = 0, calm = false, action;

// 主役はここ：横に書いた文を、棒を1周する順に読むと、ひもの並びになる
function wrapUp() {
  const text = [...MESSAGES[turn][0]];
  size = text.length;
  thick = THICKS[pick];
  const across = size / thick;            // 横に並ぶ字の数
  order = text.map((_, i) => (i % thick) * across + Math.floor(i / thick));
  strip = order.map((o) => text[o]);
  wound = goal = size;
  written = calm ? size : 0;
  again = false;
}

function setup() {
  const canvas = makeStage("棒に巻いて書いて、|ほどくと暗号になる",
    "同じ太さの棒を持っている相手なら、巻くだけで読める。",
    "見やすいように、棒の太さに合わせて絵を拡大しています。書く速さと、巻く速さは演出です。" +
    "この形の暗号は「スキュタレー」と呼ばれ、古代ギリシャのものとして知られていますが、本当に暗号に使われたかは議論があります。",
    PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", "棒に巻いた革ひもに文を書いて、ほどく絵");
  textFont("sans-serif");
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  stageSlider("棒の太さ", 0, THICKS.length - 1, pick, 1, (v) => `1周${THICKS[v]}字`, (v) => { pick = v; wrapUp(); });
  action = stageButton("ほどく", () => {
    written = size;
    goal = goal ? 0 : size;
    if (goal) again = true;
    if (calm) wound = goal;
  });
  stageButton("別の文", () => { turn = (turn + 1) % MESSAGES.length; wrapUp(); });
  wrapUp();
  windowResized();
}

function draw() {
  const seconds = Math.min(deltaTime / 1000, 0.05);
  const writing = written < size;
  if (writing) {                          // 書いている行が、いつも手前に来るように回す
    written = Math.min(size, written + seconds * size / WRITE);
    spin = -(written / (size / thick) - 0.5) / thick * TWO_PI;
  } else if (wound !== goal) {
    const step = seconds * size / WIND;
    wound = goal > wound ? Math.min(goal, wound + step) : Math.max(goal, wound - step);
    spin = -wound / thick * TWO_PI;
  } else if (wound && !calm) spin -= seconds * TWO_PI / 9;
  const label = goal ? "ほどく" : "棒に巻く";
  if (action.textContent !== label) action.textContent = label;

  clear();
  scale(stage.k);
  noStroke();
  const glow = drawingContext.createRadialGradient(stage.frame / 2, stage.view / 2, 10, stage.frame / 2, stage.view / 2, stage.frame * 0.62);
  glow.addColorStop(0, "#5a3a22");
  glow.addColorStop(1, "#140d0c");
  drawingContext.fillStyle = glow;        // 机の上のランプのあかり
  drawingContext.fillRect(0, 0, stage.frame, stage.view);
  drawRod();
  drawStrip();
  if (wound === size) drawLines();
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);
  const read = MESSAGES[turn][1];
  if (writing) stageSay("棒に巻いたまま、横に書く", read);
  else if (wound !== goal) stageSay(goal ? "同じ太さの棒に、巻くと……" : "棒から、ほどくと……", "");
  else if (wound) stageSay(again ? "また、読めた" : "書けた。ほどいてみる？", read);
  else stageSay("文字が、ばらばらになった", "太さを変えると、ばらばらになり方も変わる");
}

// ---- 上：ほどけた分のひも ----
function drawStrip() {
  if (wound >= size) return;
  const step = (stage.frame - 24) / size, from = Math.ceil(wound);
  fill(20, 13, 12, 215);
  rect(0, 0, stage.frame, 52);
  textAlign(LEFT, CENTER);
  textSize(12);
  fill(LIGHT);
  text("ほどいた革ひも", 12, 16);
  fill(...TAPE);
  rect(12 + from * step, 28, (size - from) * step, step * 1.7);
  textAlign(CENTER, CENTER);
  textSize(step * 0.95);
  fill(DARK);
  strip.forEach((c, i) => { if (i >= from) text(c, 12 + (i + 0.5) * step, 28 + step * 0.87); });
}

// ---- 真ん中：棒に巻いたひも ----
function drawRod() {
  const top = 58, low = stage.view - 78, middle = (top + low) / 2;
  const long = size / thick * WIDE + WIDE;                      // 巻いた所の長さ
  const round = thick * TALL / TWO_PI;                          // 棒の半径
  const zoom = Math.min((stage.frame - 36) / long, (low - top) / 2 / round * 0.94);
  const R = round * zoom, wide = WIDE * zoom, left = stage.frame / 2 - (size - 1) / thick * wide / 2;
  const angle = (t) => t / thick * TWO_PI + spin;
  const at = (t, u) => [left + t / thick * wide + u * wide, middle + R * Math.sin(angle(t))];

  for (let i = 0; i < 12; i++) {                                // 棒。真ん中ほど明るい
    const a = Math.sin(-HALF_PI + PI * i / 12), b = Math.sin(-HALF_PI + PI * (i + 1) / 12);
    const bright = 0.45 + 0.55 * Math.cos(-HALF_PI + PI * (i + 0.5) / 12);
    noStroke();
    fill(118 * bright, 70 * bright, 44 * bright);
    rect(0, middle + R * a, stage.frame, R * (b - a) + 0.6);
  }
  const PARTS = 6;
  strip.forEach((c, i) => {                                     // ひも。手前に見えている所だけ描く
    for (let j = 0; j < PARTS; j++) {
      const a = i - 0.5 + j / PARTS, b = a + 1 / PARTS, front = Math.cos(angle((a + b) / 2));
      if (front <= 0 || (b > wound && wound < size)) continue;
      const bright = 0.5 + 0.5 * front, tone = TAPE.map((v) => v * bright);
      const [p, q, r, s] = [at(a, -0.5), at(a, 0.5), at(b, 0.5), at(b, -0.5)];
      stroke(...tone);
      strokeWeight(0.7);
      fill(...tone);
      quad(...p, ...q, ...r, ...s);
      stroke(90, 74, 50, 200);
      strokeWeight(1);
      line(...p, ...s);
      line(...q, ...r);
    }
  });
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(Math.min(wide, TALL * zoom) * 0.8);
  if (wound < size) drawLoose(left + wound / thick * wide, middle, wide, TALL * zoom);
  let pen;
  strip.forEach((c, i) => {
    const front = Math.cos(angle(i));
    if (front <= 0.12 || (i + 0.5 > wound && wound < size) || order[i] >= written) return;
    const [x, y] = at(i, 0);
    push();
    translate(x, y);
    scale(1, front);
    fill(wound === size ? "#a3160c" : DARK);
    text(c, 0, 0);
    pop();
    if (order[i] === Math.ceil(written) - 1) pen = [x + wide * 0.3, y + TALL * zoom * 0.3];
  });
  if (written < size && pen) drawPen(...pen);
}

function drawPen(x, y) {
  push();
  translate(x, y);
  rotate(-0.55);
  fill(DARK);
  triangle(0, 0, 4, 11, -4, 11);
  fill(GOLD);
  rect(-4, 11, 8, 46, 0, 0, 3, 3);
  pop();
}

// 巻いていない所。棒の手前から、まっすぐ下に垂れる
function drawLoose(x, y, wide, tall) {
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, stage.frame, stage.view);
  drawingContext.clip();
  fill(...TAPE);
  rect(x - wide / 2, y, wide, (size - 0.5 - wound) * tall);
  fill(DARK);
  strip.forEach((c, i) => { if (i + 0.5 > wound) text(c, x, y + (i - wound) * tall); });
  drawingContext.restore();
}

// ---- 下：書いた文 ----
function drawLines() {
  const text30 = [...MESSAGES[turn][0]].slice(0, Math.floor(written)), one = Math.min(19, (stage.frame - 30) / 15);
  textAlign(CENTER, CENTER);
  textSize(one);
  fill(GOLD);
  text30.forEach((c, i) => text(c, stage.frame / 2 + (i % 15 - 7) * one, stage.view - 50 + Math.floor(i / 15) * 25));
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
