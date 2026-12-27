// 重力が9.8じゃなかったら？
// 左は現実の重力、右は選んだ重力。同じ高さから、同時に飛び降ります。
// p5.js 1.11.3
//
// 【読む順番】
//   1. すぐ下の数字      … 変えるだけで、自分版になる
//   2. move(p)           … 主役。重力で落ちる計算は、ここの2行だけ
//   3. reset() と draw() … 始まりの状態と、くり返し
//   「画面の形」から下は、ボタンや見た目を作る部品。読まなくても遊べます
//
// 【実験】 「実験1」〜「実験4」を探して、行の頭の // を外すと動きが変わります。
//   1つずつ試して、終わったら // を戻してください

// ---- ここをいじると、自分版になります ----
const REAL_GRAVITY = 9.8;   // 左の重力（地球）。単位は m/秒²。「1秒ごとに、速さが秒速9.8mずつ増える」という意味
const START_GRAVITY = 60;   // 右の重力の最初の値。1〜80 で、気持ちいい値を探してみよう
const START_HEIGHT = 2;     // 台の高さの最初の値（m）
const BUTTONS = [           // [名前, 重力]。1行足すと、ボタンが増えます
  ["月", 1.6],
  // ["火星", 3.7],         // 実験1：ボタンを増やす。名前と数字を変えれば、自分の星も作れる
  ["地球", 9.8],
  ["ゲーム風", 60],         // 仮の値。特定のゲームの実測ではない
];
// ------------------------------------------

const DT = 0.001;           // 計算の1コマ（秒）。0.001秒ずつ、少しずつ動かす。小さいほど正確
const BLUE = "#4a7bc4";
const RED = "#d9482b";
const INK = "#26345c";
const PAPER = "#fcfbf6";

let players = [];           // 飛び降りる2人。[0] が左、[1] が右
let gravitySlider, heightSlider;
let gravityButtons = [];
let falling = false;        // 落ちている途中なら true
let rest = 0;               // まだ計算していない時間（秒）

// 最初に1回だけ動く。画面とボタンを作る
function setup() {
  makePage({
    title: "重力が9.8じゃ|なかったら？",
    about: "重力9.8の人と、選んだ重力の人が、同じ高さの台から同時に飛び降りる絵",
    note: "「ゲーム風」の60は仮の値で、特定のゲームの実測ではありません。空気抵抗は入れていません。点は、0.05秒ごとの足の位置です。",
    best: () => 320,
  });
  const [main] = addMain([["飛び降りる", drop]]);
  mark(main, true);
  gravityButtons = addChoice("右の人の重力", BUTTONS.map(([name, g]) =>
    [name, () => { setSlider(gravitySlider, g); drop(); }]));
  gravitySlider = addSlider("細かく", 1, 80, START_GRAVITY, 0.1, (v) => v.toFixed(1), reset);
  heightSlider = addSlider("台の高さ", 0.5, 4, START_HEIGHT, 0.1, (v) => v.toFixed(1) + "m", reset);
  reset();
  windowResized();
}

// 2人を台の上に戻す
function reset() {
  falling = false;
  rest = 0;
  players = [
    { g: REAL_GRAVITY, color: BLUE },
    { g: gravitySlider.valueAsNumber, color: RED },
  ];
  for (const p of players) {
    p.y = heightSlider.valueAsNumber;  // 足の高さ（m）。台の上から始まる
    p.v = 0;                // 速さ（m/秒）。上向きがプラス。0 なら、そっと落ちる
    // p.v = 3;             // 実験2：上に跳んでから落ちる。台を1mにして「月」を押すと、違いがよく分かる
    p.time = 0;             // 飛び降りてからの時間（秒）
    p.landed = false;       // 着地したら true
    p.trail = [];           // 足あと（通った高さの記録）
  }
  BUTTONS.forEach(([, g], i) => mark(gravityButtons[i], g === gravitySlider.valueAsNumber));
}

// 「飛び降りる」を押したとき
function drop() {
  reset();
  falling = true;
}

// 1人を、DT 秒ぶんだけ動かす
// 主役は最初の2行：速さは重力のぶん減り、高さは速さのぶん変わる
function move(p) {
  p.v -= p.g * DT;          // 新しい速さ = 今の速さ − 重力 × 時間（下向きはマイナス）
  p.y += p.v * DT;          // 新しい高さ = 今の高さ + 速さ × 時間

  // 実験3：空気の抵抗を足す。速いほど強く押し返される。0.5 は仮の値で、大きいほどふんわり落ちる
  // p.v -= 0.5 * p.v * Math.abs(p.v) * DT;

  p.time += DT;
  if (p.time >= p.trail.length * 0.05) p.trail.push(p.y);  // 0.05秒ごとの足あと
  if (p.y <= 0) {           // 地面に着いた
    p.y = 0;
    // 実験4：着地で跳ね返る。0.6 は残る速さの割合（1未満にする）。秒数は、止まるまでの時間になる
    // if (p.v < -1) { p.v = -p.v * 0.6; return; }
    p.landed = true;
  }
}

// 1秒に何十回も、くり返し動く
function draw() {
  if (falling) {
    rest += min(deltaTime / 1000, 0.05);  // 前の画面から過ぎた時間をためる
    while (rest >= DT) {                  // ためた時間を、DT ずつ計算に使う
      for (const p of players) if (!p.landed) move(p);
      rest -= DT;
    }
    if (players.every((p) => p.landed)) falling = false;
  }
  drawScene();
}

// 今の高さを、絵にする
function drawScene() {
  const wide = width / page.k, high = height / page.k;
  const ground = high - 58;
  const meter = (ground - 44) / 4;   // 1m を何ピクセルで描くか（4m の台に立っても、頭が入るように）
  clear();
  scale(page.k);

  strokeWeight(1);
  textSize(12);
  textAlign(LEFT, CENTER);
  for (let m = 1; m <= 4; m++) {
    stroke("#d5e3ee");
    line(30, ground - m * meter, wide, ground - m * meter);
    noStroke();
    fill(INK);
    text(m + "m", 2, ground - m * meter);
  }
  stroke(INK);
  line(0, ground, wide, ground);

  noStroke();
  textAlign(CENTER, CENTER);
  players.forEach((p, i) => {
    const x = wide * (i === 0 ? 0.35 : 0.77);
    const y = ground - p.y * meter;
    fill(INK);
    rect(x - 62, ground - heightSlider.valueAsNumber * meter, 52, 4);  // 台
    fill(p.color);
    for (const t of p.trail) circle(x + 28, ground - t * meter, 5);
    rect(x - 14, y - 34, 28, 34, 7);
    fill(255);
    circle(x - 5, y - 21, 4);
    circle(x + 6, y - 21, 4);
    fill(p.color);
    textStyle(BOLD);
    textSize(14);
    text("重力 " + p.g.toFixed(1), x, ground + 16);
    textStyle(NORMAL);
    fill(INK);
    textSize(20);
    text(p.time > 0 ? p.time.toFixed(2) + "秒" : "–", x, ground + 42);
  });
  showMessage();
}

// 結果の一言を決める
function showMessage() {
  const [left, right] = players;
  if (!left.landed || !right.landed) {
    say("どっちが先に、着地する？", "同じ高さから、同時に落ちます。");
  } else if (left.g === right.g) {
    say("着地は、同時", "同じ重力なら、差はつかない。");
  } else {
    const gap = left.time - right.time;
    say(`右が、${Math.abs(gap).toFixed(2)}秒${gap > 0 ? "早い" : "遅い"}`,
      `重力は${(right.g / left.g).toFixed(1)}倍、時間は${(right.time / left.time).toFixed(1)}倍。`);
  }
}

// ==== ここから下は、画面の部品。重力の計算は出てきません ====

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
