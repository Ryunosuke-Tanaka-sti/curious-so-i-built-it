// ブロック崩しのボールは、なぜ止まらない？
// 左はブロック崩しの世界（何も失わない）、右は自然の世界。同じ速さ・同じ向きに投げます。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。数字はどれも仮の値 ----
const START_SPEED = 5;      // 投げる速さ（m/秒）
const START_ANGLE = 50;     // 投げる向き（度。0が右、90が真上）
const START_BOUNCE = 0.75;  // 反発係数の最初の値（1なら、当たっても速さが減らない）
const AIR = 0.018;          // 空気抵抗（速さの2乗にかける。テニスボールくらい）
const SECONDS = 10;         // 何秒たったら止めるか
// ------------------------------------------

const GRAVITY = 9.8;
const ROOM = { w: 3, h: 4 };  // 部屋の大きさ（m）
const RADIUS = 0.1;         // ボールの半径（m。見やすいように大きめ）
const DT = 0.001;           // 計算の1コマ（秒）
const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";

let balls = [];
let bounceSlider, bounceLabel, message;
const nature = { "重力": true, "壁の損失": true, "空気抵抗": true };  // 右だけに効く
let running = false;
let time = 0;
let rest = 0;               // まだ計算していない時間（秒）

function setup() {
  document.body.style.cssText =
    "margin:0;padding:12px;background:#fcfbf6;color:" + INK + ";font:16px/1.5 sans-serif";
  const canvas = createCanvas(min(windowWidth - 24, 480), 100);
  resizeCanvas(width, roomScale() * ROOM.h + 60);
  canvas.style("display", "block");
  textFont("sans-serif");

  message = createDiv("");
  message.style("min-height:24px;max-width:480px;font-weight:bold");
  mark(makeButton(makeRow(), "投げる", start), true);
  const row = makeRow();
  createSpan("自然だけ").parent(row);
  for (const name of Object.keys(nature)) {
    const b = makeButton(row, name, () => {
      nature[name] = !nature[name];
      mark(b, nature[name]);
      reset();
    });
    mark(b, nature[name]);
  }
  [bounceSlider, bounceLabel] = makeSlider("反発係数", 0.5, 1, START_BOUNCE, 0.05);
  reset();
}

function roomScale() {
  return (width - 12) / 2 / ROOM.w;  // 1m を何ピクセルで描くか
}

function reset() {
  running = false;
  time = 0;
  rest = 0;
  balls = [
    { name: "ブロック崩し", color: BLUE, g: 0, air: 0, bounce: 1 },
    {
      name: "自然", color: RED,
      g: nature["重力"] ? GRAVITY : 0,
      air: nature["空気抵抗"] ? AIR : 0,
      bounce: nature["壁の損失"] ? bounceSlider.value() : 1,
    },
  ];
  for (const b of balls) {
    b.x = 0.3;
    b.y = 1;
    b.vx = START_SPEED * Math.cos(START_ANGLE * Math.PI / 180);
    b.vy = START_SPEED * Math.sin(START_ANGLE * Math.PI / 180);
    b.hits = 0;
    b.trail = [];
  }
}

function start() {
  reset();
  running = true;
}

function speed(b) {
  return Math.hypot(b.vx, b.vy);
}

function move(b) {
  const v = speed(b);
  b.vx -= b.air * v * b.vx * DT;
  b.vy -= (b.g + b.air * v * b.vy) * DT;
  b.x += b.vx * DT;
  b.y += b.vy * DT;
  [b.x, b.vx] = hitWall(b, b.x, b.vx, ROOM.w);
  [b.y, b.vy] = hitWall(b, b.y, b.vy, ROOM.h);
}

// 主役はここ：壁に向かう速さだけが、逆向きになって、反発係数のぶん減る
function hitWall(b, position, v, size) {
  const low = RADIUS, high = size - RADIUS;
  if (position > low && position < high) return [position, v];
  const back = -v * b.bounce;
  const resting = b.g > 0 && Math.abs(back) < 0.05;  // 床の上で止まったとみなす
  if (!resting) b.hits++;
  return [constrain(position, low, high), resting ? 0 : back];
}

function draw() {
  if (running) {
    rest += min(deltaTime / 1000, 0.05);
    while (rest >= DT && time < SECONDS) {
      for (const b of balls) move(b);
      time += DT;
      rest -= DT;
    }
    for (const b of balls) b.trail.push([b.x, b.y]);
    if (time >= SECONDS) running = false;
  }
  bounceLabel.html(bounceSlider.value().toFixed(2));
  drawScene();
}

function drawScene() {
  const meter = roomScale();
  const h = ROOM.h * meter;
  background("#fcfbf6");
  balls.forEach((b, i) => {
    const left = i * (ROOM.w * meter + 12);
    const X = (x) => left + x * meter;
    const Y = (y) => h - y * meter;

    fill("#ffffff");
    stroke(INK);
    strokeWeight(2);
    rect(left + 1, 1, ROOM.w * meter - 2, h - 2);

    noFill();
    strokeWeight(1);
    const faint = color(b.color);
    faint.setAlpha(90);
    stroke(faint);
    beginShape();
    for (const [x, y] of b.trail) vertex(X(x), Y(y));
    endShape();

    noStroke();
    fill(b.color);
    circle(X(b.x), Y(b.y), RADIUS * 2 * meter);

    const center = left + ROOM.w * meter / 2;
    fill(INK);
    textAlign(CENTER, CENTER);
    textSize(14);
    text(b.name, center, h + 16);
    textSize(18);
    text("速さ " + speed(b).toFixed(1) + "　" + b.hits + "回", center, h + 42);
  });

  let line1 = "";
  if (time >= SECONDS) {
    const [game, real] = balls.map((b) => Math.round(speed(b) / START_SPEED * 100));
    line1 = `${SECONDS}秒後の速さは、ブロック崩し ${game}%、自然 ${real}%`;
  }
  if (message.html() !== line1) message.html(line1);
}

function mark(button, on) {
  button.style("background", on ? INK : "transparent");
  button.style("color", on ? "#fff" : INK);
  button.attribute("aria-pressed", String(on));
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
