// ホッピングは、乗っているだけで跳び続ける？
// 左は理想（何も失わない）、右は現実（空気抵抗と、ばねの損失がある）。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。数字はどれも仮の値 ----
const START_SPRING = 12000; // ばねの硬さの最初の値（N/m。1m縮めるのに要る力）
const WEIGHT = 50;          // 乗る人の重さ（kg）
const PUSH = 200;           // 踏む力（N）
const START_HEIGHT = 0.3;   // 最初の高さ（m）
const HOPS = 8;             // 何回はねたら止めるか
const AIR = 0.36;           // 空気抵抗の大きさ（力 = AIR × 速さ × 速さ）
const KEEP = 0.95;          // ばねの損失。はねるたびに残る速さ（1なら減らない）
// ------------------------------------------

const GRAVITY = 9.8;
const DT = 0.0005;          // 計算の1コマ（秒）
const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";

let hoppers = [];
let springSlider, springLabel, message;
let pushButtons = [];
const losses = { "空気抵抗": true, "ばねの損失": true };  // 右だけに効く
let pushing = false;
let running = false;
let rest = 0;               // まだ計算していない時間（秒）

function setup() {
  document.body.style.cssText =
    "margin:0;padding:12px;background:#fcfbf6;color:" + INK + ";font:16px/1.5 sans-serif";
  const canvas = createCanvas(min(windowWidth - 24, 480), 330);
  canvas.style("display", "block");
  textFont("sans-serif");

  message = createDiv("");
  message.style("min-height:24px;max-width:480px;font-weight:bold");
  const row = makeRow();
  pushButtons = [
    makeButton(row, "ただ乗る", () => start(false)),
    makeButton(row, "伸びるとき踏む", () => start(true)),
  ];
  choose(false);
  const row2 = makeRow();
  createSpan("現実だけ").parent(row2);
  for (const name of Object.keys(losses)) {
    const b = makeButton(row2, name, () => {
      losses[name] = !losses[name];
      mark(b, losses[name]);
      reset();
    });
    mark(b, losses[name]);
  }
  [springSlider, springLabel] = makeSlider("ばねの硬さ", 7000, 20000, START_SPRING, 1000);
  reset();
}

function reset() {
  running = false;
  rest = 0;
  hoppers = [
    { name: "理想", color: BLUE, air: 0, keep: 1 },
    { name: "現実", color: RED, air: losses["空気抵抗"] ? AIR : 0, keep: losses["ばねの損失"] ? KEEP : 1 },
  ];
  for (const p of hoppers) {
    p.k = springSlider.value();
    p.y = START_HEIGHT;     // ばねの先の高さ（m）。マイナスのぶんだけ、ばねが縮んでいる
    p.v = 0;                // 速さ（m/秒）。上向きがプラス
    p.hops = 0;
    p.top = START_HEIGHT;   // いちばん最近のてっぺん
    p.done = false;
  }
}

function mark(button, on) {
  button.style("background", on ? INK : "transparent");
  button.style("color", on ? "#fff" : INK);
  button.attribute("aria-pressed", String(on));
}

function choose(push) {
  pushing = push;
  mark(pushButtons[0], !push);
  mark(pushButtons[1], push);
}

function start(push) {
  reset();
  choose(push);
  running = true;
}

// 主役はこの1行：ばねの力 = 硬さ × 縮み
function move(p) {
  const shrink = max(0, -p.y);
  let force = p.k * shrink;
  if (pushing && shrink > 0 && p.v > 0) force += PUSH;  // 伸びるときだけ踏む
  force -= p.air * p.v * abs(p.v);                      // 空気抵抗は、動きと逆向き

  const before = { y: p.y, v: p.v };
  p.v += (force / WEIGHT - GRAVITY) * DT;
  p.y += p.v * DT;
  if (before.y < 0 && p.y >= 0) p.v *= p.keep;              // 地面を離れた
  if (p.y > 0 && before.v > 0 && p.v <= 0) {                // てっぺん
    p.top = p.y;
    p.hops++;
    if (p.hops >= HOPS) p.done = true;
  }
}

function draw() {
  if (running) {
    rest += min(deltaTime / 1000, 0.05);
    while (rest >= DT) {
      for (const p of hoppers) if (!p.done) move(p);
      rest -= DT;
    }
    if (hoppers.every((p) => p.done)) running = false;
  }
  springLabel.html(springSlider.value());
  drawScene();
}

function drawScene() {
  const ground = 270;
  const meter = 90;         // 1m を何ピクセルで描くか
  const spring = 0.9;       // ばねの、縮んでいないときの長さ（m）
  background("#fcfbf6");

  textSize(12);
  textAlign(LEFT, CENTER);
  for (let m = 0.5; m <= 1; m += 0.5) {
    stroke("#d5e3ee");
    line(38, ground - m * meter, width, ground - m * meter);
    noStroke();
    fill(INK);
    text(m.toFixed(1) + "m", 2, ground - m * meter);
  }
  stroke(INK);
  line(0, ground, width, ground);

  hoppers.forEach((p, i) => {
    const x = width * (i === 0 ? 0.35 : 0.75);
    const foot = ground - max(0, p.y) * meter;
    const seat = ground - (p.y + spring) * meter;

    // ばね（硬いほど太い線）
    noFill();
    stroke(INK);
    strokeWeight(map(p.k, 7000, 20000, 1.5, 4));
    beginShape();
    for (let n = 0; n <= 12; n++) {
      const side = n === 0 || n === 12 ? 0 : n % 2 ? 9 : -9;
      vertex(x + side, lerp(foot, seat, n / 12));
    }
    endShape();
    strokeWeight(1);

    // 乗る人
    noStroke();
    fill(INK);
    rect(x - 20, seat - 3, 40, 4);
    fill(p.color);
    rect(x - 14, seat - 37, 28, 34, 7);
    fill(255);
    circle(x - 5, seat - 24, 4);
    circle(x + 6, seat - 24, 4);

    // 最近のてっぺん
    stroke(p.color);
    line(x - 34, ground - p.top * meter, x + 34, ground - p.top * meter);
    noStroke();
    fill(INK);
    textAlign(CENTER, CENTER);
    textSize(14);
    text(p.name, x, ground + 18);
    textSize(20);
    text(p.hops > 0 ? p.hops + "回目 " + p.top.toFixed(2) + "m" : "–", x, ground + 44);
  });

  let line1 = "";
  if (hoppers.every((p) => p.done)) {
    const [ideal, real] = hoppers.map((p) => Math.round(p.top / START_HEIGHT * 100));
    line1 = `最初の高さの、理想は ${ideal}%、現実は ${real}%`;
  }
  if (message.html() !== line1) message.html(line1);
}

// ---- ボタンとスライダーを作る ----
function makeRow() {
  const row = createDiv();
  row.style("display:flex;gap:8px;align-items:center;margin:8px 0;max-width:480px");
  return row;
}

function makeButton(row, name, action) {
  const b = createButton(name);
  b.parent(row);
  b.style(
    "flex:1;min-height:46px;padding:0 4px;font:inherit;border-radius:4px;cursor:pointer;" +
    "border:1.5px solid " + INK
  );
  b.elt.onclick = action;   // キーボードでも押せるように click で受ける
  return b;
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
  number.style("width:56px;text-align:right");
  slider.input(reset);
  return [slider, number];
}
