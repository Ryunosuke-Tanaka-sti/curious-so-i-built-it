// ぶつかり合っても、下に詰まる
// 箱の中で、空気の粒どうしが本当にぶつかります。重力を変えると、たまり方が変わります。
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const PULLS = { なし: 0, 月: 0.165, 地球: 1 };   // 重力の強さ（地球を1とする）
const COUNT = 200;          // 粒の数
const BALL = 2.8;           // 粒の半径（ピクセル）
const PACE = 85;            // 粒の速さの目安（ピクセル/秒）
const PILE = 62;            // 地球で、空気が広がる高さの目安（ピクセル）
// ------------------------------------------

const PAPER = "#fcfbf6";
const INK = "#26345c";
const NIGHT = "#071018";
const LIGHT = "#eaf2ff";
const GOLD = "#ffe27a";
const BLUE = "#7dbbff";
const TICK = 1 / 120;       // 計算のきざみ（秒）
const TRAIL = 300;          // 金色の道を、何きざみぶん残すか

let world = "地球";
let mols = [], trail = [], buttons = {};
let hits = [], count = 0;   // 金色がぶつかった場所と、その回数
let rest = 0, low = COUNT / 2;       // low：下半分にいる数（ならした値）
let wide = 0, near = 0;     // 箱の横幅と高さ

function bell() { return randomGaussian(); }
function fillBox() {
  mols = [];
  for (let i = 0; i < COUNT; i++) {
    const h = Math.min(-Math.log(1 - Math.random() * 0.98) * PILE, near - 10);
    mols.push({ x: 6 + Math.random() * (wide - 12), y: near - 6 - h, vx: PACE * bell(), vy: PACE * bell() });
  }
  low = mols.filter((m) => m.y > near / 2).length;
}

function setup() {
  const canvas = makeStage("ぶつかり合っても、|下に詰まる？", "金色の線は、1個が通った道。",
    "粒どうしの衝突は、玉と玉のぶつかり方で計算しています。重力の比（月は地球の約6分の1）も本当の値です。" +
    "ただし、見やすいように、粒はとても大きく、数はとても少なく、動きはゆっくりにしました。" +
    "本当は、地面の近くだと1万分の1mmほど進むごとにぶつかり、空気は何十kmもの高さまで広がっています。" +
    "左右の壁と天井は、本物の空にはありません。温度は、どの重力でも同じです。",
    336);
  canvas.elt.setAttribute("aria-label", "箱の中で、ぶつかり合う空気の粒");
  textFont("sans-serif");
  const style = document.createElement("style");
  style.textContent = ".stage .slide{display:none}.wide .push{top:4.6em}.wide .lead{top:8.6em}.wide .detail{top:14.6em}.tall .lead{margin-top:12px}";
  document.head.append(style);
  for (const name of Object.keys(PULLS)) {
    buttons[name] = stageButton(name === "なし" ? "重力なし" : name, () => { world = name; count = 0; hits = []; showMessage(); });
  }
  measure();
  fillBox();
  showMessage();
  windowResized();          // 中身がそろったので、もう一度高さを合わせる
}
function measure() {
  const w = wide, n = near;
  wide = stage.frame;
  near = stage.view - 64;   // 下の64は、数字の欄
  if (w && (w !== wide || n !== near)) {      // 画面の幅が変わったら、箱に合わせて置きなおす
    for (const m of mols) { m.x *= wide / w; m.y *= near / n; }
    trail = [];
  }
}

function step() {
  const g = PACE * PACE / PILE * PULLS[world];
  let heat = 0;
  for (const m of mols) {
    m.x += m.vx * TICK;
    m.y += m.vy * TICK + g * TICK * TICK / 2;
    m.vy += g * TICK;                        // 主役1：どの粒も、いつも下に引っぱられる
    if (m.x < BALL && m.vx < 0 || m.x > wide - BALL && m.vx > 0) m.vx *= -1;
    if (m.y < BALL && m.vy < 0) m.vy *= -1;
    if (m.y > near - BALL) { m.y = near - BALL; if (m.vy > 0) m.vy *= -1; }
    heat += m.vx * m.vx + m.vy * m.vy;
  }
  // 主役2：近づいてぶつかったら、その向きの勢いをとりかえる
  const reach = 4 * BALL * BALL;
  for (let i = 0; i < COUNT; i++) {
    const a = mols[i];
    for (let j = i + 1; j < COUNT; j++) {
      const b = mols[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= reach || d2 === 0) continue;
      const close = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy;
      if (close >= 0) continue;
      const k = close / d2;
      a.vx += k * dx; a.vy += k * dy;
      b.vx -= k * dx; b.vy -= k * dy;
      if (i === 0) { count++; hits.push({ x: a.x + dx / 2, y: a.y + dy / 2, age: 0, mate: j }); }
    }
  }
  // 重力を変えても温度が同じになるように、全体の速さをゆっくり合わせる
  const fix = 1 + (Math.sqrt(2 * PACE * PACE * COUNT / heat) - 1) * 0.02;
  for (const m of mols) { m.vx *= fix; m.vy *= fix; }
  hits = hits.filter((h) => (h.age += TICK) < 0.5);
  trail.push([mols[0].x, mols[0].y]);
  if (trail.length > TRAIL) trail.shift();
}

function draw() {
  measure();
  rest += min(deltaTime / 1000, 0.05);
  while (rest >= TICK) { step(); rest -= TICK; }
  low += (mols.filter((m) => m.y > near / 2).length - low) * 0.02;
  clear();                  // 枠の外は透明
  scale(stage.k);
  noStroke();
  fill(NIGHT);
  rect(0, 0, wide, stage.view);
  stroke(234, 242, 255, 70);
  strokeWeight(1);
  drawingContext.setLineDash([4, 6]);
  line(0, near / 2, wide, near / 2);
  drawingContext.setLineDash([]);
  noStroke();
  fill(BLUE);
  for (let i = 1; i < COUNT; i++) circle(mols[i].x, mols[i].y, BALL * 2);
  strokeWeight(2);
  for (let i = 1; i < trail.length; i++) {
    stroke(255, 226, 122, 240 * i / trail.length);
    line(...trail[i - 1], ...trail[i]);
  }
  for (const h of hits) {                    // ぶつかった瞬間に、赤い輪と、相手の粒を光らせる
    const fade = 255 * (1 - h.age / 0.5);
    noFill();
    stroke(255, 106, 77, fade);
    circle(h.x, h.y, 10 + h.age * 50);
    noStroke();
    fill(255, 106, 77, fade);
    circle(mols[h.mate].x, mols[h.mate].y, BALL * 2 + 2);
  }
  noStroke();
  fill(GOLD);
  circle(mols[0].x, mols[0].y, BALL * 2 + 3);
  stroke(PULLS[world] ? "#46ff8c" : "#5b6577");
  strokeWeight(2);
  line(0, near, wide, near);
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, wide - 4, stage.view - 4);
  label("金色が、" + count + "回ぶつかった", 8, 16, GOLD, 13, LEFT);
  label("粒の大きさは、大げさ", wide - 8, 16, LIGHT, 12, RIGHT);
  const show = (x, name, n) => {
    label(name, x, near + 20, LIGHT, 12, CENTER);
    label(n + "%", x, near + 43, LIGHT, 18, CENTER);
  };
  const share = Math.round(low / COUNT * 100);
  show(wide * 0.26, "上半分にいる粒", 100 - share);
  show(wide * 0.74, "下半分にいる粒", share);
}

function showMessage() {
  const words = {
    地球: ["ぶつかり合っても、下に詰まる", "上からも下からもぶつかられる。それでも、重力があるので、全体では下のほうが濃くなる"],
    月: ["押さえつけが弱くて、上まで広がる", "月の重力は、地球の約6分の1。粒の速さは同じなのに、下に集めておけない"],
    なし: ["重力がないと、かたよらない", "上も下も、だいたい同じ濃さ。箱がなければ、このまま散らばっていく"],
  }[world];
  stageSay(...words);
  for (const [name, b] of Object.entries(buttons)) b.setAttribute("aria-pressed", name === world);
}

function label(words, x, y, ink, size, side) {
  noStroke();
  textSize(size);
  textAlign(side, CENTER);
  const w = textWidth(words) + 8, left = side === LEFT ? x - 4 : side === RIGHT ? x - w + 4 : x - w / 2;
  fill(7, 16, 24, 190);
  rect(left, y - size * 0.75, w, size * 1.5, 3);
  fill(ink);
  text(words, x, y);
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
.tall .slide input{flex:1;margin:0 8px}.tall .slide output{font-weight:bold;width:5.6em;text-align:right}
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
