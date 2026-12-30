// 本を鍵にすると、数字の暗号になる
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const WORDS = ["いぬがいない", "とけいのうら", "なかまはうそだ"];   // 下の本文にある、ひらがなだけ。7文字まで
const STEP = 1.5;        // 1文字を数字にする秒数（演出の値）
const REST = 3.5;        // 全部数字にしたあと、くり返すまでの秒数（演出の値）
// 鍵の本：夏目漱石『吾輩は猫である』の最初の8文（青空文庫）
const BOOK = ["吾輩は猫である。", "名前はまだ無い。", "どこで生れたかとんと見当がつかぬ。",
  "何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。",
  "吾輩はここで始めて人間というものを見た。", "しかもあとで聞くとそれは書生という人間中で一番獰悪な種族であったそうだ。",
  "この書生というのは時々我々を捕えて煮て食うという話である。", "しかしその当時は何という考もなかったから別段恐しいとも思わなかった。"];
// ------------------------------------------

const PAPER = "#fcfbf6";
const INK = "#26345c";
const PAGE = "#f3e7cb";
const PRINT = "#4b3a2a";
const GOLD = "#ffcf4d";
const RED = "#c5362b";
const LIGHT = "#fff3d6";
const PHONE_VIEW = 334;
const TALL = 13;         // 1行に13文字

// 主役はここ：言葉の1文字ずつに、本の中の場所を1つ選ぶ。同じ字でも、別の場所を使う
function places(c) {
  const found = [];
  BOOK.forEach((s, i) => [...s].forEach((x, k) => { if (x === c) found.push([i, k]); }));
  return found;
}
let word = 0, code = [], time = 0, calm = false;
function encode() {
  const last = code.map(String), used = [];
  code = [...WORDS[word]].map((c) => {
    const free = places(c).filter((p) => !used.includes(String(p)));
    const fresh = free.filter((p) => !last.includes(String(p)));
    const p = random(fresh.length ? fresh : free);
    used.push(String(p));
    return p;
  });
  time = 0;
}

function setup() {
  const canvas = makeStage("本を鍵にすると、|数字の暗号になる",
    "読むには、同じ本が要る。",
    "数字は「何文目-何文字目」です。「。」も1文字に数えます。本文は、青空文庫の『吾輩は猫である』の最初の8文です。場所は、押すたびにでたらめに選んでいます。光は演出です。",
    PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", "開いた本の中の文字が光って、数字に変わる");
  textFont("Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif");
  stageButton("別の数字で", encode);
  stageButton("別の言葉", () => { word = (word + 1) % WORDS.length; code = []; encode(); });
  const style = document.createElement("style");
  style.textContent = ".tall .lead{margin-top:10px}";
  document.head.append(style);
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  encode();
  windowResized();
}

function draw() {
  const letters = [...WORDS[word]];
  time += Math.min(deltaTime / 1000, 0.05);
  if (!calm && time > letters.length * STEP + REST) encode();
  const done = calm ? letters.length : Math.min(letters.length, time / STEP);
  const now = Math.floor(done), part = done - now;

  clear();
  scale(stage.k);
  drawDesk();
  drawBook(now, part);
  drawWords(letters, now, part);
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);

  if (now < letters.length) {
    const c = letters[now];
    const many = places(c).length;
    stageSay(`「${c}」を、本の中からさがす`, many > 1 ? `「${c}」は、この8文に${many}か所。どれを使ってもいい` : `「${c}」は、この8文に1か所だけ`);
  } else {
    const twin = letters.find((c, i) => letters.indexOf(c) !== i);
    stageSay(`「${WORDS[word]}」が、数字になった`, twin ? `「${twin}」は${letters.filter((c) => c === twin).length}回出てくるのに、数字は全部ちがう` : "「別の数字で」を押すと、同じ言葉が別の暗号になる");
  }
}

function drawDesk() {              // 夜の机と、スタンドの明かり
  const pen = drawingContext, X = stage.frame / 2, Y = stage.view * 0.45;
  const glow = pen.createRadialGradient(X, Y, 30, X, Y, stage.frame * 0.75);
  glow.addColorStop(0, "#8a5a2c");
  glow.addColorStop(0.55, "#4a2b16");
  glow.addColorStop(1, "#1d110b");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, stage.frame, stage.view);
}

// ---- 本。右のページに5文、左のページに3文。1文ごとに行を変える ----
function book() {
  const top = stage.view * 0.19, tall = stage.view * 0.6, wide = stage.frame - 20;
  const pitch = (wide - 34) / 18, size = Math.min(pitch * 0.8, (tall - 34) / TALL);
  return { x: 10, top, tall, wide, pitch, size, line: (tall - 30) / TALL };
}
function spot(i, k) {              // i 文目の k 文字目の、真ん中
  const b = book();
  let row = Math.floor(k / TALL);
  for (let n = 0; n < i; n++) row += Math.ceil(BOOK[n].length / TALL);
  return [b.x + b.wide - 9 - (row + 0.5) * b.pitch - (row > 8 ? 16 : 0), b.top + 22 + (k % TALL + 0.5) * b.line];
}
function drawBook(now, part) {
  const b = book(), mid = b.x + b.wide / 2;
  noStroke();
  fill(20, 10, 5, 130);
  rect(b.x + 4, b.top + 7, b.wide, b.tall, 5);
  fill("#7a2e22");
  rect(b.x - 4, b.top - 4, b.wide + 8, b.tall + 9, 5);
  fill(PAGE);
  rect(b.x, b.top, b.wide, b.tall, 3);
  const pen = drawingContext, fold = pen.createLinearGradient(mid - 16, 0, mid + 16, 0);
  fold.addColorStop(0, "rgba(90,55,25,0)");
  fold.addColorStop(0.5, "rgba(90,55,25,.42)");
  fold.addColorStop(1, "rgba(90,55,25,0)");
  pen.fillStyle = fold;
  pen.fillRect(mid - 16, b.top, 32, b.tall);

  const run = code[now], head = run ? Math.min(run[1], Math.floor(constrain((part - 0.12) / 0.5, 0, 1) * (run[1] + 1)) - (part < 0.12 ? 1 : 0)) : -1;
  BOOK.forEach((s, i) => {
    const [nx] = spot(i, 0), live = run && run[0] === i;
    if (live) {
      fill(RED);
      circle(nx, b.top + 12, 17);
    }
    fill(live ? 255 : RED);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(12);
    text(i + 1, nx, b.top + 12);
    textStyle(NORMAL);
    [...s].forEach((c, k) => {
      const [x, y] = spot(i, k), past = code.findIndex((p, n) => n < now && p[0] === i && p[1] === k);
      noStroke();
      if (past >= 0) {
        fill(GOLD);
        rect(x - b.pitch * 0.46, y - b.line * 0.5, b.pitch * 0.92, b.line, 2);
      } else if (live && k <= head) {          // 文の頭から、1文字ずつ数えていく
        fill(255, 190, 60, k === run[1] ? 255 : 95);
        rect(x - b.pitch * 0.46, y - b.line * 0.5, b.pitch * 0.92, b.line, 2);
      }
      upright(c, x, y, b.size, PRINT);
    });
  });
  if (run && head >= 0) {                      // 数えている数
    const [x, y] = spot(run[0], head), X = constrain(x - 24, 18, stage.frame - 18);
    noStroke();
    fill(RED);
    rect(X - 14, y - 11, 28, 22, 4);
    fill(255);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(15);
    text(head + 1, X, y);
    textStyle(NORMAL);
  }
}

// ---- 上にもとの言葉、下に数字 ----
function drawWords(letters, now, part) {
  const step = (stage.frame - 20) / 7, at = (i) => stage.frame / 2 + (i - (letters.length - 1) / 2) * step;
  const high = stage.view * 0.095, low = stage.view * 0.9;
  textAlign(CENTER, CENTER);
  letters.forEach((c, i) => {
    noStroke();
    fill(i === now ? GOLD : LIGHT);
    textSize(stage.view * 0.083);
    text(c, at(i), high);
    const show = i < now ? 1 : i === now ? constrain((part - 0.68) / 0.2, 0, 1) : 0;
    fill(255, 243, 214, 60);
    if (show < 1) rect(at(i) - step * 0.32, low + 12, step * 0.64, 2);
    if (!show) return;
    const [sx, sy] = spot(...code[i]), x = lerp(sx, at(i), show), y = lerp(sy, low, show);
    fill(show < 1 ? GOLD : "#ffe7a6");
    textStyle(BOLD);
    textSize(19);
    text(`${code[i][0] + 1}-${code[i][1] + 1}`, x, y);
    textStyle(NORMAL);
  });
}

// ---- 縦書きの1文字（cipher-book/vertical.js） ----
function upright(c, x, y, size, tone) {
  if ("ー／＼".includes(c)) {                      // 縦にのびる記号は、線で描く
    const a = size * 0.36, slant = c === "ー" ? 0 : size * 0.22;
    noFill();
    stroke(tone);
    strokeWeight(Math.max(1, size * 0.08));
    if (c === "＼") line(x - slant, y - size * 0.5, x + slant, y + a);
    else line(x + slant, y - a, x - slant, y + (slant ? size * 0.5 : a));
    noStroke();
    return;
  }
  if (c === "ゝ") {                               // くり返しの記号。字がないスマホやパソコンがあるので、線で描く
    noFill();
    stroke(tone);
    strokeWeight(Math.max(1, size * 0.09));
    bezier(x - size * 0.2, y - size * 0.3, x + size * 0.02, y - size * 0.16, x + size * 0.34, y + size * 0.12, x + size * 0.02, y + size * 0.3);
    noStroke();
    return;
  }
  const mark = "。、".includes(c), small = "っゃゅょァィゥェォッャュョ".includes(c);
  noStroke();
  fill(tone);
  textAlign(CENTER, CENTER);
  textSize(size);
  text(c, x + size * (mark ? 0.55 : small ? 0.1 : 0), y - size * (mark ? 0.55 : small ? 0.1 : 0));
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
