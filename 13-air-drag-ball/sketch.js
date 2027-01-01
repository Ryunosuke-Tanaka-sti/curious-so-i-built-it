// 同じ紙を、広げて落とす。丸めて落とす。落ち方は、何で変わる？
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const HEIGHT = 1.6;       // 落とす高さ（m）
const GRAVITY = 9.8;      // 重力（m/秒2）
const AIR = 1.2;          // ふつうの空気の濃さ（kg/m3）
const BALL = { wide: 0.06, drag: 0.5 };   // 丸めた紙（直径m、空気の当たりやすさ。NASA の球の値の、大きいほう）
const FLAT = 1.28;        // 広げた紙の、空気の当たりやすさ（NASA の平らな板の値）
const SHEET = { weight: 0.064, wide: 0.21, long: 0.297 };              // A4の紙（1m2あたりのkg、m、m）
// 紙が空気から受ける力の強さ。式は、落ちる板の論文（Andersen ほか 2005）のもの
const FLOW = { lift: 1, spin: 1.1, dragA: 0.7, dragB: 0.58, stop: 0.1 };
const BIG = 1.6;          // 紙を大きく描く倍率（見やすくするため）
const SLOW = 0.3;         // 丸めた紙が落ちる間のスロー再生（演出の値）
const HOLD = 1.6;         // 丸めた紙が着いた瞬間に、絵を止めておく時間（秒。演出の値）
// ------------------------------------------

const PAPER = "#fcfbf6";
const INK = "#26345c";
const NIGHT = "#071018";
const LIGHT = "#eaf2ff";
const GOLD = "#ffe27a";
const RED = "#ff6a4d";
const BLUE = "#8fc0ff";
const STEP = 1 / 1200;    // 計算の時間の刻み（秒）


let run;                  // 今回の落ち方（先に全部計算しておく）
let time = -1;            // 放した瞬間を0にした、絵の中の時間（秒）
let hold = 0;             // 丸めた紙が着いた瞬間に止めている、残りの時間（秒）
let dust = [], calm = false;
let frame = 0, view = 0, floor = 0, m = 0, ballX = 0, sheetX = 0;

// ==== 計算 ====

// 丸めた紙：重力 − 空気抵抗（速さの2乗）
const round = (wide) => Math.PI * (wide / 2) ** 2;
const kOf = (drag, area) => AIR * drag * area / 2;       // k = 空気の濃さ × 当たりやすさ × 面積 ÷ 2
const LEAF = { weight: SHEET.weight * SHEET.wide * SHEET.long, area: SHEET.wide * SHEET.long };
function dropBall(k, weight) {
  const path = [];
  let y = HEIGHT, v = 0;
  while (y > 0) {
    path.push(y);
    v += (GRAVITY - k * v * v / weight) * STEP;      // 加速度 = 9.8 − k × 速さ² ÷ 重さ
    y -= v * STEP;
  }
  return { path, time: path.length * STEP, speed: v * 3.6 };
}

// 紙：重力、向きで変わる空気抵抗、横へすべらせる力、まわす力。紙は曲がらない板とした
// s = [横, 高さ, 傾き, 紙に沿った速さ, 紙に垂直な速さ, まわる速さ]
function push2(s, air) {
  const [, , q, u, v, w] = s, a = SHEET.wide / 2, mass = SHEET.weight * SHEET.wide, r = AIR * air;
  const drag = r * a, tow = Math.PI * r * a * a, speed = Math.hypot(u, v) || 1e-9;     // tow：紙と一緒に動く空気の重さ
  const lift = 2 * a * r * (FLOW.spin * a * w - FLOW.lift * u * v / speed);
  const resist = drag * (FLOW.dragA - FLOW.dragB * (u * u - v * v) / speed ** 2) * speed;
  const base = air ? Math.sqrt(mass * GRAVITY / (Math.PI * drag)) : 0;
  return [
    u * Math.cos(q) - v * Math.sin(q),
    u * Math.sin(q) + v * Math.cos(q),
    w,
    ((mass + tow) * w * v - lift * v - mass * GRAVITY * Math.sin(q) - resist * u) / mass,
    (-mass * w * u + lift * u - mass * GRAVITY * Math.cos(q) - resist * v) / (mass + tow),
    -tow * (u * v + FLOW.stop * (base * a + a * a * Math.abs(w)) * w) / (mass * a * a / 3 + tow * a * a / 8),
  ];
}
function lowest(s) { return s[1] - Math.abs(Math.sin(s[2])) * SHEET.wide / 2; }
function dropSheet(air, tilt) {
  let s = [0, HEIGHT + Math.abs(Math.sin(tilt)) * SHEET.wide / 2, tilt, 0, 0, 0];
  const path = [], go = (k, h) => s.map((z, i) => z + k[i] * h);
  while (lowest(s) > 0 && path.length < 12000) {
    path.push(s);
    const a = push2(s, air), b = push2(go(a, STEP / 2), air), c = push2(go(b, STEP / 2), air), d = push2(go(c, STEP), air);
    s = s.map((z, i) => z + STEP / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
  }
  return { path, time: path.length * STEP, speed: Math.hypot(s[3], s[4]) * 3.6 };
}
// 放すときの傾きは、毎回少し変える。枠の外へ出ていく落ち方だけは選び直す
function pickSheet(air) {
  let best;
  for (let i = 0; i < 40; i++) {
    best = dropSheet(air, random(3, 14) / 180 * Math.PI * random([-1, 1]));
    if (best.path.every((s) => s[0] > -0.75 && s[0] < 0.6)) return best;
  }
  return best;
}

// ==== 画面 ====

function setup() {
  const canvas = makeStage("同じ紙を、|広げて、丸めて落とす",
    "変わったのは、何？",
    `高さ${HEIGHT}m、A4のコピー用紙4gとした計算です。丸めた紙は直径6cmの球として落ちるとしました。k は、½ × 空気の濃さ × 形の数字 × 面積です。` +
    "広げた紙の動きも、落ちる板の論文の式で計算しています。ただし、紙は曲がらない板とし、力の強さは仮の値です。" +
    "揺れ方、秒数、紙の高さは一例で、本物で測った値ではありません。放すときの傾きを少し変えているので、毎回ちがう落ち方をします。" +
    "枠の外へ出る落ち方は選び直しています。" +
    "空気の粒、紙のしなり、着いた後の動き、スロー再生、一時停止は演出です。紙は、実際の1.6倍の大きさで描いています。",
    290);
  canvas.elt.setAttribute("aria-label", "広げた紙と丸めた紙を同時に落とす絵。丸めた紙が先に着き、広げた紙は大きく遅れる");
  textFont("sans-serif");
  for (let i = 0; i < 150; i++) dust.push({ x: random(), y: random(), dx: 0, dy: 0, size: random(2, 4) });
  const facts = document.createElement("div"), k = [kOf(FLAT, LEAF.area), kOf(BALL.drag, round(BALL.wide))];
  facts.style.cssText = "width:100%;line-height:1.6;padding:.3em 0";
  facts.innerHTML = `どちらも 重さ4g、体積 約6cm³<br><b>k は 丸めて${k[1].toFixed(4)}、広げて${k[0].toFixed(3)}</b>`;
  stage.el.slide.append(facts);
  stageButton("もう一度、落とす", drop);
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  drop();
  windowResized();
}

function drop() {
  run = { ball: dropBall(kOf(BALL.drag, round(BALL.wide)), LEAF.weight), sheet: pickSheet(1), done: false, held: false };
  const s = run.sheet.path[Math.floor(run.ball.time / STEP)];
  run.gap = s ? lowest(s) : 0;                       // 丸めた紙が着いたときの、広げた紙のいちばん下の高さ（m）
  hold = 0;
  time = calm ? 99 : -0.8;
}

function draw() {
  const seconds = min(deltaTime / 1000, 0.05);
  if (hold > 0) hold -= seconds;
  else {
    time += seconds * (time < 0 ? 1 : time < run.ball.time ? SLOW : 1);
    if (!run.held && !calm && time >= run.ball.time) {    // 丸めた紙が着いた瞬間で、いったん止める
      run.held = true;
      time = run.ball.time;
      hold = HOLD;
    }
  }
  if (!run.done && time >= run.sheet.time) run.done = true;
  frame = stage.frame;
  view = stage.view;
  floor = view - 40;
  m = (floor - 78) / HEIGHT;
  ballX = frame * 0.2;
  sheetX = frame * 0.6;
  clear();
  scale(stage.k);
  drawTank();
  drawDust(seconds);
  drawTrail();
  drawHolders();
  const t = constrain(time, 0, 99);
  drawBall(ballX, floor - ballAt(t) * m, 255);
  drawSheet(sheetAt(t), 255);
  drawGap();
  drawWords();
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, frame - 4, view - 4);
  showMessage();
}

function ballAt(t) { return run.ball.path[Math.floor(t / STEP)] ?? 0; }
// 着いた後は、近いほうの面でぺたんと寝かせる（演出）
function sheetAt(t) {
  const path = run.sheet.path, s = path[Math.floor(t / STEP)];
  if (s) return { x: s[0], low: lowest(s), turn: s[2], bend: constrain(-s[4] * 0.045, -0.03, 0.03) };
  const [x, , turn] = path[path.length - 1], p = constrain((t - run.sheet.time) / 0.25, 0, 1);
  return { x, low: 0, turn: lerp(turn, Math.round(turn / Math.PI) * Math.PI, p * p * (3 - 2 * p)), bend: 0 };
}

// ---- 言葉 ----
function showMessage() {
  const c = run.ball.time, s = run.sheet.time, sec = (v) => v.toFixed(2) + "秒";
  if (time < c) {
    stageSay(time < 0 ? "せーの…" : "はなした！", "");
    return;
  }
  stageSay(`丸めた紙が着いたとき、広げた紙はまだ${Math.round(run.gap * 100)}cm上`,
    run.done ? `丸めた紙は${sec(c)}、広げた紙は${sec(s)}。重さも体積も、同じ紙` : "");
}
// 丸めた紙が着いた瞬間に、広げた紙がまだどれだけ上にいたか
function drawGap() {
  if (time < run.ball.time || !run.gap) return;
  const x = ballX + 40, y = floor - run.gap * m, half = 5;
  stroke(RED);
  strokeWeight(2);
  drawingContext.setLineDash([4, 5]);
  line(x + half + 3, y, Math.min(sheetX + 60, frame - 24), y);
  drawingContext.setLineDash([]);
  line(x, y, x, floor);
  line(x - half, y, x + half, y);
  line(x - half, floor, x + half, floor);
  label(`${Math.round(run.gap * 100)}cm`, x, Math.max(y - 14, 60), "#ff9a84", 18, CENTER);
}
function drawWords() {
  const c = run.ball.time, s = run.sheet.time;
  label(`丸めた紙 ${Math.min(Math.max(time, 0), c).toFixed(2)}秒`, ballX, view - 17, time >= c ? GOLD : LIGHT, frame < 330 ? 14 : 17, CENTER);
  label(`広げた紙 ${Math.min(Math.max(time, 0), s).toFixed(2)}秒`, sheetX, view - 17, time >= s ? GOLD : LIGHT, frame < 330 ? 14 : 17, CENTER);
  if (hold > 0) label("ここで一時停止", 12, 18, GOLD, 12, LEFT);
  else if (time >= 0 && time < c) label("スロー再生", 12, 18, LIGHT, 12, LEFT);
  else if (time >= c && time < s) label("ふつうの速さ", 12, 18, LIGHT, 12, LEFT);
}

// ---- 絵：ガラスの筒と、空気の粒 ----
function drawTank() {
  noStroke();
  fill(NIGHT);
  rect(0, 0, frame, view);
  fill(30, 84, 150, 90);                    // 空気の色
  rect(14, 34, frame - 28, floor - 28, 26, 26, 0, 0);
  fill("#16263d");                                  // 床
  quad(26, floor - 9, frame - 26, floor - 9, frame - 8, floor + 11, 8, floor + 11);
  noFill();
  stroke(160, 200, 255, 150);
  strokeWeight(2);
  rect(14, 34, frame - 28, floor - 30, 26, 26, 2, 2);
  stroke(255, 255, 255, 60);
  strokeWeight(4);
  line(26, 72, 26, floor - 40);
  label("空気あり", frame - 14, 18, BLUE, 15, RIGHT);
}
function drawDust(seconds) {
  const left = 22, top = 42, w = frame - 44, h = floor - 56;
  const s = time > 0 && !run.done ? sheetAt(time) : null;
  const sx = s && sheetX + s.x * m, sy = s && floor - (s.low + Math.abs(Math.sin(s.turn)) * SHEET.wide / 2 * BIG) * m;
  noStroke();
  for (const d of dust) {
    const x = left + d.x * w, y = top + d.y * h;
    if (s && Math.hypot(x - sx, y - sy) < 30) {     // 紙に押された粒が、よける
      d.dx += (x - sx) * 0.02;
      d.dy += (y - sy) * 0.02;
    }
    d.dx = d.dx * 0.93 + random(-0.03, 0.03);
    d.dy = d.dy * 0.93 + random(-0.03, 0.03);
    if (!calm) {
      d.x = constrain(d.x + d.dx * seconds * 60 / w, 0, 1);
      d.y = constrain(d.y + d.dy * seconds * 60 / h, 0, 1);
    }
    fill(143, 192, 255, 150);
    circle(x, y, d.size);
  }
}
function drawHolders() {
  const open = constrain(time / 0.06, 0, 1) * 9;
  for (const [x, half] of [[ballX, BALL.wide * BIG * m / 2], [sheetX, SHEET.wide * BIG * m / 2]]) {
    const y = floor - HEIGHT * m - (x === ballX ? BALL.wide * BIG * m * 0.7 : 10);
    stroke("#8793b5");
    strokeWeight(3);
    line(x, 35, x, 44);
    line(x - half - open, 44, x + half + open, 44);
    for (const k of [-1, 1]) line(x + k * (half + open + 2), 44, x + k * (half + open + 2), y);
  }
}

// ---- 絵：0.1秒ごとの跡 ----
function drawTrail() {
  const end = Math.min(time, run.sheet.time);
  for (let t = 0.1; t < end; t += 0.1) {
    if (t < run.ball.time) drawBall(ballX, floor - ballAt(t) * m, 60);
    drawSheet(sheetAt(t), 60);
  }
}

// 丸めた紙。底が (x, y)。でこぼこの面を、明るさを変えて塗る
function drawBall(x, y, solid) {
  const r = BALL.wide * BIG * m / 2, n = 9, at = (i, k) => {
    const a = i / n * TWO_PI, bump = r * k * [1, 0.86, 1.02, 0.9, 1, 0.84, 1, 0.92, 0.98][i % n];
    return [x + Math.cos(a) * bump, y - r + Math.sin(a) * bump];
  };
  const inks = ["#a9b8dc", "#8fa0cc", "#a9b8dc", "#c3cee8", "#dfe6f7", "#ffffff", "#eef3ff", "#ffffff", "#cfd8ee"];
  for (let i = 0; i < n; i++) {
    const ink = color(inks[i]);
    ink.setAlpha(solid);
    fill(ink);
    stroke(ink);
    strokeWeight(1);
    triangle(...at(i, 1), ...at(i + 1, 1), x - r * 0.12, y - r * 1.15);
  }
}

// 紙は、横から見た傾きを計算し、奥行きをつけて描く
function drawSheet(s, solid) {
  const half = SHEET.wide * BIG * m / 2, deep = SHEET.long * BIG * m, x = sheetX + s.x * m;
  const y = floor - s.low * m - Math.abs(Math.sin(s.turn)) * half;
  const c = Math.cos(s.turn), n = Math.sin(s.turn), far = [deep * 0.3, -deep * 0.17];
  const at = (p, q) => {                            // p：紙の幅の方向（-1〜1）　q：奥行き（-0.5〜0.5）
    const up = s.bend * BIG * m * (2 * p * p - 0.7);
    return [x + p * half * c - up * n + q * far[0], y - p * half * n - up * c + q * far[1]];
  };
  for (let i = 0; i < 6; i++) {
    const a = -1 + i / 3, b = a + 1 / 3, [p, q, r, z] = [at(a, -0.5), at(b, -0.5), at(b, 0.5), at(a, 0.5)];
    const front = (q[0] - p[0]) * (z[1] - p[1]) - (q[1] - p[1]) * (z[0] - p[0]) < 0;    // 表が見えているか
    const ink = color(front ? (i % 2 ? "#ffffff" : "#eef3ff") : (i % 2 ? "#a9b8dc" : "#9dadd4"));
    ink.setAlpha(solid);
    fill(ink);
    stroke(ink);
    strokeWeight(1);
    quad(...p, ...q, ...r, ...z);
    if (solid === 255 && front && i > 0) {          // 書いてある行
      stroke(120, 140, 185);
      strokeWeight(1.2);
      line(...at(a, -0.36), ...at(a, i === 5 ? 0.05 : 0.36));
    }
  }
}

function label(words, x, y, ink, size, side) {
  textSize(size);
  textAlign(side, CENTER);
  textStyle(size > 15 ? BOLD : NORMAL);
  stroke(7, 16, 24, 220);
  strokeWeight(4);
  strokeJoin(ROUND);
  fill(ink);
  text(words, x, y);
  textStyle(NORMAL);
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
