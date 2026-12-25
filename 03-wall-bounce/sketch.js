// ブロック崩しのボールは、なぜ止まらない？
// 左はブロック崩しの世界（何も失わない）、右は自然の世界。同じ速さ・同じ向きに投げます。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。数字はどれも仮の値 ----
const START_SPEED = 5;      // 投げる速さ（m/秒）
const START_ANGLE = 50;     // 投げる向き（度。0が右、90が真上）
const START_BOUNCE = 0.75;  // 反発係数の最初の値（1なら、当たっても速さが減らない）
const AIR = 0.018;          // 空気抵抗（速さの2乗にかける。テニスボールくらい）
const SECONDS = 10;         // 何秒たったら止めるか
const VOLUME = 0.7;         // 音の大きさ（0で無音）
const PITCH = 440;          // 音の高さ（Hz。演出）
// ------------------------------------------

const GRAVITY = 9.8;
const ROOM = { w: 3, h: 4 };  // 部屋の大きさ（m）
const RADIUS = 0.1;         // ボールの半径（m。見やすいように大きめ）
const DT = 0.001;           // 計算の1コマ（秒）
const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";
const PAPER = "#fcfbf6";

let balls = [];
let bounceSlider;
let page;                   // 画面の部品（いちばん下の「画面の形」で作る）
const nature = { "重力": true, "壁の損失": true, "空気抵抗": true };  // 右だけに効く
let soundOn = true;         // 当たる音を鳴らすか
let audio;                  // 音を出す装置。「投げる」を押したときに作る
let running = false;
let time = 0;
let rest = 0;               // まだ計算していない時間（秒）

function setup() {
  page = makePage();
  createCanvas(100, 100).parent(page.view);
  textFont("sans-serif");
  page.start.onclick = start;
  page.sound.onclick = () => {
    soundOn = !soundOn;
    showSound();
  };
  for (const name of Object.keys(nature)) {
    const b = makeSwitch(name);
    b.onclick = () => {
      nature[name] = !nature[name];
      showSwitches();
      reset();
    };
  }
  bounceSlider = page.slider;
  bounceSlider.oninput = () => { showSwitches(); reset(); };
  showSound();
  showSwitches();
  reset();
  windowResized();
}

function showSound() {
  page.sound.innerHTML = soundOn ? "♪ 音が出るデモです <u>消す</u>" : "♪ 音を消しています <u>出す</u>";
}

function showSwitches() {
  for (const b of page.switches.children) b.setAttribute("aria-pressed", nature[b.textContent]);
  bounceSlider.disabled = !nature["壁の損失"];   // 壁で何も失わないなら、反発係数は1のまま
  page.number.textContent = nature["壁の損失"] ? bounceSlider.valueAsNumber.toFixed(2) : "1.00";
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
      bounce: nature["壁の損失"] ? bounceSlider.valueAsNumber : 1,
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
  // ブラウザは、ボタンを押したときにしか音を出し始められない
  if (!audio && window.AudioContext) audio = new AudioContext();
  if (audio) audio.resume();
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
  if (!resting) {
    b.hits++;
    playHit(b, Math.abs(v));
  }
  return [constrain(position, low, high), resting ? 0 : back];
}

// 当たる音：壁で失ったエネルギーが大きいほど、大きく「ポン」と鳴らす
// 反発係数が1なら何も失わないので、音も出ない（音も、逃げたエネルギーの一部だから）
function playHit(b, v) {
  const lost = v * Math.sqrt(1 - b.bounce * b.bounce);  // 失ったエネルギーの平方根に比例
  const level = VOLUME * lost / START_SPEED;
  if (!audio || !soundOn || level <= 0) return;
  const now = audio.currentTime;
  const wave = audio.createOscillator();
  const gain = audio.createGain();
  wave.type = "triangle";
  wave.frequency.value = PITCH;
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(level / 1000, now + 0.15);  // すっと消える
  wave.connect(gain).connect(audio.destination);
  wave.start(now);
  wave.stop(now + 0.15);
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
  drawScene();
}

function drawScene() {
  const gap = 12, above = 26, below = 34;   // 部屋の間、部屋の上の名前、部屋の下の数字
  const wide = width / page.k, high = height / page.k;
  const meter = min((wide - gap) / 2 / ROOM.w, (high - above - below) / ROOM.h);  // 1m を何ピクセルで描くか
  const w = ROOM.w * meter, h = ROOM.h * meter;
  const side = (wide - w * 2 - gap) / 2, top = (high - h - above - below) / 2 + above;
  clear();
  scale(page.k);
  textAlign(CENTER, CENTER);
  balls.forEach((b, i) => {
    const left = side + i * (w + gap);
    const X = (x) => left + x * meter;
    const Y = (y) => top + h - y * meter;

    fill("#ffffff");
    stroke(INK);
    strokeWeight(1.5);
    rect(left + 1, top, w - 2, h);

    noFill();
    strokeWeight(1);
    const faint = color(b.color);
    faint.setAlpha(100);
    stroke(faint);
    beginShape();
    for (const [x, y] of b.trail) vertex(X(x), Y(y));
    endShape();

    noStroke();
    fill(b.color);
    circle(X(b.x), Y(b.y), RADIUS * 2 * meter);
    textStyle(BOLD);
    textSize(14);
    text(b.name, left + w / 2, top - 14);
    textStyle(NORMAL);
    fill(INK);
    textSize(16);
    text("速さ " + speed(b).toFixed(1) + "　" + b.hits + "回", left + w / 2, top + h + 21);
  });
  showMessage();
}

// 1行に収まるように、一言は12文字、説明は16文字くらいまでにする
function showMessage() {
  let lead = `${SECONDS}秒後、速さはどうなる？`, detail = "同じ速さで、同時に投げます。";
  if (time >= SECONDS) {
    const real = balls[1];
    const lossy = real.bounce < 1;
    lead = lossy || real.air > 0
      ? `${SECONDS}秒で、自然は${Math.round(speed(real) / START_SPEED * 100)}%に`
      : "どちらも、止まらない";
    detail = lossy ? "ポンと鳴るたび、勢いが減る。" : "壁で減らないと、音もしない。";
  }
  if (page.lead.textContent !== lead) page.lead.textContent = lead;
  if (page.detail.textContent !== detail) page.detail.textContent = detail;
}

// ---- 画面の形 ----
// 広い所（幅640以上）は16:9で、左に絵、右に操作。狭い所は縦に積んで、高さ650まで。余白は8の倍数（1em = 16）
function makePage() {
  document.head.insertAdjacentHTML("beforeend", `<style>
body{margin:0;background:${PAPER};color:${INK};font-family:sans-serif}
#page{position:relative;margin:0 auto;box-sizing:border-box;line-height:1.5}
#page *{box-sizing:border-box;margin:0}
#page canvas{display:block}
#page h1{font-size:1.125em;line-height:1.4}#page h1 span{display:inline-block}
#page button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
#page :focus-visible{outline:3px solid #3f7bff;outline-offset:2px}
#sound{display:block;border:0;background:none;padding:.35em 0;font-size:.8125em!important;opacity:.85}
#start{display:block;width:100%;height:3em;margin-top:.5em!important;border:0;border-radius:.5em;background:${INK};color:#fff!important;font-weight:bold!important}
#caption{font-size:.8125em;margin-top:1.23em!important}
#switches{display:grid;grid-template-columns:repeat(3,1fr);gap:.5em;margin-top:.25em!important}
#switches button{height:3.143em;padding:0;font-size:.875em;white-space:nowrap;border-radius:.571em;border:1.5px solid #b9bdc9;background:none;color:#5d667f}
#switches button[aria-pressed=true]{border-color:${RED};background:#fbeae5;color:#a5301a;font-weight:bold}
#slide{display:grid;grid-template-columns:auto 1fr 2.5em;align-items:center;gap:.75em;height:2.5em;margin-top:.5em!important;font-size:.875em}
#slide input{width:100%;min-width:0;height:2.5em;accent-color:${RED}}#slide output{text-align:right;font-weight:bold}
#slide:has(:disabled){opacity:.5}
#lead{font-weight:bold;margin-top:.5em!important}#detail{font-size:.875em}
#ask{position:absolute;right:0;bottom:0;width:2em;height:2em;padding:0;border:1.5px solid #b9bdc9;border-radius:50%;background:none}
#note{position:absolute;inset:auto 1em 1em;z-index:2;padding:1em;border-radius:.5em;border:1.5px solid ${INK};background:${PAPER};font-size:.875em}
#note button{display:block;width:100%;height:3em;margin-top:.75em;border:1.5px solid ${INK};border-radius:.5em;background:none}
.tall{padding:1em}.tall #view{margin:.25em 0 .5em}.tall #side{display:contents}#head{position:relative}
.wide{display:grid;grid-template-columns:62% 38%;align-items:center}
.wide #view{padding:1em .5em 1em 1em;height:100%}.wide #side{padding:0 1em}
</style>`);
  const box = document.createElement("div");
  box.id = "page";
  box.innerHTML = `
<div id="view" role="img" aria-label="何も失わないブロック崩しの世界と、自然の世界で、同時に投げたボールがはね返る絵"></div>
<div id="side">
  <div id="head"><h1><span>ブロック崩しのボールは、</span><span>なぜ止まらない？</span></h1>
  <button id="ask" aria-label="仮の値と、省いたこと">？</button><button id="sound"></button></div>
  <div id="controls"><button id="start">投げる</button>
  <p id="caption">自然だけにあるもの（押すと外れる）</p><div id="switches"></div>
  <div id="slide"><label for="slider">反発係数</label><input id="slider" type="range" min="0.5" max="1" step="0.05"><output id="number"></output></div>
  <p id="lead" aria-live="polite"></p><p id="detail"></p></div>
</div>
<div id="note" hidden>反発係数や空気抵抗は、仮の値です。ボールは見やすいように大きく描き、床との摩擦と、ボールの回転は入れていません。音は、壁で失ったエネルギーがあるときだけ鳴ります。音の高さと音色は演出です。<button>閉じる</button></div>`;
  document.body.append(box);
  const parts = { box, k: 1 };
  for (const e of box.querySelectorAll("[id]")) parts[e.id] = e;
  parts.slider.value = START_BOUNCE;
  parts.ask.onclick = () => { parts.note.hidden = false; parts.note.lastChild.focus(); };
  parts.note.lastChild.onclick = () => { parts.note.hidden = true; parts.ask.focus(); };
  return parts;
}

function makeSwitch(name) {
  const b = document.createElement("button");
  b.textContent = name;
  page.switches.append(b);
  return b;
}

function windowResized() {
  const { box, view, side, head } = page;
  const room = document.documentElement.clientWidth, wide = room >= 640;
  const w = min(room, wide ? 960 : 640);
  page.k = wide ? w / 700 : 1;
  box.className = wide ? "wide" : "tall";
  box.style.width = w + "px";
  box.style.fontSize = 16 * page.k + "px";
  (wide ? side : box).prepend(head);            // 縦に積むときは、題を絵の上に置く
  if (wide) {
    box.prepend(view);
    box.style.height = Math.floor(w * 9 / 16) + "px";
    view.style.height = "";
    resizeCanvas(w * 0.62 - 24 * page.k, w * 9 / 16 - 32 * page.k);
  } else {
    box.style.height = "auto";
    view.style.height = "0";
    const best = (w - 32 - 12) / 2 / ROOM.w * ROOM.h + 60;    // 部屋が横いっぱいになる高さ
    const high = Math.floor(constrain(650 - box.offsetHeight, 220, best));
    view.style.height = high + "px";
    resizeCanvas(w - 32, high);
  }
}
