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
const PAPER = "#fcfbf6";
const COLUMNS = 40;

let hitAt = [];             // 何回目で当たったか。0 はまだ外れ
let pulls = 0;
let goal = 0;               // 何回目まで引くか
let wait = 0;
let chanceSlider;

function setup() {
  makePage({
    title: "1%を100回引けば|当たる？",
    about: "1000個の点が並び、当たった人から赤くなる絵",
    note: "点は1人ぶんです。毎回、同じ確率で引き直します。何回目で必ず当たる、という天井はありません。結果は、引くたびに変わります。",
    best: (w) => dotsHeight(w) + 60,
  });
  const [main, last] = addMain([
    [PULLS + "回引く", () => start(PULLS)],
    ["最後の1人まで", () => start(Infinity)],
  ], "4fr 5fr");
  mark(main, true);
  mark(last, false);
  chanceSlider = addSlider("当たる確率", 0.5, 5, START_CHANCE, 0.5, (v) => v.toFixed(1) + "%", reset);
  reset();
  windowResized();
}

function dotsHeight(w) {
  return Math.ceil(PEOPLE / COLUMNS) * (w / COLUMNS);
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
    if (hitAt[i] === 0 && random() < chanceSlider.valueAsNumber / 100) hitAt[i] = pulls;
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
  drawScene();
}

function drawScene() {
  const wide = width / page.k, high = height / page.k;
  const w = min(wide, (high - 60) / dotsHeight(1));      // 点を並べる幅
  const cell = w / COLUMNS;
  const side = (wide - w) / 2, top = (high - 60 - dotsHeight(w)) / 2;
  const left = hitAt.filter((h) => h === 0).length;
  const chance = chanceSlider.valueAsNumber;
  const expected = PEOPLE * (1 - chance / 100) ** pulls;  // 計算ではこうなるはず

  clear();
  scale(page.k);
  noStroke();
  hitAt.forEach((h, i) => {
    fill(h > 0 ? RED : GRAY);
    const justHit = h > 0 && pulls - h < 3 && pulls < goal;
    circle(side + (i % COLUMNS + 0.5) * cell, top + (Math.floor(i / COLUMNS) + 0.5) * cell, cell * (justHit ? 1 : 0.72));
  });

  const y = top + dotsHeight(w);
  const items = [
    ["引いた回数", pulls + "回"],
    ["まだ外れの人", left + "人"],
    ["計算では", expected.toFixed(expected < 10 ? 1 : 0) + "人"],
  ];
  fill(INK);
  textAlign(CENTER, CENTER);
  items.forEach(([name, value], i) => {
    const x = side + w * (i + 0.5) / 3;
    textSize(13);
    text(name, x, y + 18);
    textSize(20);
    text(value, x, y + 44);
  });

  if (pulls === 0 || pulls < goal) {
    say(`${PEOPLE}人で、何人が外れる？`, `${chance}%を、全員が引き続けます。`);
  } else if (left === 0) {
    say(`最後の1人は、${pulls}回目`, "これで、全員が当たりました。");
  } else {
    say(`${left}人が、外れたまま`, `${chance}%を、${pulls}回引いた結果。`);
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
