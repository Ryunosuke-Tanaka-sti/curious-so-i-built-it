// 鉄塔の高さ、登らずに測れる？
// 1. 手前の人と比べる：近い物ほど大きく写るので、同じ場所に立たないと合わない
// 2. 距離と、見上げる角度から計算する。距離は、測って入れるか、足元の角度から出す
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。どれも仮の値 ----
const EYE = 1.5;            // スマホを構えた高さ（m）
const tall = 45;            // 鉄塔の高さ（m）
const AWAY = 150;           // 鉄塔までの距離（m）
const MAN = 1.7;            // 手前に立つ人の身長（m）
// ------------------------------------------

const GREEN = [70, 255, 140];
const AMBER = "#ffc24a", SKY = "#8fdcff", RED = "#ff5a4f", PALE = "#d7f0ff";
const INK = "#26345c", PAPER = "#fcfbf6";
const LOW = 46;             // 目の高さより下は、見えるように引きのばして描く（ピクセル）
const deg = (r) => r * 180 / Math.PI;

let W = 0, HIGH = 340, near = 5, way = "", time = 0, buttons = {};

function setup() {
  const canvas = makeRows("鉄塔の高さ、|登らずに測れる？",
    `スマホの高さ${EYE}m、人の身長、鉄塔の高さと距離は仮の値です。地面は平らにしています。` +
    "スマホより下は、見えるように縦に引きのばして描いています。角度はぴったり読めたことにしています（読みまちがえたときの話は、記事の後半で）。",
    { least: 290, most: 384, lead: 1, detail: 2 });
  canvas.elt.setAttribute("aria-label", "緑の線で描いた鉄塔と、手前に立つ人。大きさを比べたり、横から見た図で角度と距離から高さを計算したりする");
  textFont("monospace");
  sayTruth("", "", "");
  stageLine("人の場所", 5, AWAY, near, 5, (v) => v + "m先", (v) => { near = v; if (way !== "man") { way = "man"; time = 0; } });
  stageRow().id = "ways";
  const style = document.createElement("style");
  style.textContent = ".wide #ways button{font-size:.8125em;height:3.6em;padding:0}";
  document.head.append(style);
  buttons.man = stageButton("人と比べる", () => { way = "man"; time = 0; });
  buttons.known = stageButton("距離を測る", () => { way = "known"; time = 0; });
  buttons.foot = stageButton("足元の角度", () => { way = "foot"; time = 0; });
  windowResized();
}

function fitScene() { W = stage.frame; HIGH = Math.floor(stage.view); }

// 主役はここ：高さと角度から、距離と高さを出す
function farFrom(down) { return EYE / Math.tan(down); }              // 足元を見下ろす角度から、距離
function tallFrom(far, up) { return EYE + far * Math.tan(up); }         // 距離と、見上げる角度から、高さ

function step(from, long) { const t = constrain((time - from) / long, 0, 1); return t * t * (3 - 2 * t); }

function draw() {
  if (stageChanged()) fitScene();
  time += min(deltaTime / 1000, 0.05);
  clear();
  scale(stage.k);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, HIGH);
  drawingContext.clip();
  background("#020a06");
  if (way === "" || way === "man") drawPhoto(); else drawSide();
  drawingContext.restore();
  for (const k of ["man", "known", "foot"]) mark(buttons[k], way === k);
}

// ---- 撮った写真。遠い物ほど、小さく写る ----
function drawPhoto() {
  const size = HIGH * 1.4, level = HIGH * 0.56;                              // 1m先の1mが何ピクセルか、水平線の高さ
  const at = (h, z) => level - (h - EYE) * size / z;                         // 高さ h、距離 z の点が写る縦の位置
  const tx = W * 0.72, mx = W * 0.3, go = way === "man" ? step(0.1, 0.7) : 0;
  strokeWeight(1);
  for (let k = -14; k <= 14; k++) { stroke(...GREEN, 34); line(W / 2, level, W / 2 + k * 70, HIGH); }
  for (const z of [4, 5, 6, 8, 10, 15, 20, 30, 50, 100, 150]) { stroke(...GREEN, 40); line(0, at(0, z), W, at(0, z)); }
  stroke(...GREEN, 110); line(0, level, W, level);
  const [t0, t1, m0, m1] = [at(0, AWAY), at(tall, AWAY), at(0, near), at(MAN, near)];
  drawTower(tx, t0, t1);
  stroke(255, 194, 74, 235); strokeWeight(near > 40 ? 0.5 : 0.8);
  const s = size / near;
  for (const [a, b] of wires(person(MAN))) line(mx + a[0] * s, m0 - a[1] * s, mx + b[0] * s, m0 - b[1] * s);
  const times = (t0 - t1) / (m0 - m1), guess = MAN * times, right = Math.abs(guess - tall) < tall * 0.03;
  const half = max(12, (m0 - m1) * 0.24), wide = (t0 - t1) * 0.2;
  label(`${MAN}m`, mx, max(m1 - 14, 34), AMBER, 16, CENTER);
  if (m0 + 22 < HIGH) label(`${near}m先`, mx, m0 + 14, PALE, 13, CENTER);
  else label(`${near}m先`, mx - half - 4, m0 - 10, PALE, 13, RIGHT);
  label(`${AWAY}m先`, tx, t0 + 16, PALE, 13, CENTER);
  if (go > 0) {
    glow([255, 194, 74], 240 * go, 1.6, () => bar(mx + half, m0, m1));
    glow([143, 220, 255], 240 * go, 1.6, () => bar(tx - wide - 8, t0, t1));
  }
  if (go === 1) label(`×${times < 10 ? times.toFixed(1) : times.toFixed(0)}`, tx - wide - 16, (t0 + t1) / 2, SKY, 18, RIGHT);
  const n = (v) => v.toFixed(v < 10 ? 1 : 0);
  label(go === 1 ? `${n(guess)}m` : "？m", tx, max(t1 - 18, 16), go === 1 && right ? "#e8fff0" : RED, 22, CENTER);
  label("写真", 8, 14, "#7dffb0", 12);
  if (!way) return sayTruth("この鉄塔、高さは何m？", `手前の人は、身長${MAN}m。\n比べたら、わかる？`, "");
  sayTruth(right ? `人が鉄塔と同じ場所なら、${n(guess)}m` : `鉄塔は${n(guess)}m！？`, `鉄塔は、人の${times < 10 ? times.toFixed(1) : times.toFixed(0)}倍に写っている\n${MAN}m × ${times < 10 ? times.toFixed(1) : times.toFixed(0)}倍 ≒ ${n(guess)}m`, `正解は ${tall}m`);
}
function bar(x, a, b) { line(x, a, x, b); line(x - 4, a, x + 4, a); line(x - 4, b, x + 4, b); }

// ---- 横から見た図 ----
function drawSide() {
  const up = Math.atan((tall - EYE) / AWAY), down = Math.atan(EYE / AWAY);   // 写真から読む、2つの角度
  const far = way === "foot" ? farFrom(down) : AWAY, found = tallFrom(far, up);
  const x0 = 46, x1 = W - 92, ground = HIGH - 58, eye = ground - LOW;
  const m = (x1 - x0) / AWAY, top = eye - (tall - EYE) * m;                  // 目の高さから上は、縦も横も同じ縮尺
  const foot = way === "foot";
  const first = foot ? step(0.2, 0.8) : 0;                                   // 足元の線
  const run = way ? step(foot ? 1.3 : 0.2, 0.9) : 0;                         // 距離
  const rise = way ? step(foot ? 2.6 : 1.5, 1) : 0;                          // 高さ

  // 地面と、うしろの方眼。10mごと
  strokeWeight(1);
  for (let d = 0; x0 + d * m < W; d += 10) { stroke(...GREEN, d % 50 ? 26 : 60); line(x0 + d * m, 0, x0 + d * m, ground); }
  for (let h = 0; eye - h * m > 0; h += 10) { stroke(...GREEN, h % 50 ? 26 : 60); line(0, eye - h * m, W, eye - h * m); }
  glow(GREEN, 150, 1.2, () => line(0, ground, W, ground));
  drawTower(x1, ground, top);
  drawPhone(x0, ground, eye);

  // 見上げる三角形
  if (rise > 0) { noStroke(); fill(255, 194, 74, 46 * rise); triangle(x0, eye, x1, eye, x1, lerp(eye, top, rise)); }
  dash([5, 5]);
  stroke(PALE); strokeWeight(1.3); line(x0, eye, x1 + 18, eye);
  dash([]);
  glow([255, 194, 74], 240, 1.5, () => line(x0, eye, x1, top));
  const a = min(70, (x1 - x0) * 0.3);
  noFill(); stroke(AMBER); strokeWeight(1.8); arc(x0, eye, a * 2, a * 2, -up, 0);
  label(`${deg(up).toFixed(1)}°`, x0 + a + 8, eye - Math.tan(up / 2) * a - 3, AMBER, 16);
  label(`${EYE}m`, x0 - 10, ground + 15, PALE, 14, CENTER);

  if (first > 0) {
    glow([143, 220, 255], 240, 1.4, () => line(x0, eye, lerp(x0, x1, first), lerp(eye, ground, first)));
    if (first === 1) label(`足元 ${deg(down).toFixed(2)}°下`, x0 + (x1 - x0) * 0.36, eye + 33, SKY, 14, CENTER);
  }
  if (run > 0) {
    const y = ground + 24, x = lerp(x0, x1, run);
    glow([125, 255, 176], 230, 1.4, () => { line(x0, y, x, y); line(x0, y - 5, x0, y + 5); line(x, y - 5, x, y + 5); });
    label(`${foot ? "距離" : "測った距離"} ${Math.round(far * run)}m`, (x0 + x1) / 2, y + 16, "#7dffb0", 15, CENTER);
  }
  const bx = x1 + 34;
  if (rise > 0) {
    const y = lerp(eye, top, rise);
    glow([255, 194, 74], 240, 1.8, () => { line(bx, eye, bx, y); line(bx - 5, y, bx + 5, y); });
    glow([215, 240, 255], 230, 1.8, () => { line(bx, ground, bx, eye); line(bx - 5, eye, bx + 5, eye); line(bx - 5, ground, bx + 5, ground); });
    label(`${EYE}m`, bx + 8, (eye + ground) / 2, PALE, 13);
    label(`${Math.round((found - EYE) * rise * 10) / 10}m`, bx + 8, max((eye + top) / 2, 40), AMBER, 14);
  }
  label(rise === 1 ? `${Math.round(found)}m` : "？m", x1, max(top - 18, 16), rise === 1 ? "#e8fff0" : RED, 22, CENTER);
  label("横から見た図", 8, 14, "#7dffb0", 12);
  showMessage({ up, down, far, found, rise });
}

function glow(ink, alpha, weight, action) {
  noFill();
  stroke(...ink, alpha * 0.16); strokeWeight(weight + 4); action();
  stroke(...ink, alpha); strokeWeight(weight); action();
}

function drawTower(x, foot, top) {              // 骨組みの鉄塔
  const h = foot - top, w = min(h * 0.17, 40), side = (k) => lerp(w, 2.5, Math.min(1, k * 1.05) ** 0.8);
  glow(GREEN, 220, 1.1, () => {
    const n = 8, at = (k) => foot - h * k / n;
    for (let k = 0; k < n; k++) {
      const p = side(k / n), q = side((k + 1) / n), a = at(k), b = at(k + 1);
      line(x - p, a, x - q, b); line(x + p, a, x + q, b);
      line(x - p, a, x + q, b); line(x + p, a, x - q, b); line(x - q, b, x + q, b);
    }
    for (const k of [0.66, 0.79, 0.92]) {
      const y = foot - h * k, arm = min(h * 0.17, 34);
      line(x - arm, y, x + arm, y); line(x - arm, y, x, y - h * 0.045); line(x + arm, y, x, y - h * 0.045);
    }
  });
}

function drawPhone(x, foot, eye) {              // スマホを構えた人。スマホが目の高さ
  const h = foot - eye, b = x - 13;
  glow([150, 220, 255], 220, 1.2, () => {
    circle(b, eye, h * 0.24);
    line(b, eye + h * 0.12, b, eye + h * 0.58);
    line(b, eye + h * 0.58, b - 5, foot); line(b, eye + h * 0.58, b + 5, foot);
    line(b, eye + h * 0.24, x - 1, eye + 4);
    rect(x - 2, eye - 6, 4, 12);
  });
}

function showMessage({ up, down, far, found, rise }) {
  const n = Math.round(far), high = `高さ ＝ ${EYE} ＋ ${n} × tan${deg(up).toFixed(1)}°`;
  if (rise < 1) return sayTruth("計算中…", way === "foot" ? `距離 ＝ ${EYE} ÷ tan${deg(down).toFixed(2)}°` : `距離は、測って${n}m`, "");
  sayTruth(`高さ ${Math.round(found)}m`, way === "foot" ? `距離 ＝ ${EYE} ÷ tan${deg(down).toFixed(2)}° ＝ ${n}m\n${high}` : `距離は、測って${n}m\n${high}`, `正解は ${tall}m`);
}

function dash(pattern) { drawingContext.setLineDash(pattern); }

function person(h) {                             // 筒の面を集めた人。足元のまん中が (0, 0, 0)
  const tube = (list, sides) => {
    const at = ([y, r, x = 0], k) => [(x + r * Math.cos(k * TWO_PI / sides)) * h, y * h, r * Math.sin(k * TWO_PI / sides) * h];
    return list.slice(1).flatMap((b, i) => Array.from({ length: sides }, (_, k) => [at(list[i], k), at(list[i], k + 1), at(b, k + 1), at(b, k)]));
  };
  return [
    ...tube([[0.87, 0.03], [0.90, 0.055], [0.94, 0.062], [0.98, 0.045], [1, 0.01]], 8),
    ...tube([[0.48, 0.085], [0.62, 0.08], [0.76, 0.105], [0.82, 0.09], [0.87, 0.03]], 8),
    ...tube([[0, 0.035, -0.06], [0.25, 0.04, -0.055], [0.5, 0.05, -0.045]], 6),
    ...tube([[0, 0.035, 0.06], [0.25, 0.04, 0.055], [0.5, 0.05, 0.045]], 6),
    ...tube([[0.45, 0.02, -0.17], [0.63, 0.027, -0.15], [0.82, 0.035, -0.11]], 5),
    ...tube([[0.45, 0.02, 0.17], [0.63, 0.027, 0.15], [0.82, 0.035, 0.11]], 5),
  ];
}
const wires = (faces) => faces.flatMap(([a, b, c, d]) => [[a, b], [a, d], [b, d]]);

function label(words, x, y, ink, size, side = LEFT) {
  push();
  textSize(size);
  textAlign(side, CENTER);
  drawingContext.shadowColor = "#020a06";       // 線の上でも読めるように、文字のまわりを暗くする
  drawingContext.shadowBlur = 6;
  noStroke();
  fill(ink);
  for (let i = 0; i < 3; i++) text(words, x, y);
  pop();
}

function sayTruth(lead, detail, truth) {          // 3つめは、赤い字の答え合わせ
  stageSay(lead, detail);
  if (stage.el.foot.textContent !== (truth || "\u00a0")) stage.el.foot.textContent = truth || "\u00a0";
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
