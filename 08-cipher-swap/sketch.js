// 文字をばらばらに入れかえると、暗号になる
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const WORDS = ["HIMITSU", "TAKARA", "NEKO", "HANNIN", "OKASHI"];   // アルファベットの大文字だけ。7文字まで
const STEP = 0.8;        // 1文字を変える秒数（演出の値）
const REST = 2.2;        // 全部変えたあと、くり返すまでの秒数（演出の値）
const FLY = 1.3;         // 混ぜるのにかける秒数（演出の値）
// ------------------------------------------

const ABC = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const SIZE = ABC.length;

const PAPER = "#fcfbf6";
const INK = "#26345c";
const LIGHT = "#fff3d6";
const GOLD = "#ffd76a";
const RED = "#ff7a4d";
const PHONE_VIEW = 334;
const COLS = 13;         // 26文字を、13文字ずつの2組に分けて並べる

// 主役はここ：対応表の下の段を、ばらばらに混ぜる。table[0] が、A の行き先
let table = [...ABC], before = [...ABC];
function mix() {
  before = table;
  table = shuffle(ABC);
  fly = calm ? 1 : 0;
  time = 0;
}
function change(c) { return table[ABC.indexOf(c)]; }

let fly = 1;             // 混ぜる動きの進み具合
let word = 0, time = 0, calm = false;

function setup() {
  const canvas = makeStage("文字を入れかえると、|暗号になる",
    "もとに戻すには、この対応表が要る。",
    "上の段がもとの字、下の段が変わったあとの字です。並びは毎回でたらめに決めているので、たまに、もとと同じ字に変わる字もあります。光は演出です。",
    PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", "アルファベット26文字の対応表と、変わっていく言葉");
  textFont("sans-serif");
  stageButton("混ぜる", mix);
  stageButton("別の言葉", () => { word = (word + 1) % WORDS.length; time = 0; });
  const style = document.createElement("style");
  style.textContent = ".tall .lead{margin-top:10px}";
  document.head.append(style);
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  mix();
  windowResized();
}

function draw() {
  const seconds = Math.min(deltaTime / 1000, 0.05), letters = [...WORDS[word]];
  fly = Math.min(1, fly + seconds / FLY);
  const still = fly === 1;
  if (still) time += seconds;
  if (time > letters.length * STEP + REST) time = 0;
  const done = calm ? letters.length : time / STEP;

  clear();
  scale(stage.k);
  drawRoom();
  drawTable(still ? letters.filter((c, i) => done >= i) : []);
  drawWords(letters, done, still);
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);

  if (!still) stageSay("下の段を、混ぜている……", "");
  else stageSay(`「${WORDS[word]}」→「${letters.map(change).join("")}」`, "どの字が何に変わるかは、ばらばら。同じ字は、いつも同じ字に変わる");
}

function drawRoom() {
  const X = stage.frame / 2, Y = stage.view / 2;
  const pen = drawingContext, glow = pen.createRadialGradient(X, Y, 20, X, Y, stage.frame * 0.7);
  glow.addColorStop(0, "#2a2350");
  glow.addColorStop(1, "#0b0a18");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, stage.frame, stage.view);
}

// ---- 対応表。上の段がもとの字、下の段が変わったあとの字 ----
function cell() { return Math.min((stage.frame - 24) / COLS, stage.view * 0.115); }
function spot(i, low) {              // i 番目の字の、上の段（low = 0）と下の段（low = 1）の真ん中
  const w = cell(), group = Math.floor(i / COLS);
  return [stage.frame / 2 + (i % COLS - (COLS - 1) / 2) * w, stage.view * (group ? 0.625 : 0.375) + (low - 0.5) * w * 1.06];
}
function drawTable(used) {
  const w = cell();
  ABC.forEach((c, i) => {
    const [x, y] = spot(i, 0), [, y2] = spot(i, 1), lit = used.includes(c);
    stroke(11, 10, 24);
    strokeWeight(1.5);
    fill(lit ? "#c08a2e" : "#6b4a1c");
    rect(x - w / 2, y - w * 0.53, w, w * 1.06, 3, 3, 0, 0);
    fill(lit ? "#8d62b8" : "#4a2f63");
    rect(x - w / 2, y2 - w * 0.53, w, w * 1.06, 0, 0, 3, 3);
    drawLetter(c, x, y, w * 0.68, LIGHT);
  });
  const q = fly * fly * (3 - 2 * fly);            // 下の段の字が、新しい場所へ飛ぶ
  table.forEach((c, i) => {
    const [ax, ay] = spot(before.indexOf(c), 1), [bx, by] = spot(i, 1);
    drawLetter(c, lerp(ax, bx, q), lerp(ay, by, q), w * 0.68 * (1 + Math.sin(q * PI) * 0.7), fly < 1 ? GOLD : LIGHT);
  });
}
function drawLetter(c, x, y, size, tone) {
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(size);
  fill(tone);
  text(c, x, y);
}

// ---- 上にもとの言葉、下に暗号。光が、対応表を通って下りてくる ----
function drawWords(letters, done, still) {
  const size = stage.view * 0.11, step = size * 1.15, at = (i) => stage.frame / 2 + (i - (letters.length - 1) / 2) * step;
  const high = stage.view * 0.15, low = stage.view * 0.88, w = cell();
  noStroke();
  textAlign(LEFT, CENTER);
  textSize(12);
  fill(255, 243, 214, 170);
  text("もとの言葉", 14, stage.view * 0.055);
  text("暗号", 14, stage.view * 0.8);
  letters.forEach((c, i) => {
    const p = constrain(done - i, 0, 1), now = still && done >= i && done < i + 1 && !calm;
    drawLetter(c, at(i), high, size, now ? GOLD : LIGHT);
    if (!still) return;
    if (p >= 1) drawLetter(change(c), at(i), low, size, RED);
    else {
      fill(255, 122, 77, 70);
      rect(at(i) - step * 0.3, low + size * 0.5, step * 0.6, 2);
    }
    if (!now) return;
    const k = ABC.indexOf(c), top = spot(k, 0), under = spot(k, 1);
    const road = [[at(i), high + size * 0.55], top, under, [at(i), low - size * 0.5]], part = p * 3, n = Math.min(2, Math.floor(part)), q = part - n;
    const tip = [lerp(road[n][0], road[n + 1][0], q), lerp(road[n][1], road[n + 1][1], q)];
    for (const [thick, o] of [[7, 50], [2.2, 255]]) {
      noFill();
      stroke(n < 2 ? color(255, 215, 106, o) : color(255, 122, 77, o));
      strokeWeight(thick);
      beginShape();
      road.slice(0, n + 1).forEach((v) => vertex(...v));
      vertex(...tip);
      endShape();
    }
    if (part > 1) badge(c, ...top, w, GOLD);
    if (part > 2) badge(change(c), ...under, w, RED);
    noStroke();
    fill(255);
    circle(...tip, 7);
  });
}
function badge(c, x, y, w, tone) {
  noStroke();
  fill(tone);
  rect(x - w * 0.5, y - w * 0.53, w, w * 1.06, 3);
  drawLetter(c, x, y, w * 0.8, "#1b1230");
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
