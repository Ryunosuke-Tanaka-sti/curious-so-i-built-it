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
const PAPER = "#fcfbf6";

let hoppers = [];
let springSlider;
let pushButtons = [];
const losses = { "空気抵抗": true, "ばねの損失": true };  // 右だけに効く
let pushing = false;
let running = false;
let rest = 0;               // まだ計算していない時間（秒）

function setup() {
  makePage({
    title: "ホッピングは、|乗っているだけで跳び続ける？",
    about: "何も失わない理想のホッピングと、空気抵抗やばねの損失がある現実のホッピングが、並んで跳ねる絵",
    note: "体重や空気抵抗、ばねの損失は、仮の値です。踏む力は、ばねが伸びるときだけ足しています。横の線は、いちばん最近のてっぺんの高さです。",
    best: () => 320,
  });
  page.head.querySelector("h1").style.fontSize = "1em";   // 長い題を2行に収める
  pushButtons = addMain([
    ["ただ乗る", () => start(false)],
    ["伸びるとき踏む", () => start(true)],
  ], "4fr 5fr");
  choose(false);
  const names = Object.keys(losses);
  const switches = addChoice("現実だけにあるもの（押すと外れる）", names.map((name, i) => [name, () => {
    losses[name] = !losses[name];
    mark(switches[i], losses[name]);
    reset();
  }]));
  names.forEach((name, i) => mark(switches[i], losses[name]));
  springSlider = addSlider("ばねの硬さ", 7000, 20000, START_SPRING, 1000, String, reset);
  reset();
  windowResized();
}

function reset() {
  running = false;
  rest = 0;
  hoppers = [
    { name: "理想", color: BLUE, air: 0, keep: 1 },
    { name: "現実", color: RED, air: losses["空気抵抗"] ? AIR : 0, keep: losses["ばねの損失"] ? KEEP : 1 },
  ];
  for (const p of hoppers) {
    p.k = springSlider.valueAsNumber;
    p.y = START_HEIGHT;     // ばねの先の高さ（m）。マイナスのぶんだけ、ばねが縮んでいる
    p.v = 0;                // 速さ（m/秒）。上向きがプラス
    p.hops = 0;
    p.top = START_HEIGHT;   // いちばん最近のてっぺん
    p.done = false;
  }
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
  drawScene();
}

function drawScene() {
  const wide = width / page.k, high = height / page.k;
  const ground = high - 58;
  const meter = ground / 3; // 1m を何ピクセルで描くか
  const spring = 0.9;       // ばねの、縮んでいないときの長さ（m）
  clear();
  scale(page.k);
  strokeWeight(1);

  textSize(12);
  textAlign(LEFT, CENTER);
  for (let m = 0.5; m <= 1; m += 0.5) {
    stroke("#d5e3ee");
    line(38, ground - m * meter, wide, ground - m * meter);
    noStroke();
    fill(INK);
    text(m.toFixed(1) + "m", 2, ground - m * meter);
  }
  stroke(INK);
  line(0, ground, wide, ground);

  hoppers.forEach((p, i) => {
    const x = wide * (i === 0 ? 0.33 : 0.77);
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
    fill(p.color);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(14);
    text(p.name, x, ground + 16);
    textStyle(NORMAL);
    fill(INK);
    textSize(18);
    text(p.hops > 0 ? p.hops + "回目 " + p.top.toFixed(2) + "m" : "–", x, ground + 42);
  });

  showMessage();
}

function showMessage() {
  const [ideal, real] = hoppers;
  if (!ideal.done || !real.done) {
    say("ずっと、跳び続ける？", "同じ高さから、同時に落とします。");
    return;
  }
  const b = Math.round(real.top / START_HEIGHT * 100);
  if (pushing) {
    say(`踏んだら、現実は${b}%に`, "踏んだぶん、高く跳べる。");
  } else if (real.keep < 1) {
    say(`${HOPS}回で、現実は${b}%に`, "はねるたび、ばねで勢いが減る。");
  } else if (real.air > 0) {
    say(`${HOPS}回で、現実は${b}%に`, "空気だけなら、少ししか減らない。");
  } else {
    say("どちらも、同じ高さ", "何も失わなければ、跳び続ける。");
  }
}

// ---- 画面の形 ----
// 広い所（幅640以上）は16:9で、左に絵、右に操作。狭い所は縦に積んで、高さ650まで。余白は8の倍数（1em = 16）
// 絵は scale(page.k) してから描く。中での大きさは width / page.k と height / page.k
let page;

// title：「|」の所でだけ行を分ける。best：縦に積むときの、絵の高さの上限（横幅を受け取る関数）
function makePage({ title, about, note, best }) {
  document.head.insertAdjacentHTML("beforeend", `<style>
body{margin:0;background:${PAPER};color:${INK};font-family:sans-serif}
#page{position:relative;margin:0 auto;box-sizing:border-box;line-height:1.5}
#page *{box-sizing:border-box;margin:0}
#page canvas{display:block}
#page button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;padding:0;white-space:nowrap}
#page :focus-visible{outline:3px solid #3f7bff;outline-offset:2px}
#head h1{font-size:1.125em;line-height:1.4}#head span{display:inline-block}
#page #ask{position:relative;float:right;width:1.75em;height:1.75em;margin:-.2em 0 -1em .5em;line-height:1;border:1.5px solid #b9bdc9;border-radius:50%;background:none}
#ask::after{content:"";position:absolute;inset:-.5em}
#page .main{display:grid;gap:.5em;margin-top:.75em}
#page .main button{height:3em;border-radius:.5em;border:1.5px solid ${INK};background:none;font-weight:bold}
#page .main button+button,#page .main button:not(:only-child){font-size:.875em;height:3.429em}
#page .main button[aria-pressed=true]{background:${INK};color:#fff}
#page .caption{font-size:.8125em;margin-top:1.23em}
#page .choice{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:.5em;margin-top:.25em}
#page .choice button{height:3.143em;font-size:.875em;border-radius:.571em;border:1.5px solid #b9bdc9;background:none;color:#5d667f}
#page .choice button[aria-pressed=true]{border-color:${RED};background:#fbeae5;color:#a5301a;font-weight:bold}
#page .slide{display:grid;grid-template-columns:auto 1fr 3.3em;align-items:center;gap:.75em;height:2.5em;margin-top:.5em;font-size:.875em}
#page .slide input{width:100%;min-width:0;height:2.5em;accent-color:${RED}}#page .slide output{text-align:right;font-weight:bold}
#page #lead{font-weight:bold;margin-top:.5em;min-height:1.5em}#detail{font-size:.875em;min-height:1.5em}
#page #note{position:absolute;inset:auto 1em 1em;z-index:2;padding:1em;border-radius:.5em;border:1.5px solid ${INK};background:${PAPER};font-size:.875em}
#page #note button{display:block;width:100%;height:3em;margin-top:.75em;border:1.5px solid ${INK};border-radius:.5em}
#page.tall{padding:1em}.tall #view{margin:.75em 0 0}.tall #side{display:contents}
.wide{display:grid;grid-template-columns:62% 38%;align-items:center}
.wide #view{padding:1em .5em 1em 1em;height:100%}.wide #side{padding:0 1em}
</style>`);
  const box = document.createElement("div");
  box.id = "page";
  box.innerHTML = `
<div id="view" role="img" aria-label="${about}"></div>
<div id="side">
  <div id="head"><button id="ask" aria-label="仮の値と、省いたこと">？</button>
  <h1>${title.split("|").map((s) => `<span>${s}</span>`).join("")}</h1></div>
  <div id="controls"><p id="lead" aria-live="polite"></p><p id="detail"></p></div>
</div>
<div id="note" hidden>${note}<button>閉じる</button></div>`;
  document.body.append(box);
  page = { box, best, k: 1 };
  for (const e of box.querySelectorAll("[id]")) page[e.id] = e;
  const close = page.note.lastChild;
  page.ask.onclick = () => { page.note.hidden = false; close.focus(); };
  close.onclick = () => { page.note.hidden = true; page.ask.focus(); };
  createCanvas(100, 100).parent(page.view);
  textFont("sans-serif");
}

function addPart(html) {
  page.lead.insertAdjacentHTML("beforebegin", html);
  return page.lead.previousElementSibling;
}

// 主役のボタン（1つか2つ）。columns：2つのときの幅の比
function addMain(buttons, columns = "1fr") {
  const row = addPart(`<div class="main" style="grid-template-columns:${columns}"></div>`);
  return fillRow(row, buttons);
}

// 見出しと、同じ幅のボタン
function addChoice(caption, buttons) {
  addPart(`<p class="caption">${caption}</p>`);
  return fillRow(addPart('<div class="choice"></div>'), buttons);
}

function fillRow(row, buttons) {
  return buttons.map(([name, action]) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = action;       // キーボードでも押せるように click で受ける
    row.append(b);
    return b;
  });
}

function mark(button, on) {
  button.setAttribute("aria-pressed", String(on));
}

function addSlider(name, from, to, value, step, say, action) {
  const id = "s" + page.box.querySelectorAll(".slide").length;
  const row = addPart(`<div class="slide"><label for="${id}">${name}</label><input id="${id}" type="range" min="${from}" max="${to}" step="${step}"><output></output></div>`);
  const slider = row.querySelector("input");
  const show = () => { row.lastChild.textContent = say(slider.valueAsNumber); };
  slider.value = value;
  slider.oninput = () => { show(); action(); };
  show();
  return slider;
}

function setSlider(slider, value) {
  slider.value = value;
  slider.oninput();
}

// 結果の一言。1行に収まるように、lead は12文字、detail は16文字くらいまでにする
function say(lead, detail) {
  if (page.lead.textContent !== lead) page.lead.textContent = lead;
  if (page.detail.textContent !== detail) page.detail.textContent = detail;
}

function windowResized() {
  const { box, view, side, head } = page;
  const room = document.documentElement.clientWidth, wide = room >= 640;
  const w = min(room, wide ? 960 : 640);
  page.k = wide ? w / 700 : 1;
  box.className = wide ? "wide" : "tall";
  box.style.width = w + "px";
  box.style.fontSize = 16 * page.k + "px";
  if (wide) {
    side.prepend(head);
    box.prepend(view);
    box.style.height = Math.floor(w * 9 / 16) + "px";
    view.style.height = "";
    resizeCanvas(w * 0.62 - 24 * page.k, w * 9 / 16 - 32 * page.k);
  } else {
    box.prepend(head);        // 縦に積むときは、題を絵の上に置く
    box.style.height = "auto";
    view.style.height = "0";
    const high = Math.floor(constrain(650 - box.offsetHeight, 200, page.best(w - 32)));
    view.style.height = high + "px";
    resizeCanvas(w - 32, high);
  }
}
