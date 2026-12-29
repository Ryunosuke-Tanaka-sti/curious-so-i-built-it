// 酔っ払いは、家まで何倍歩いてる？
// 上は1歩ごとに家のほうを確かめる人たち、下はたまにしか確かめない人たち。ふらつきは同じです。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。数字はどれも仮の値 ----
const GOAL = 100;           // 家までの距離（m）
const STEP = 0.7;           // 1歩の長さ（m）
const PEOPLE = 21;          // 1組の人数（奇数にすると、真ん中の人が決まる）
const START_WOBBLE = 45;    // ふらつきの最初の値（左右に何度まで）
const START_EVERY = 30;     // 下の組が、何歩ごとに家を確かめるか
const BUTTONS = [5, 10, 30];
const GIVE_UP = 3000;       // これだけ歩いても着かなければ、打ち切る（m）
// ------------------------------------------

const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";
const PAPER = "#fcfbf6";
const WORDS = 36;           // 枠の下の、結果の文字の高さ
let W = 0;                  // 絵の横幅
let ROW = 188;              // 1組の縦の長さ（ピクセル）。画面に合わせて決まる
let PANEL = ROW - WORDS;    // そのうち、道を描く枠の高さ

let groups = [];
let wobbleSlider, everySlider;
let everyButtons = [];
let running = false;
let time = 0;
let rest = 0;               // まだ計算していない歩数

function setup() {
  const canvas = makeRows("酔っ払いは、|家まで何倍歩いてる？",
    `1歩${STEP}m、ふらつきの大きさ、家を確かめる間隔は、どれも仮の値です。本物の酔っ払いの歩き方を測ったものではありません。` +
    `1組${PEOPLE}人が歩き、濃い線が1人ぶんの道、黒い丸がその人が家を確かめた所です。` +
    `家まで1m以内に入ったら、着いたことにしました。${GIVE_UP / 1000}km歩いても着かなければ打ち切ります。歩く向きは毎回くじで決めるので、結果も毎回変わります。`,
    { least: 320, most: 376, lead: 1, detail: 0 });
  canvas.elt.setAttribute("aria-label", "1歩ごとに家を確かめる組と、たまにしか確かめない組が、家まで歩いた跡の絵");
  textFont("sans-serif");

  stageRow().id = "first";
  const style = document.createElement("style");   // 広い所では「歩いて帰る」だけで1列使う
  style.textContent = ".wide #first{flex-wrap:wrap}.wide #first button:first-child{flex-basis:100%}.tall #first button{font-size:.875em;height:3.15em}.tall #first button:first-child{flex:1.3}";
  document.head.append(style);
  mark(stageButton("歩いて帰る", start), true);
  everyButtons = BUTTONS.map((n) => stageButton(n + "歩ごと", () => { setLine(everySlider, n); start(); }));
  everySlider = stageLine("家を確かめる", 1, 50, START_EVERY, 1, (v) => v + "歩ごと", reset);
  wobbleSlider = stageLine("ふらつき", 0, 90, START_WOBBLE, 5, (v) => `左右${v}度`, reset);
  windowResized();          // 部品がそろったので、大きさを合わせ直す
}

// 画面の大きさが決まったとき、変わったとき
function fitScene() {
  W = stage.frame;
  ROW = Math.floor(stage.view / 2);
  PANEL = ROW - WORDS;
  reset();
}

function reset() {
  running = false;
  time = 0;
  rest = 0;
  for (const g of groups) g.trail.remove();
  groups = [
    { every: 1, color: BLUE },
    { every: everySlider.valueAsNumber, color: RED },
  ];
  for (const g of groups) {
    g.trail = createGraphics(W, PANEL);   // 歩いた跡を、ここに描きためる
    g.trail.pixelDensity(pixelDensity() * stage.k);   // 拡大しても、ぼけないように
    g.people = Array.from({ length: PEOPLE }, () => ({ x: 0, y: 0, way: 0, steps: 0, home: false, lost: false }));
  }
}

function start() {
  reset();
  running = true;
}

function meter() {
  return W / (GOAL + 34);  // 1m を何ピクセルで描くか
}

// 主役はここ：every 歩に1回だけ家のほうを向き直す。そのあいだは、ふらつきがたまっていく
function walk(p, every) {
  if (p.steps % every === 0) p.way = Math.atan2(-p.y, GOAL - p.x);
  p.way += random(-1, 1) * wobbleSlider.valueAsNumber * Math.PI / 180;
  p.x += STEP * Math.cos(p.way);
  p.y += STEP * Math.sin(p.way);
  p.steps++;
  p.home = Math.hypot(GOAL - p.x, p.y) < 1;
  p.lost = !p.home && p.steps * STEP >= GIVE_UP;
}

function X(m) { return (m + 14) * meter(); }
function Y(m) { return PANEL / 2 + 6 + m * meter(); }

function walkGroup(g) {
  g.people.forEach((p, i) => {
    if (p.home || p.lost) return;
    const [x, y, looks] = [p.x, p.y, p.steps % g.every === 0];
    walk(p, g.every);
    const ink = color(g.color);
    ink.setAlpha(i === 0 ? 255 : 38);         // 1人だけ濃く描く
    g.trail.stroke(ink);
    g.trail.strokeWeight(i === 0 ? 1.8 : 1);
    g.trail.line(X(x), Y(y), X(p.x), Y(p.y));
    if (i === 0 && looks && g.every > 1) {     // 家を確かめた所
      g.trail.noStroke();
      g.trail.fill(INK);
      g.trail.circle(X(x), Y(y), 5);
    }
  });
}

// 歩いた距離の、ちょうど真ん中の人。半分より多く着いたら決まる
function middle(g) {
  const home = g.people.filter((p) => p.home).map((p) => p.steps * STEP).sort((a, b) => a - b);
  const i = (PEOPLE - 1) / 2;
  return home.length > i ? home[i] : null;
}

function draw() {
  if (stageChanged()) fitScene();
  if (running) {
    const seconds = min(deltaTime / 1000, 0.05);
    time += seconds;
    rest += seconds * (60 + 90 * time);        // だんだん早送りにする
    for (; rest >= 1; rest--) for (const g of groups) walkGroup(g);
    if (groups.every((g) => g.people.every((p) => p.home || p.lost))) running = false;
  }
  everyButtons.forEach((b, i) => mark(b, BUTTONS[i] === everySlider.valueAsNumber));
  drawScene();
  showMessage();
}

function showMessage() {
  const far = middle(groups[1]);
  let words = "";
  if (running) words = "だんだん早送りになります";
  else if (time > 0) {
    words = far === null
      ? `下の組は、半分以上が${GIVE_UP / 1000}km歩いても着かなかった`
      : `${GOAL}m先の家まで、下の組は ${times(far)}倍 歩いた`;
  }
  stageSay(words, "");
}

function times(m) {
  return (m / GOAL).toFixed(1);
}

function drawScene() {
  clear();
  scale(stage.k);
  groups.forEach((g, i) => {
    const top = i * ROW;
    push();
    translate(0, top);
    fill("#ffffff");
    stroke(INK);
    strokeWeight(2);
    rect(1, 1, W - 2, PANEL - 2);

    push();                                    // 枠の外にはみ出さないようにする
    drawingContext.beginPath();
    drawingContext.rect(2, 2, W - 4, PANEL - 4);
    drawingContext.clip();
    image(g.trail, 0, 0, W, PANEL);
    drawHouse(X(GOAL), Y(0));
    noStroke();
    g.people.forEach((p, k) => {
      if (p.home || k === 0) return;
      const ink = color(g.color);
      ink.setAlpha(140);
      fill(ink);
      circle(X(p.x), Y(p.y), 5);
    });
    const hero = g.people[0];
    if (!hero.home) drawPerson(X(hero.x), Y(hero.y), running ? Math.sin(hero.steps * 0.5) * 0.3 : 0);
    pop();

    noStroke();
    textAlign(LEFT, CENTER);
    textSize(14);
    fill(255, 225);                            // 跡と重なっても読めるように、下に白を敷く
    rect(5, 5, textWidth(g.every + "歩ごとに確かめる") + 10, 22);
    fill(INK);
    text(g.every + "歩ごとに確かめる", 10, 16);
    const home = g.people.filter((p) => p.home).length;
    const far = middle(g);
    text(`着いた ${home} / ${PEOPLE}人`, 4, PANEL + 18);
    textAlign(RIGHT, CENTER);
    textSize(20);
    fill(far === null ? INK : g.color);
    text(far === null ? "…" : `${Math.round(far)}m`, W - 4, PANEL + 18);
    if (far !== null) {
      const w = textWidth(`${Math.round(far)}m`);
      fill(INK);
      textSize(14);
      text("真ん中の人は", W - 10 - w, PANEL + 18);
    }
    pop();
  });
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

function mark(button, on) { button.setAttribute("aria-pressed", on); }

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
