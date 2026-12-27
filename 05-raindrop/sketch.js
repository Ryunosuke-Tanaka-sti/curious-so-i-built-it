// 空気を消したら、雨が時速700kmで降ってきた
// 左は空気がない世界、右は空気がある世界。同じ高さの雲から、同時に雨粒を落とします。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const START_HEIGHT = 2000;  // 雲の高さの最初の値（m）
const BUTTONS = [100, 1000, 2000];  // 雲の高さのボタン（m）
const SIZES = [["ふつうの雨 2mm", 2], ["ゲリラ豪雨 5mm", 5]];  // 雨粒の直径（mm）
const SHOW_SECONDS = 7;     // 右の雨粒が落ちきるまでを、何秒に縮めて見せるか
const BREAK_FROM = 40;      // ふつうの雨の何粒ぶんから、傘が壊れ始めるか（演出の値）
const BREAK_ALL = 1000;     // 何粒ぶんを超えると、人形ごと砕けるか（演出の値）
const EXAMPLES = [          // 速さの例（時速km。だいたいの値。遅い順に並べる）
  [15, "ママチャリ"],
  [21, "マラソン選手"],
  [30, "原付"],
  [60, "街を走る車"],
  [100, "高速道路の車"],
  [160, "メジャーの速球"],
  [320, "新幹線"],
  [500, "リニア"],
];
// ------------------------------------------

const GRAVITY = 9.8;
const USUAL = 2;            // くらべる「ふつうの雨」の直径（mm）
const DT = 0.002;           // 計算の1コマ（秒）
const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";
const PAPER = "#fcfbf6";
const CLOUD = 46;           // 雲の下の端（画面の上から何ピクセルか）
const WORDS = 122;          // 枠の下の、文字の高さ
let W = 0;                  // 絵の横幅
let PANEL = 300;            // 1つの世界の縦の長さ（ピクセル）。画面に合わせて決まる
let UMBRELLA = PANEL - 98;  // 傘のてっぺん。ここで着地

let drops = [];
let heightSlider;
let size = SIZES[0][1];     // 選んでいる雨粒の直径（mm）
let sizeButtons = [];
let running = false;
let rest = 0;               // まだ計算していない時間（秒）
let result = null;          // 今回の結果
let last = null;            // 前回の結果

// 空気の中での、雨粒の最高の速さ（m/秒）。大きさごとの実測に合わせた式（Atlas ほか 1973）
function topSpeed(mm) {
  return 9.65 - 10.3 * Math.exp(-0.6 * mm);
}

function setup() {
  const canvas = makeRows("空気を消したら、|雨が時速700kmで|降ってきた",
    `壊れ方は、大げさな演出です。ふつうの雨の${BREAK_FROM}粒ぶんで傘が壊れ始め、${BREAK_ALL.toLocaleString()}粒ぶんを超えると人形ごと砕ける、という境目は仮の値です。` +
    "計算では、雨粒はずっと同じ大きさで、風はなく、空気の濃さはどこでも同じとしました。雨粒は、見やすいように大きく描いています。" +
    "速さの例は、だいたいの値です。",
    { least: 300, most: 428, lead: 1, detail: 1 });
  canvas.elt.setAttribute("aria-label", "空気がない世界と、空気がある世界で、同じ高さの雲から雨粒を落とす絵");
  textFont("sans-serif");

  const row = stageRow();
  row.id = "first";
  const style = document.createElement("style");   // 広い所では「雨を降らせる」だけで1列使う
  style.textContent = "#first{flex-wrap:wrap}.wide #first button:first-child{flex-basis:100%}.tall #first button{font-size:.875em;height:3.15em}";
  document.head.append(style);
  mark(stageButton("雨を降らせる", start), true);
  sizeButtons = SIZES.map(([name, mm]) => stageButton(name, () => { choose(mm); start(); }));
  choose(size);
  stageRow();
  for (const h of BUTTONS) stageButton(h + "mから", () => { setLine(heightSlider, h); start(); });
  heightSlider = stageLine("雲の高さ", 10, 2000, START_HEIGHT, 10, (v) => v + "m", reset);
  windowResized();          // 部品がそろったので、大きさを合わせ直す
}

// 画面の大きさが決まったとき、変わったとき
function fitScene() {
  W = stage.frame;
  PANEL = Math.floor(stage.view) - WORDS;
  UMBRELLA = PANEL - 98;
  reset();
}

function choose(mm) {
  size = mm;
  sizeButtons.forEach((b, i) => mark(b, SIZES[i][1] === mm));
}

function reset() {
  running = false;
  rest = 0;
  if (result) last = result;
  result = null;
  drops = [
    { name: "空気なし", color: BLUE, top: Infinity },
    { name: "空気あり", color: RED, top: topSpeed(size) },
  ];
  for (const d of drops) {
    d.fallen = 0;           // 雲から落ちた距離（m）
    d.v = 0;                // 速さ（m/秒）。下向きがプラス
    d.landed = false;
    d.pieces = makeDoll(d.color);
    d.since = 0;            // 着地してからの時間（秒）
  }
}

function start() {
  reset();
  running = true;
}

// 主役はここ：速くなるほど空気が強く押し返し、最高の速さで重力とつりあう
function fall(d) {
  if (d.landed) return;
  const push = GRAVITY * (d.v / d.top) ** 2;  // 空気が押し返す分。空気なしなら 0
  d.v += (GRAVITY - push) * DT;
  d.fallen += d.v * DT;
  if (d.fallen >= heightSlider.valueAsNumber) {
    d.fallen = heightSlider.valueAsNumber;
    d.landed = true;
    breakDoll(d);
  }
}

// 最高の速さの 95% になるまでに落ちる距離（m）
function almostTop(top) {
  return -Math.log(1 - 0.95 ** 2) * top ** 2 / (2 * GRAVITY);
}

// 1粒のぶつかる勢い（運動エネルギー）が、空気の中を降るふつうの雨の何粒ぶんか
// 重さは直径の3乗、勢いは「重さ × 速さの2乗」で決まる
function usualDrops(d) {
  return (size / USUAL) ** 3 * (d.v / topSpeed(USUAL)) ** 2;
}

function dropsText(n) {
  const digits = 10 ** max(0, Math.floor(Math.log10(n)) - 1);  // 上から2けたに丸める
  return Math.round(Math.round(n / digits) * digits).toLocaleString() + "粒ぶん";
}

function fastForward() {
  return max(1, Math.round(heightSlider.valueAsNumber / drops[1].top / SHOW_SECONDS));
}

function kmh(v) {
  return Math.round(v * 3.6);
}

// 速さを例で言う。1割以内なら「くらい」、それより速ければ「より速い」
function likeWhat(speed) {
  const near = EXAMPLES.find(([v]) => Math.abs(speed - v) <= v * 0.1);
  if (near) return near[1] + "くらい";
  const slower = EXAMPLES.filter(([v]) => v < speed).pop();
  return slower ? slower[1] + "より速い" : "";
}

function draw() {
  if (stageChanged()) fitScene();
  if (running) {
    rest += min(deltaTime / 1000, 0.05) * fastForward();
    while (rest >= DT) {
      for (const d of drops) fall(d);
      rest -= DT;
    }
    if (drops.every((d) => d.landed)) {
      running = false;
      result = {
        height: heightSlider.valueAsNumber, size,
        speeds: drops.map((d) => kmh(d.v)),
      };
    }
  }
  drawScene();
  showMessage();
}

function showMessage() {
  let lead = "", detail = "";
  if (running) {
    const n = fastForward();
    lead = n > 1 ? `${n}倍の早送り` : "そのままの速さ";
  } else if (result) {
    const near = Math.round(almostTop(drops[1].top));
    lead = near < result.height
      ? `空気があると、約${near}mでほぼ最高速`
      : `まだ最高速の手前（約${near}mでほぼ最高速）`;
    if (last) detail = `前回（${last.height}m・${last.size}mm）は 時速${last.speeds[0]}km と ${last.speeds[1]}km`;
  }
  stageSay(lead, detail);
}

function drawScene() {
  const w = (W - 12) / 2;
  clear();
  scale(stage.k);
  drops.forEach((d, i) => {
    const left = i * (w + 12);
    const center = left + w / 2;
    const Y = (m) => map(m, 0, heightSlider.valueAsNumber, CLOUD, UMBRELLA);

    fill("#ffffff");
    stroke(INK);
    strokeWeight(2);
    rect(left + 1, 1, w - 2, PANEL - 2);

    // 落ちた跡
    const faint = color(d.color);
    faint.setAlpha(90);
    stroke(faint);
    strokeWeight(3);
    line(center, CLOUD, center, Y(d.fallen));

    drawCloud(center);
    if (d.landed) {
      const seconds = min(deltaTime / 1000, 0.05);
      d.since += seconds;
      for (const p of d.pieces) movePiece(p, seconds, w);
    }
    drawingContext.save();        // 破片が枠の外にはみ出さないようにする
    drawingContext.beginPath();
    drawingContext.rect(left + 2, 2, w - 4, PANEL - 4);
    drawingContext.clip();
    for (const p of d.pieces) drawPiece(p, center);
    drawingContext.restore();

    // 空気ありだけ：ほぼ最高速になった場所
    const near = almostTop(d.top);
    if (d.fallen >= near) {
      stroke(d.color);
      strokeWeight(2);
      line(center - 12, Y(near), center + 12, Y(near));
      noStroke();
      fill(d.color);
      textAlign(LEFT, CENTER);
      textSize(min(12, (w / 2 - 18) / 5));     // せまい画面でも、枠からはみ出さない大きさ
      text("ここで\nほぼ最高速", center + 16, constrain(Y(near), CLOUD + 16, UMBRELLA - 20));
    }

    // 雨粒（見やすいように大きく描いている）
    if (d.landed) {
      const long = map(d.v, 0, 200, 6, 60);  // しぶきの長さは、着地の速さに合わせる
      const splash = color(d.color);
      if (d.pieces.some((p) => p.loose)) splash.setAlpha(255 * max(0, 1 - d.since * 2));
      stroke(splash);
      strokeWeight(2);
      for (const a of [200, 225, 250, 290, 315, 340]) {
        const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
        line(center + c * 5, UMBRELLA + s * 5, center + c * (5 + long), UMBRELLA + s * (5 + long));
      }
    } else if (d.fallen > 0) {
      noStroke();
      fill(d.color);
      circle(center, Y(d.fallen), 6 + size * 2);
    }

    noStroke();
    fill(INK);
    textAlign(CENTER, CENTER);
    textSize(14);
    text(d.name, center, PANEL + 16);
    textSize(20);
    fill(d.landed ? d.color : INK);
    text("時速 " + kmh(d.v) + "km", center, PANEL + 42);
    textSize(14);
    text(likeWhat(kmh(d.v)), center, PANEL + 66);
    if (d.landed) {
      fill(INK);
      textSize(min(14, w / 12.4));
      text("当たる勢いは、ふつうの雨", center, PANEL + 90);
      textSize(20);
      text(dropsText(usualDrops(d)), center, PANEL + 111);
    }
  });
}

function drawCloud(x) {
  noStroke();
  fill("#c9ced8");
  ellipse(x - 26, CLOUD - 16, 44, 26);
  ellipse(x + 26, CLOUD - 16, 44, 26);
  ellipse(x, CLOUD - 22, 52, 36);
  rect(x - 30, CLOUD - 14, 60, 11);
}

// ---- ポリゴンの人形 ----
// 三角形の集まり。座標は、傘のてっぺんを (0, 0) とした位置（ピクセル）。足の裏が y = 96
function makeDoll(umbrellaColor) {
  const u = umbrellaColor, body = "#8793b5", skin = "#c3cadd", leg = "#5b688f";
  const shapes = [
    [u, [-46, 26], [-32, 9], [-23, 21]], [u, [-32, 9], [-12, 1], [-23, 21]],
    [u, [-12, 1], [-23, 21], [0, 25]], [u, [-12, 1], [12, 1], [0, 25]],
    [u, [12, 1], [0, 25], [23, 21]], [u, [12, 1], [32, 9], [23, 21]],
    [u, [32, 9], [46, 26], [23, 21]],
    [INK, [-1.5, 24], [1.5, 24], [1.5, 64]], [INK, [-1.5, 24], [1.5, 64], [-1.5, 64]],
    [body, [-27, 52], [-5, 52], [-16, 61]], [body, [-27, 52], [-16, 61], [-23, 73]],
    [body, [-5, 52], [-16, 61], [-9, 73]], [body, [-16, 61], [-23, 73], [-9, 73]],
    [skin, [-6, 52], [-6, 59], [2, 59]], [skin, [-6, 52], [2, 59], [3, 54]],
    [skin, [-27, 52], [-33, 70], [-28, 71]], [skin, [-27, 52], [-28, 71], [-24, 60]],
    [leg, [-23, 73], [-16, 73], [-21, 96]], [leg, [-23, 73], [-21, 96], [-28, 96]],
    [leg, [-16, 73], [-9, 73], [-4, 96]], [leg, [-16, 73], [-4, 96], [-11, 96]],
  ];
  for (let i = 0; i < 6; i++) {   // 頭は六角形
    const at = (k) => [-16 + 11 * Math.cos(k * Math.PI / 3), 40 + 11 * Math.sin(k * Math.PI / 3)];
    shapes.push([skin, [-16, 40], at(i), at(i + 1)]);
  }
  const pieces = [];
  for (const [base, a, b, c] of shapes) {
    const m = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];   // 半分に割って、破片を細かくする
    for (const corners of [[a, b, m], [a, m, c]]) {
      const x = (corners[0][0] + corners[1][0] + corners[2][0]) / 3;
      const y = (corners[0][1] + corners[1][1] + corners[2][1]) / 3;
      const light = [0, 0.18, 0.34, 0.1, 0.26][pieces.length % 5];   // 面ごとに明るさを変える
      pieces.push({
        x, y, vx: 0, vy: 0, angle: 0, spin: 0, loose: false,
        umbrella: base === u || base === INK,
        corners: corners.map(([p, q]) => [p - x, q - y]),
        paint: lerpColor(color(base), color("#ffffff"), light),
      });
    }
  }
  return pieces;
}

// 勢いが強いほど、傘が当たった所からたくさん壊れる。強すぎると、人形ごと砕ける
function breakDoll(d) {
  const drops = usualDrops(d);
  const power = constrain(Math.log(drops / BREAK_FROM) / Math.log(BREAK_ALL / BREAK_FROM), 0, 1.5);
  const target = d.pieces.filter((p) => p.umbrella || drops > BREAK_ALL);
  const order = target.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  for (const p of order.slice(0, Math.round(order.length * min(1, power * 1.4)))) {
    const speed = (60 + 110 * power) * random(0.5, 1.2);
    const angle = Math.atan2(p.y + 12, p.x) + random(-0.5, 0.5);
    p.loose = true;
    p.vx = speed * Math.cos(angle);
    p.vy = speed * Math.sin(angle) - 60 * power;
    p.spin = random(-9, 9);
  }
}

function movePiece(p, seconds, w) {
  if (!p.loose) return;
  const floor = PANEL - 5 - UMBRELLA, side = w / 2 - 8;
  p.vy += 500 * seconds;
  p.x += p.vx * seconds;
  p.y += p.vy * seconds;
  p.angle += p.spin * seconds;
  if (Math.abs(p.x) > side) {
    p.x = constrain(p.x, -side, side);
    p.vx *= -0.5;
  }
  if (p.y > floor) {
    p.y = floor;
    p.vy *= -0.35;
    p.vx *= 0.6;
    p.spin *= 0.5;
  }
}

function drawPiece(p, center) {
  push();
  translate(center + p.x, UMBRELLA + p.y);
  rotate(p.angle);
  fill(p.paint);
  stroke(p.paint);
  strokeWeight(0.7);
  strokeJoin(ROUND);
  triangle(...p.corners.flat());
  pop();
}

function mark(button, on) { button.setAttribute("aria-pressed", on); }

// ---- 共通の形：ブログに埋め込めるデモの枠 ----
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

// ---- 追加の部品：ボタンの列やスライダーが多いデモ用 ----
// 右側（スマホでは絵の下）に、ボタンの列、スライダー、結果の一言を上から順に積む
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
