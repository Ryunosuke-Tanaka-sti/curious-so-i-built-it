// この人の身長、計算できる？
// 監視カメラの映像を緑の線の立体に変えて、計算に必要な情報だけを出します。身長は出しません（答えは記事の後半で）。
// 映像も立体も、コードで作った作り物です。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。どれも仮の値 ----
const CAMERA = 2.6;         // カメラの高さ（m）
const TILT = 22;            // カメラが下を向いている角度（度）
const VIEW = 72;            // カメラに写る横の広さ（度）
const SHOT = 640;           // 映像の横の細かさ（ピクセル）
const DOOR = [2.0, 8];      // 奥のドアの高さ（m）と、カメラからの距離（m）
const FIRST = 1.75;         // 最初の人の身長（m）
const SIDE = 0.35;          // 人が立つ、左右の位置（m）
// ------------------------------------------

const GREEN = [70, 255, 140];
const AMBER = "#ffc24a", SKY = "#8fdcff", RED = "#ff5a4f";
const INK = "#26345c", PAPER = "#fcfbf6";
const [SCAN, LOCK, TURN, DONE] = [1.3, 1.4, 2.4, 6.2];   // 動きが始まる時刻（秒）
const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;

let W = 0, HIGH = 340, focus, photo, view, answer;
const tall = FIRST, away = 4;
let time = -1, swing = 0, dragX = null, button;       // time がマイナスのあいだは、映像のまま待つ

function setup() {
  const canvas = makeRows("この人の身長、|計算できる？",
    "映像も立体も、コードで作った作り物です。映像から立体が、自動でできるわけではありません。" +
    `カメラの高さ${CAMERA}m、下向き${TILT}度、写る横の広さ${VIEW}度、人の立つ場所と身長は仮の値です。床は平らで、人はまっすぐ立ち、レンズのゆがみはなしにしています。`,
    { least: 290, most: 400, lead: 1, detail: 3 });
  canvas.elt.setAttribute("aria-label", "監視カメラの映像が緑の線の立体に変わり、カメラの高さと、人の足元と頭を見下ろす角度が出る絵");
  listen(stageTouch());
  textFont("monospace");
  sayTruth("", "", "");
  stageRow();
  button = stageButton("解析する", start);
  windowResized();
  // 画面に入ったら、1回だけ自動で動く。動きを減らす設定の人には、動かさない
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    new IntersectionObserver((seen, watch) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      watch.disconnect();
      setTimeout(() => { if (time < 0) start(); }, 1200);
    }, { threshold: 0.6 }).observe(canvas.elt);
}

function fitScene() {
  W = stage.frame;
  HIGH = Math.floor(stage.view);
  focus = W / 2 / Math.tan(rad(VIEW / 2));
  build();
}

function start() { time = 0; swing = 0; }

// ---- 映像の、上から何ピクセル目に写るか。まん中が 0 で、下がプラス。1ピクセルより細かい所は残らない ----
function row(y, z) {
  const down = Math.atan2(CAMERA - y, z) - rad(TILT);
  return Math.round(SHOT / 2 / Math.tan(rad(VIEW / 2)) * Math.tan(down));
}
// 逆に、映像のピクセルから、見下ろす角度に戻す
function look(px) { return rad(TILT) + Math.atan(px * Math.tan(rad(VIEW / 2)) / (SHOT / 2)); }

function build() {
  answer = { foot: look(row(0, away)), head: look(row(tall, away)) };   // 足元と、頭のてっぺんを見下ろす角度
  if (photo) photo.remove();
  photo = createGraphics(W, HIGH);
  photo.pixelDensity(pixelDensity() * stage.k);
  drawPhoto(photo);
}

// ---- カメラ。映像の向きから、横から見る向きへ回りこむ ----
function setView(go) {
  const mid = [0, 1.0, 3.9], far = 7.4, turn = swing + (go === 1 ? Math.sin((time - TURN) * 0.5) * 0.06 : 0);
  const end = [mid[0] + Math.cos(turn - 0.12) * far, 2.5, mid[2] + Math.sin(turn - 0.12) * far];
  const start = [0, CAMERA, 0], ahead = [0, CAMERA - Math.tan(rad(TILT)) * 4, 4];
  const at = start.map((v, i) => lerp(v, end[i], go));
  const to = ahead.map((v, i) => lerp(v, mid[i], Math.sqrt(go)));
  const f = unit(to.map((v, i) => v - at[i]));
  const r = unit([f[2], 0, -f[0]]);
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  view = { at, f, r, u, go, zoom: lerp(1, 1.12, go), cy: lerp(HIGH / 2, HIGH * 0.52, go) };
}
function unit(v) { const n = Math.hypot(...v); return v.map((a) => a / n); }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function toEye(p) { const d = p.map((v, i) => v - view.at[i]); return [dot3(d, view.r), dot3(d, view.u), dot3(d, view.f)]; }
function flat([x, y, z]) { return [W / 2 + x * focus * view.zoom / z, view.cy - y * focus * view.zoom / z]; }
function spot(p) { return flat(toEye(p)); }
function edge(p, q) {                           // カメラの後ろに回った分は切り落とす
  let a = toEye(p), b = toEye(q);
  const near = 0.3;
  if (a[2] < near && b[2] < near) return;
  if (a[2] < near) a = a.map((v, i) => lerp(v, b[i], (near - a[2]) / (b[2] - a[2])));
  if (b[2] < near) b = b.map((v, i) => lerp(v, a[i], (near - b[2]) / (a[2] - b[2])));
  line(...flat(a), ...flat(b));
}
function step(from, long) { const t = constrain((time - from) / long, 0, 1); return t * t * (3 - 2 * t); }

function draw() {
  if (stageChanged()) fitScene();
  if (time >= 0) time += min(deltaTime / 1000, 0.05);
  setView(time < 0 ? 0 : step(TURN, 1.6));
  clear();
  scale(stage.k);
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(0, 0, W, HIGH);
  drawingContext.clip();
  background("#020a06");
  if (time < 0) {
    image(photo, 0, 0, W, HIGH);
    label("CAM 03", 8, 14, "#e6efe9", 12);
    if (frameCount % 60 < 40) label("● REC", W - 8, 14, RED, 12, RIGHT);
  } else {
    drawWire();
    if (time < SCAN) drawScan();
    drawLock();
    drawRays();
    drawHud();
  }
  drawingContext.restore();
  const words = time < 0 ? "解析する" : "もう一度";
  if (button.textContent !== words) button.textContent = words;
  showMessage();
}

function glow(ink, alpha, weight, action) {
  noFill();
  stroke(...ink, alpha * 0.16); strokeWeight(weight + 4); action();
  stroke(...ink, alpha); strokeWeight(weight); action();
}
const all = (lines) => lines.forEach((l) => edge(...l));

function drawWire() {
  noFill();
  stroke(...GREEN, 48); strokeWeight(1);
  for (let x = -2.5; x <= 2.5; x += 0.5) edge([x, 0, 0], [x, 0, DOOR[1]]);
  for (let z = 0; z <= DOOR[1]; z += 0.5) edge([-2.5, 0, z], [2.5, 0, z]);
  stroke(...GREEN, lerp(120, 45, view.go));
  all(ROOM.flatMap((b) => box3(...b)));
  stroke(...GREEN, 90);
  all(box3(-2.5, 2.5, 0, 2.9, DOOR[1], DOOR[1]));
  glow(GREEN, 130, 1.2, () => all(box3(-1.2, -0.3, 0, DOOR[0], DOOR[1], DOOR[1])));
  stroke(255, 194, 74, 235); strokeWeight(0.8);
  all(wires(person(tall)).map((l) => l.map(([a, b, c]) => [a + SIDE, b, c + away])));
}

function drawScan() {
  const y = HIGH * (1 - step(0, SCAN - 0.1));
  drawingContext.drawImage(photo.elt, 0, 0, photo.elt.width, photo.elt.height * y / HIGH, 0, 0, W, y);
  for (let i = 0; i < 34; i++) { stroke(...GREEN, 130 - i * 3.8); strokeWeight(1); line(0, y + i, W, y + i); }
  stroke(210, 255, 225); strokeWeight(2); line(0, y, W, y);
}

function drawLock() {
  if (time < LOCK || view.go > 0.02) return;
  const grow = (1 - step(LOCK, 0.4)) * 40;
  const [x, foot] = spot([SIDE, 0, away]), [, head] = spot([SIDE, tall, away]);
  const half = (foot - head) * 0.24;
  corner(x - half - grow, head - 5 - grow, x + half + grow, foot + 5 + grow, AMBER);
}

function drawRays() {
  const show = step(TURN + 0.7, 1);
  if (show <= 0) return;
  const eye = [0, CAMERA, 0], reach = (p) => eye.map((v, i) => lerp(v, p[i], show));
  const head = [SIDE, tall, away], foot = [SIDE, 0, away], base = spot([0, 0, 0]);
  glow([150, 220, 255], 160, 1.4, () => { edge([0, 0, 0], eye); all(box3(-0.12, 0.12, CAMERA - 0.1, CAMERA + 0.1, -0.2, 0.1)); });
  drawingContext.setLineDash([5, 5]);
  stroke(150, 220, 255, 170); strokeWeight(1.2);
  edge(eye, [0, CAMERA, lerp(0, 7.6, show)]);
  drawingContext.setLineDash([]);
  if (show === 1) label(`${CAMERA}m`, base[0], base[1] + 16, "#d7f0ff", 15, CENTER);
  const low = step(TURN + 1.6, 0.5), high = step(TURN + 2.3, 0.5);     // 足元、頭の順に出す
  if (low > 0) glow([143, 220, 255], 240 * low, 1.4, () => edge(eye, reach(foot)));
  if (high > 0) glow([255, 194, 74], 240 * high, 1.4, () => edge(eye, reach(head)));
  if (low === 1) {
    arc3(answer.foot, 0.95, SKY);
    const [bx, by] = spot([0, CAMERA - Math.sin(answer.foot) * 1.05, Math.cos(answer.foot) * 1.05]);
    label(`足元 ${deg(answer.foot).toFixed(0)}°`, bx - 2, by + 22, SKY, 15, bx < 90 ? LEFT : CENTER);
  }
  if (high === 1) {
    arc3(answer.head, 1.7, AMBER);
    const [ax, ay] = spot([0, CAMERA, 1.75]);
    label(`頭 ${deg(answer.head).toFixed(0)}°`, ax, ay - 13, AMBER, 15);
  }
  if (time > DONE - 0.6) {                       // 身長は出さない
    const [x, y] = spot([SIDE, 0, away + 0.45]), [, up] = spot([SIDE, tall, away + 0.45]);
    glow([255, 90, 79], 230, 1.6, () => { line(x, y, x, up); line(x - 4, y, x + 4, y); line(x - 4, up, x + 4, up); });
    if (frameCount % 70 < 50) label("？cm", x + 10, (y + up) / 2, RED, 24);
  }
}
function arc3(angle, r, ink) {                   // カメラの水平線から、見下ろす角度
  stroke(ink); strokeWeight(1.6);
  for (let i = 0; i < 12; i++) {
    const at = (k) => [0, CAMERA - Math.sin(angle * k / 12) * r, Math.cos(angle * k / 12) * r];
    edge(at(i), at(i + 1));
  }
}

function drawHud() {
  stroke(0, 0, 0, 60); strokeWeight(1);
  for (let y = 0; y < HIGH; y += 3) line(0, y, W, y);
  const states = [[0, "スキャン中"], [LOCK, "人物を固定"], [TURN, "横から見る"], [DONE, "指で回せます"]];
  label(states.filter(([t]) => time >= t).pop()[1], 8, 14, "#7dffb0", 12);
}

function showMessage() {
  if (time < 0) return sayTruth("監視カメラに、人が1人。", "身長は、映っていません。", "");
  if (time < DONE) return sayTruth("解析中…", "計算に使う情報だけを残す", "");
  sayTruth("わかるのは、この3つだけ。", `カメラの高さ ${CAMERA}m\n足元を見下ろす角度 ${deg(answer.foot).toFixed(0)}°\n頭を見下ろす角度 ${deg(answer.head).toFixed(0)}°`, "身長は、何cm？");
}

function listen(el) {
  el.addEventListener("pointerdown", (e) => { dragX = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (dragX === null) return;
    if (time > DONE) swing = constrain(swing - (e.clientX - dragX) / stage.k * 0.008, -1, 0.9);
    dragX = e.clientX;
  });
  for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, () => { dragX = null; });
}

// ---- 部屋と人の形 ----
const ROOM = [[-2.5, -1.6, 0, 1.35, 2.2, 6.6], [-2.5, -1.6, 0.68, 0.68, 2.2, 6.6], [1.6, 2.5, 0, 1.35, 2.2, 6.6], [1.6, 2.5, 0.68, 0.68, 2.2, 6.6]];
function box3(x0, x1, y0, y1, z0, z1) {
  const p = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], q = p.map(([x, , z]) => [x, y1, z]);
  return p.flatMap((a, i) => [[a, p[(i + 1) % 4]], [q[i], q[(i + 1) % 4]], [a, q[i]]]);
}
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

// ---- 監視カメラの映像を描く ----
function drawPhoto(g) {
  randomSeed(7);
  setView(0);
  const face = (points, ink) => {                // カメラの後ろに回った角は、手前で切る
    const cut = [], eye = points.map(toEye), near = 0.2;
    eye.forEach((a, i) => {
      const b = eye[(i + 1) % eye.length];
      if (a[2] >= near) cut.push(a);
      if ((a[2] >= near) !== (b[2] >= near)) cut.push(a.map((v, k) => lerp(v, b[k], (near - a[2]) / (b[2] - a[2]))));
    });
    if (cut.length < 3) return;
    g.fill(ink); g.beginShape(); cut.forEach((p) => g.vertex(...flat(p))); g.endShape(CLOSE);
  };
  g.background("#1b211f");
  g.noStroke();
  const D = DOOR[1];
  face([[-2.5, 0, 0], [2.5, 0, 0], [2.5, 0, D], [-2.5, 0, D]], "#7d8a83");
  for (let x = -2.5; x < 2.5; x += 0.5) for (let z = 0; z < D; z += 0.5)
    if ((x + z) * 2 % 2 === 0) face([[x, 0, z], [x + .5, 0, z], [x + .5, 0, z + .5], [x, 0, z + .5]], "#74817a");
  face([[-2.5, 0, 0], [-2.5, 2.9, 0], [-2.5, 2.9, D], [-2.5, 0, D]], "#4d5853");
  face([[2.5, 0, 0], [2.5, 2.9, 0], [2.5, 2.9, D], [2.5, 0, D]], "#4d5853");
  face([[-2.5, 0, D], [2.5, 0, D], [2.5, 2.9, D], [-2.5, 2.9, D]], "#5f6b65");
  face([[-1.28, 0, D], [-0.22, 0, D], [-0.22, DOOR[0] + .08, D], [-1.28, DOOR[0] + .08, D]], "#2c3431");
  face([[-1.2, 0, D], [-0.3, 0, D], [-0.3, DOOR[0], D], [-1.2, DOOR[0], D]], "#b9c8c0");
  face([[-0.45, 0.95, D], [-0.38, 0.95, D], [-0.38, 1.15, D], [-0.45, 1.15, D]], "#2c3431");
  for (const s of [-1, 1]) {
    const x = 1.6 * s, y = 1.35;
    face([[x, 0, 2.2], [x, y, 2.2], [x, y, 6.6], [x, 0, 6.6]], "#39423e");
    for (let z = 2.25; z < 6.5; z += 0.27) for (const b of [0.1, 0.75])
      face([[x, b, z], [x, b + random(.3, .5), z], [x, b + .4, z + .22], [x, b, z + .22]], random(["#9fb0a7", "#6f7d76", "#c2cec7", "#59655f", "#8a6f66"]));
    face([[x, y, 2.2], [2.5 * s, y, 2.2], [2.5 * s, y, 6.6], [x, y, 6.6]], "#8b9891");
    face([[x, 0, 2.2], [2.5 * s, 0, 2.2], [2.5 * s, y, 2.2], [x, y, 2.2]], "#4a544f");
  }
  const oval = Array.from({ length: 16 }, (_, k) => [SIDE + Math.cos(k * TWO_PI / 16) * .3, 0, away + Math.sin(k * TWO_PI / 16) * .22]);
  face(oval, "#4f5a55");
  person(tall).map((f) => f.map(([a, b, c]) => [a + SIDE, b, c + away]))
    .map((f) => [f, Math.hypot(f[0][0], f[0][1] - CAMERA, f[0][2])]).sort((a, b) => b[1] - a[1])
    .forEach(([f]) => {
      const u = f[1].map((v, i) => v - f[0][i]), v = f[3].map((w, i) => w - f[0][i]);
      const n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((q) => q + 1e-9));
      const lit = 20 + 26 * Math.abs(n[0]), skin = f[0][1] > tall * 0.86 ? 34 : 0;
      face(f, g.color(lit + skin, lit + 4 + skin, lit + 5 + skin));
    });
  g.noFill();
  for (let i = 0; i < 26; i++) { g.stroke(0, 0, 0, 7); g.strokeWeight(i * 5); g.rect(-8, -8, W + 16, HIGH + 16, 20); }   // 四すみを暗く
  g.strokeWeight(1);
  for (let y = 0; y < HIGH; y += 3) { g.stroke(0, 0, 0, 34); g.line(0, y, W, y); }
  for (let i = 0; i < 7000; i++) { g.stroke(random() < 0.5 ? 255 : 0, 20); g.point(random(W), random(HIGH)); }
}

// ---- 部品 ----
function corner(l, a, r, b, ink) {              // 四すみのかぎかっこ
  stroke(ink);
  strokeWeight(1.8);
  const n = min(9, (r - l) / 3);
  for (const [x, y, sx, sy] of [[l, a, 1, 1], [r, a, -1, 1], [l, b, 1, -1], [r, b, -1, -1]]) {
    line(x, y, x + n * sx, y);
    line(x, y, x, y + n * sy);
  }
}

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
