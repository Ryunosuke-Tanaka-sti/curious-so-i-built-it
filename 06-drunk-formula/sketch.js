// 酔っ払い方程式で、帰りつく確率
// 何歩ごとに家を確かめるかを、酔いから決める。体力が尽きるまでに帰りつけるかを数える。遊びで作った式です
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。どれも仮の値 ----
const GOAL = 100;           // 家までの距離（m）
const STEP = 0.7;           // 1歩の長さ（m）
const WOBBLE = 45;          // 1歩ごとのふらつき（左右に何度まで）
const PEOPLE = 21;          // 絵で歩く人数
const CROWD = 1000;         // 確率を出すために、裏で歩かせる人数
const START_POWER = 500;    // 体力の最初の値（m）
const START_DRUNK = 80;     // 酔いの最初の値（%）
const FAR = 30;             // 酔い100%のとき、何歩ごとに家を確かめるか
// ------------------------------------------

const BLUE = "#4a7bc4", RED = "#d9482b", INK = "#26345c", PAPER = "#fcfbf6";
const TOP = 98, BOTTOM = 34;   // 式の高さ、結果の文字の高さ
let W = 0, PANEL = 0, trail = null;
let powerLine, drunkLine;
let people = [], running = false, time = 0, rest = 0;
let crowd = { done: 0, home: 0 };

function setup() {
  const canvas = makeRows("酔っ払い方程式で、|帰りつく確率",
    `遊びで作った式です。本物の酔っ払いや、お酒の量の話ではありません。酔いは0%が0、100%が1。式の答えが1歩より短ければ、1歩ごとに確かめます。` +
    `家まで${GOAL}m、1歩${STEP}m、ふらつき左右${WOBBLE}度は、仮の値に固定しました。歩いた距離が体力に届いたら、そこで終わりです。家まで1m以内に入ったら、着いたことにしました。確率は、裏で${CROWD}人を歩かせて数えています。`,
    { least: 300, most: 420, lead: 1, detail: 0 });
  canvas.elt.setAttribute("aria-label", "何歩ごとに家を確かめるかの式と、21人が100m先の家へ歩いた跡の絵");
  textFont("sans-serif");
  stageRow();
  stageButton("歩いて帰る", start).setAttribute("aria-pressed", true);
  drunkLine = stageLine("酔い", 0, 100, START_DRUNK, 10, (v) => v + "%", reset);
  powerLine = stageLine("体力", 100, 2000, START_POWER, 100, (v) => v + "m", reset);
  windowResized();
}

function drunk() { return drunkLine.valueAsNumber / 100; }
function power() { return powerLine.valueAsNumber; }

function fitScene() {
  W = stage.frame;
  PANEL = stage.view - TOP - BOTTOM;
  reset();
}

function newPerson() { return { x: 0, y: 0, way: 0, m: 0, steps: 0, home: false, out: false }; }

function reset() {
  running = false;
  time = rest = 0;
  crowd = { done: 0, home: 0 };
  people = Array.from({ length: PEOPLE }, newPerson);
  if (trail) trail.remove();
  trail = createGraphics(W, PANEL);
  trail.pixelDensity(pixelDensity() * stage.k);
}

function start() {
  reset();
  running = true;
}

// 主役はここ：酔うほど、家から目を離す歩数が増える
function every() { return Math.max(1, Math.round(FAR * drunk())); }

function walk(p) {
  const looks = p.steps % every() === 0;
  if (looks) p.way = Math.atan2(-p.y, GOAL - p.x);
  p.way += (Math.random() * 2 - 1) * WOBBLE * Math.PI / 180;
  p.x += STEP * Math.cos(p.way);
  p.y += STEP * Math.sin(p.way);
  p.m += STEP;
  p.steps++;
  p.home = Math.hypot(GOAL - p.x, p.y) < 1;
  p.out = !p.home && p.m >= power();
  return looks;
}

// 確率：画面が止まらないように、少しずつ数える
function countCrowd() {
  const until = performance.now() + 7;
  while (crowd.done < CROWD && performance.now() < until) {
    const p = newPerson();
    while (!p.home && !p.out) walk(p);
    crowd.done++;
    if (p.home) crowd.home++;
  }
}

function meter() { return W / (GOAL + 34); }
function X(m) { return (m + 14) * meter(); }
function Y(m) { return PANEL / 2 + 6 + m * meter(); }

function draw() {
  if (stageChanged()) fitScene();
  countCrowd();
  if (running) {
    const seconds = min(deltaTime / 1000, 0.05);
    time += seconds;
    rest += seconds * (40 + 70 * time);         // だんだん早送りにする
    for (; rest >= 1; rest--) people.forEach(stepOne);
    if (people.every((p) => p.home || p.out)) running = false;
  }
  drawScene();
  const home = people.filter((p) => p.home).length;
  stageSay(running ? "だんだん早送りになります" : time > 0 ? `${PEOPLE}人のうち、${home}人が帰りついた` : "", "");
}

function stepOne(p, i) {
  if (p.home || p.out) return;
  const [x, y] = [p.x, p.y], looks = walk(p);
  const ink = color(BLUE);
  ink.setAlpha(i === 0 ? 255 : 45);
  trail.stroke(ink);
  trail.strokeWeight(i === 0 ? 1.8 : 1);
  trail.line(X(x), Y(y), X(p.x), Y(p.y));
  if (i === 0 && looks && every() > 1) {        // 濃い線の人が、家を確かめた所
    trail.noStroke();
    trail.fill(INK);
    trail.circle(X(x), Y(y), 5);
  }
}

function drawScene() {
  clear();
  scale(stage.k);
  drawFormula();
  push();
  translate(0, TOP);
  fill("#ffffff");
  stroke(INK);
  strokeWeight(2);
  rect(1, 1, W - 2, PANEL - 2);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(2, 2, W - 4, PANEL - 4);
  drawingContext.clip();
  image(trail, 0, 0, W, PANEL);
  drawHouse(X(GOAL), Y(0));
  noStroke();
  people.forEach((p, i) => {
    if (p.home || i === 0) return;
    const ink = color(p.out ? "#777f92" : BLUE);
    ink.setAlpha(150);
    fill(ink);
    circle(X(p.x), Y(p.y), 5);
  });
  if (!people[0].home) drawPerson(X(people[0].x), Y(people[0].y), running && !people[0].out ? Math.sin(people[0].m * 0.7) * 0.3 : 0);
  drawingContext.restore();
  pop();

  noStroke();
  textAlign(LEFT, CENTER);
  textSize(14);
  fill(INK);
  text(crowd.done < CROWD ? `帰りつく確率（${crowd.done}人目）` : `帰りつく確率（${CROWD}人で計算）`, 4, TOP + PANEL + 19);
  textAlign(RIGHT, CENTER);
  textSize(24);
  textStyle(BOLD);
  fill(RED);
  text(crowd.done ? Math.round(100 * crowd.home / crowd.done) + "%" : "…", W - 4, TOP + PANEL + 18);
  textStyle(NORMAL);
}

// 式。赤い所が、スライダーで動く。ほかは固定
function drawFormula() {
  noStroke();
  textAlign(LEFT, CENTER);
  textSize(14);
  fill(INK);
  text("家を確かめるのは（遊びで作った式）", 4, 14);
  const words = [[`${FAR} × `, INK], [`酔い${drunkLine.value}%`, RED], [` ＝ ${every()}歩ごと`, INK]];
  textSize(23);
  let x = (W - words.reduce((sum, [w]) => sum + textWidth(w), 0)) / 2;
  for (const [w, ink] of words) {
    fill(ink);
    text(w, x, 46);
    x += textWidth(w);
  }
  textSize(W < 320 ? 12 : 13);
  fill("#5b6478");
  text(`固定：家まで${GOAL}m、1歩${STEP}m、ふらつき左右${WOBBLE}度`, 4, 80);
}


function drawHouse(x, y) {                      // ドアの前がゴール
  noStroke();
  fill("#aeb7d0"); triangle(x + 2, y + 9, x + 2, y - 15, x + 32, y + 9);
  fill("#c3cadd"); triangle(x + 2, y - 15, x + 32, y - 15, x + 32, y + 9);
  fill("#5b688f"); triangle(x - 4, y - 14, x + 17, y - 34, x + 17, y - 14);
  fill("#7683ab"); triangle(x + 17, y - 34, x + 38, y - 14, x + 17, y - 14);
  fill(INK); rect(x + 6, y - 6, 9, 15);
}

function drawPerson(x, y, lean) {               // 足元が (x, y)
  push();
  translate(x, y);
  rotate(lean);
  stroke(INK);
  strokeWeight(2.2);
  fill("#ffffff");
  line(0, -10, -4, 0); line(0, -10, 4, 0);
  line(0, -10, 0, -20);
  line(0, -18, -7, -14); line(0, -18, 7, -21);
  circle(0, -25, 9);
  stroke(RED);
  line(-4, -27, 4, -27); line(-4, -27, -8, -22);  // 頭にネクタイ
  pop();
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

// ---- 追加の部品：ボタンの列やスライダーが多いデモ用（toolkit/stage-rows.js） ----
// stage.js のすぐ後に貼る。右側（スマホでは絵の下）に、ボタンの列、スライダー、結果の一言を上から順に積む
// スマホでは、全体がちょうど650pxになるように、絵の高さを自動で決める（least〜most の間）
const ROWS = { tall: 650, fold: 44, least: 0, most: 0, now: "", count: 0 };

// lead、detail：スマホで空けておく、結果の一言と説明の行数
function makeRows(title, note, { least, most, lead = 1, detail = 2 }) {
  STAGE.out = 0;                               // 絵は枠の外に出さない
  Object.assign(ROWS, { least, most });
  const canvas = makeStage(title, "", note, most);
  stage.el.box.dataset.rows = "";
  const style = document.createElement("style");
  style.textContent = `
.wide[data-rows]{display:flex;flex-direction:column;padding:.5em .5em 0 28em}
.wide[data-rows]>:is(.head,.push,.slide,.lead,.detail,.foot){position:static;width:auto;height:auto}
.stage[data-rows] .head{order:1;position:relative;left:0;top:0;margin-bottom:.4em}
.stage[data-rows] .push{order:3;margin:0 0 .45em;gap:.45em;align-items:center}
.tall[data-rows] .view{margin-bottom:.6em}
.stage[data-rows] .push button{height:2.75em;padding:0 1px;line-height:1.2;word-break:keep-all}
.wide[data-rows] .push button{font-size:.8125em;height:3.4em}
.stage[data-rows] .slide{order:4}.wide[data-rows] .slide input{height:2.1em}
.stage[data-rows] .lead{order:5;display:block;line-height:1.4;margin-top:.1em}
.stage[data-rows] .detail{order:6;font-size:.875em;line-height:1.45;white-space:pre-line;min-height:0}
.stage[data-rows] .foot{order:7;border:0;padding:0;font-size:.875em;line-height:1.45;color:#b3352c}
.tall[data-rows] .lead{min-height:${lead * 1.4}em}.tall[data-rows] .detail{min-height:${detail * 1.45}em}
.tall[data-rows] .foot:empty{display:none}
@media (max-width:359px){.tall[data-rows] .lead{min-height:${lead * 1.4 + 1.4}em}.tall[data-rows] .detail{min-height:${detail * 1.45 + 1.45}em}}
.stage .touch{position:absolute;z-index:3;left:0;top:0;width:${STAGE.frame / 16}em;height:100%;touch-action:pan-y}.tall .touch{width:100%}`;
  document.head.append(style);
  stage.el.push.remove();
  stage.el.slide.remove();
  return canvas;
}
// 新しいボタンの列。このあとの stageButton は、この列に入る
function stageRow(name = "") {
  const row = stage.el.push = document.createElement("div");
  row.className = "push";
  if (name) row.append(Object.assign(document.createElement("span"), { textContent: name }));
  stage.el.lead.before(row);
  return row;
}
// スライダーを1本足す（何本でもよい）
function stageLine(...all) {
  const line = stage.el.slide = document.createElement("div");
  line.className = "slide";
  stage.el.lead.before(line);
  const s = stageSlider(...all);
  s.id = line.querySelector("label").htmlFor = "s-" + ++ROWS.count;
  return s;
}
function setLine(s, value) { s.value = value; s.oninput(); }   // ボタンから、スライダーを動かす
// 絵の上だけの、さわれる板。座標は e.offsetX / stage.k
function stageTouch() {
  const board = document.createElement("div");
  board.className = "touch";
  stage.el.view.append(board);
  return board;
}
// draw の最初に呼ぶ。大きさが変わったときだけ、高さを合わせ直して true を返す
function stageChanged() {
  const size = () => [stage.frame, stage.view, stage.k, pixelDensity()].join();
  if (size() === ROWS.now) return false;
  if (!stage.wide) {
    const { box, note } = stage.el;
    const under = note.hidden || note.classList.contains("over") ? 0 : note.offsetHeight;
    const rest = box.offsetHeight - stage.view - under + ROWS.fold;
    stage.phoneView = Math.floor(constrain(ROWS.tall - rest, ROWS.least, ROWS.most));
    if (stage.phoneView !== stage.view) windowResized();
  }
  ROWS.now = size();
  return true;
}
