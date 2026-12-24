// ゲームのジャンプ、重力いくつ？
// 左は現実の重力、右は選んだ重力。同じ高さから、同時に飛び降ります。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const REAL_GRAVITY = 9.8;   // 左の重力（地球）
const START_GRAVITY = 60;   // 右の重力の最初の値
const START_HEIGHT = 2;     // 台の高さの最初の値（m）
const BUTTONS = [           // 1行足すと、ボタンが増えます
  ["月", 1.6],
  ["地球", 9.8],
  ["ゲーム風", 60],         // 仮の値。特定のゲームの実測ではない
];
// ------------------------------------------

const DT = 0.001;           // 計算の1コマ（秒）
const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";

let players = [];
let gravitySlider, heightSlider, gravityLabel, heightLabel;
let falling = false;
let rest = 0;               // まだ計算していない時間（秒）

function setup() {
  document.body.style.cssText =
    "margin:0;padding:12px;background:#fcfbf6;color:" + INK + ";font:16px/1.5 sans-serif";
  const canvas = createCanvas(min(windowWidth - 24, 480), 300);
  canvas.style("display", "block");
  textFont("sans-serif");

  const row = makeRow();
  makeButton(row, "飛び降りる", drop, true);
  for (const [name, g] of BUTTONS) {
    makeButton(row, name, () => { gravitySlider.value(g); drop(); });
  }
  [gravitySlider, gravityLabel] = makeSlider("右の重力", 1, 80, START_GRAVITY, 0.1);
  [heightSlider, heightLabel] = makeSlider("台の高さ", 0.5, 4, START_HEIGHT, 0.1);
  reset();
}

function reset() {
  falling = false;
  rest = 0;
  players = [
    { g: REAL_GRAVITY, color: BLUE },
    { g: gravitySlider.value(), color: RED },
  ];
  for (const p of players) {
    p.y = heightSlider.value();  // 足の高さ（m）。台の上から始まる
    p.v = 0;                // 速さ（m/秒）。上向きがプラス
    p.time = 0;             // 飛び降りてからの時間（秒）
    p.landed = false;
    p.trail = [];
  }
}

function drop() {
  reset();
  falling = true;
}

// 主役はこの2行：速さは重力のぶん減り、高さは速さのぶん変わる
function move(p) {
  p.v -= p.g * DT;
  p.y += p.v * DT;

  p.time += DT;
  if (p.time >= p.trail.length * 0.05) p.trail.push(p.y);  // 0.05秒ごとの足あと
  if (p.y <= 0) {
    p.y = 0;
    p.landed = true;
  }
}

function draw() {
  if (falling) {
    rest += min(deltaTime / 1000, 0.05);
    while (rest >= DT) {
      for (const p of players) if (!p.landed) move(p);
      rest -= DT;
    }
    if (players.every((p) => p.landed)) falling = false;
  }
  gravityLabel.html(gravitySlider.value().toFixed(1));
  heightLabel.html(heightSlider.value().toFixed(1) + "m");
  drawScene();
}

function drawScene() {
  const ground = 236;
  const meter = 48;         // 1m を何ピクセルで描くか
  background("#fcfbf6");

  textSize(12);
  textAlign(LEFT, CENTER);
  for (let m = 1; m <= 4; m++) {
    stroke("#d5e3ee");
    line(30, ground - m * meter, width, ground - m * meter);
    noStroke();
    fill(INK);
    text(m + "m", 2, ground - m * meter);
  }
  stroke(INK);
  line(0, ground, width, ground);

  noStroke();
  textAlign(CENTER, CENTER);
  players.forEach((p, i) => {
    const x = width * (i === 0 ? 0.35 : 0.75);
    const y = ground - p.y * meter;
    fill(INK);
    rect(x - 62, ground - heightSlider.value() * meter, 52, 4);  // 台
    fill(p.color);
    for (const t of p.trail) circle(x + 28, ground - t * meter, 5);
    rect(x - 14, y - 34, 28, 34, 7);
    fill(255);
    circle(x - 5, y - 21, 4);
    circle(x + 6, y - 21, 4);
    fill(INK);
    textSize(14);
    text("重力 " + p.g.toFixed(1), x, ground + 18);
    textSize(20);
    text(p.time > 0 ? p.time.toFixed(2) + "秒" : "–", x, ground + 44);
  });
}

// ---- ボタンとスライダーを作る ----
function makeRow() {
  const row = createDiv();
  row.style("display:flex;gap:8px;align-items:center;margin:8px 0;max-width:480px");
  return row;
}

function makeButton(row, name, action, main = false) {
  const b = createButton(name);
  b.parent(row);
  b.style(
    (main ? "flex:1.7" : "flex:1") + ";min-height:46px;padding:0 4px;font:inherit;border-radius:4px;cursor:pointer;" +
    "border:1.5px solid " + INK + ";" +
    (main ? "background:" + INK + ";color:#fff" : "background:none;color:" + INK)
  );
  b.elt.onclick = action;   // キーボードでも押せるように click で受ける
}

function makeSlider(name, from, to, value, step) {
  const row = makeRow();
  const slider = createSlider(from, to, value, step);
  const label = createElement("label", name);
  const number = createSpan("");
  label.parent(row);
  slider.parent(row);
  number.parent(row);
  slider.id("s-" + from + "-" + to);
  label.attribute("for", slider.id());
  slider.style("flex:1;min-width:0;height:32px");
  number.style("width:48px;text-align:right");
  slider.input(reset);
  return [slider, number];
}
