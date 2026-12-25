// 1%を100回引けば当たる？
// 1000人が一斉に引きます。当たった人から赤くなります。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const PEOPLE = 1000;        // 人数
const START_CHANCE = 1;     // 当たる確率の最初の値（%）
const PULLS = 100;          // ボタン1回で引く回数
const PULLS_PER_SECOND = 20;
// ------------------------------------------

const RED = "#d9482b";
const GRAY = "#c9ced8";
const INK = "#26345c";
const COLUMNS = 40;

let hitAt = [];             // 何回目で当たったか。0 はまだ外れ
let pulls = 0;
let goal = 0;               // 何回目まで引くか
let wait = 0;
let chanceSlider, chanceLabel, message;

function setup() {
  document.body.style.cssText =
    "margin:0;padding:12px;background:#fcfbf6;color:" + INK + ";font:16px/1.5 sans-serif";
  const canvas = createCanvas(min(windowWidth - 24, 480), 100);
  resizeCanvas(width, dotsHeight() + 62);
  canvas.style("display", "block");
  textFont("sans-serif");

  message = createDiv("");
  message.style("min-height:24px;max-width:480px;font-weight:bold");
  const row = makeRow();
  makeButton(row, PULLS + "回引く", () => start(PULLS), true);
  makeButton(row, "最後の1人まで", () => start(Infinity));
  [chanceSlider, chanceLabel] = makeSlider("当たる確率", 0.5, 5, START_CHANCE, 0.5);
  reset();
}

function dotsHeight() {
  return Math.ceil(PEOPLE / COLUMNS) * (width / COLUMNS);
}

function reset() {
  hitAt = Array(PEOPLE).fill(0);
  pulls = 0;
  goal = 0;
}

function start(times) {
  if (hitAt.every((h) => h > 0)) reset();
  goal = pulls + times;
  wait = 0;
}

// 主役はここ：外れた人だけが、同じ確率でもう1回引く
function pullOnce() {
  pulls++;
  for (let i = 0; i < PEOPLE; i++) {
    if (hitAt[i] === 0 && random() < chanceSlider.value() / 100) hitAt[i] = pulls;
  }
}

function draw() {
  if (pulls < goal) {
    // 「最後の1人まで」は長いので、100回を過ぎたら速くする
    const speed = PULLS_PER_SECOND * (goal === Infinity && pulls >= 100 ? 4 : 1);
    wait += min(deltaTime / 1000, 0.1) * speed;
    while (wait >= 1 && pulls < goal) {
      wait--;
      pullOnce();
      if (hitAt.every((h) => h > 0)) goal = pulls;
    }
  }
  chanceLabel.html(chanceSlider.value().toFixed(1) + "%");
  drawScene();
}

function drawScene() {
  const cell = width / COLUMNS;
  const left = hitAt.filter((h) => h === 0).length;
  const expected = PEOPLE * (1 - chanceSlider.value() / 100) ** pulls;  // 計算ではこうなるはず

  background("#fcfbf6");
  noStroke();
  hitAt.forEach((h, i) => {
    fill(h > 0 ? RED : GRAY);
    const justHit = h > 0 && pulls - h < 3 && pulls < goal;
    circle((i % COLUMNS + 0.5) * cell, (Math.floor(i / COLUMNS) + 0.5) * cell, cell * (justHit ? 1 : 0.72));
  });

  const y = dotsHeight();
  const items = [
    ["引いた回数", pulls + "回"],
    ["まだ外れの人", left + "人"],
    ["計算では", expected.toFixed(expected < 10 ? 1 : 0) + "人"],
  ];
  fill(INK);
  textAlign(CENTER, CENTER);
  items.forEach(([name, value], i) => {
    const x = width * (i + 0.5) / 3;
    textSize(13);
    text(name, x, y + 16);
    textSize(22);
    text(value, x, y + 42);
  });

  const done = pulls > 0 && pulls >= goal;
  const last = left === 0 ? `最後の1人は、${pulls}回目でした` : `${PEOPLE}人中 ${left}人が、まだ当たっていません`;
  const line = done ? last : "";
  if (message.html() !== line) message.html(line);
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
    "flex:1;min-height:46px;padding:0 4px;font:inherit;border-radius:4px;cursor:pointer;" +
    "border:1.5px solid " + INK + ";" +
    (main ? "background:" + INK + ";color:#fff" : "background:none;color:" + INK)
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
  number.style("width:48px;text-align:right");
  slider.input(reset);
  return [slider, number];
}
