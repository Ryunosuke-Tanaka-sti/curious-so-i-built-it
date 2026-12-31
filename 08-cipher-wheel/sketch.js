// 文字の輪を回すと、暗号になる
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const WORDS = ["ひみつ", "ねこ", "たからもの", "よる", "すいか"];   // 5文字まで。KANA にある文字だけ
const FIRST = 3;         // 最初にずらす数。シーザーも3つだった
const STEP = 0.9;        // 1文字を変える秒数（演出の値）
const REST = 1.8;        // 全部変えたあと、くり返すまでの秒数（演出の値）
// ------------------------------------------

const KANA = [..."あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"];
const SIZE = KANA.length;

const PAPER = "#fcfbf6";
const INK = "#26345c";
const LIGHT = "#fff3d6";
const GOLD = "#ffd76a";
const RED = "#ff7a4d";
const PHONE_VIEW = 334;

// 主役はここ：外の輪の字の、内側にある字に置きかえる
function change(c, n) { return KANA[(KANA.indexOf(c) + n) % SIZE]; }

let move = FIRST;        // ずらす数
let turn = 0;            // 画面での輪の回り具合。少し遅れてついてくる
let word = 0, time = 0, calm = false, slider, sliderOut;

function setup() {
  const canvas = makeStage("文字の輪を回すと、|暗号になる",
    "もとの言葉に戻すには、同じ数だけ、逆に回せばいい。",
    "ひらがな46文字の輪です。濁点と小さい文字は使っていません。シーザーが使ったのはローマ字で、輪の道具を使ったという記録ではありません。輪と光は演出です。",
    PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", "ひらがなが刻まれた2枚の輪と、変わっていく言葉");
  textFont("sans-serif");
  slider = stageSlider("ずらす数", 0, SIZE - 1, FIRST, 1, sayMove, choose);
  sliderOut = stage.el.slide.querySelector("output");
  stageButton("1つ回す", () => choose((move + 1) % SIZE));
  stageButton("別の言葉", () => { word = (word + 1) % WORDS.length; time = 0; });
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) turn = move;
  windowResized();
}
function sayMove(n) { return `${n}文字`; }
function choose(n) {
  move = n;
  slider.value = n;
  sliderOut.textContent = sayMove(n);
  time = 0;
  if (calm) turn = n;
}

function draw() {
  const seconds = Math.min(deltaTime / 1000, 0.05), letters = [...WORDS[word]];
  let far = move - turn;                          // 近いほうへ回す（45から0へは、1つ進むだけ）
  if (far > SIZE / 2) far -= SIZE;
  if (far < -SIZE / 2) far += SIZE;
  turn += far * (1 - Math.exp(-6 * seconds));
  if (Math.abs(far) < 0.01) turn = move;
  const still = turn === move;
  if (still) time += seconds;
  if (time > letters.length * STEP + REST) time = 0;
  const done = calm ? letters.length : time / STEP;

  clear();
  scale(stage.k);
  const X = stage.frame / 2, Y = stage.view / 2, R = Math.min(stage.frame, stage.view) / 2 - 9;
  drawRoom(X, Y);
  drawRing(X, Y, R, R * 0.855, 0, ["#8a5a1c", "#e2b254", "#7a4a16"]);
  drawRing(X, Y, R * 0.845, R * 0.70, turn, ["#4a2f63", "#8d62b8", "#3a2450"]);
  drawMiddle(X, Y, R, letters, done, still);
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);

  if (!still) stageSay("輪が回っている……", "");
  else if (move === 0) stageSay("ずらしていないので、そのまま", "輪を回すと、字が変わる");
  else stageSay(`「${WORDS[word]}」→「${letters.map((c) => change(c, move)).join("")}」`,
    move === 3 ? "3つずらす。シーザーも、同じ数だった" : `どの字も、${move}つ先の字に変わる`);
}

function drawRoom(X, Y) {
  const pen = drawingContext, glow = pen.createRadialGradient(X, Y, 20, X, Y, stage.frame * 0.7);
  glow.addColorStop(0, "#2a2350");
  glow.addColorStop(1, "#0b0a18");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, stage.frame, stage.view);
}

// ---- 輪。angle(i) は、上を0番にして時計回り ----
function spot(X, Y, r, i) {
  const a = i / SIZE * TWO_PI - HALF_PI;
  return [X + r * Math.cos(a), Y + r * Math.sin(a), a + HALF_PI];
}
function drawRing(X, Y, out, inner, by, tones) {
  const pen = drawingContext, shine = pen.createLinearGradient(X - out, Y - out, X + out, Y + out);
  shine.addColorStop(0, tones[1]);
  shine.addColorStop(0.35, tones[0]);
  shine.addColorStop(0.6, tones[1]);
  shine.addColorStop(1, tones[2]);
  pen.beginPath();
  pen.arc(X, Y, out, 0, Math.PI * 2);
  pen.arc(X, Y, inner, 0, Math.PI * 2, true);
  pen.fillStyle = shine;
  pen.fill();
  stroke(255, 240, 200, 120);
  strokeWeight(1);
  noFill();
  circle(X, Y, out * 2);
  circle(X, Y, inner * 2);
  const r = (out + inner) / 2, size = Math.min((out - inner) * 0.72, TWO_PI * r / SIZE * 0.92);
  for (let i = 0; i < SIZE; i++) {
    stroke(20, 12, 20, 90);
    line(...spot(X, Y, inner, i - by + 0.5).slice(0, 2), ...spot(X, Y, out, i - by + 0.5).slice(0, 2));
    drawLetter(KANA[i], ...spot(X, Y, r, i - by), size, LIGHT);
  }
}
function drawLetter(c, x, y, a, size, tone) {
  push();
  translate(x, y);
  rotate(a);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(size);
  fill(tone);
  text(c, 0, 0);
  pop();
}

// ---- 真ん中：もとの言葉と、変わった言葉。光が、輪を通って下りてくる ----
function drawMiddle(X, Y, R, letters, done, still) {
  const step = Math.min(R * 0.27, R * 1.15 / letters.length), at = (i) => X + (i - (letters.length - 1) / 2) * step;
  const high = Y - R * 0.19, low = Y + R * 0.24;
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(12);
  fill(255, 243, 214, 170);
  text("もとの言葉", X, high - R * 0.22);
  text("暗号", X, low + R * 0.22);
  letters.forEach((c, i) => {
    const p = constrain(done - i, 0, 1), now = still && done >= i && done < i + 1 && !calm;
    drawLetter(c, at(i), high, 0, step * 0.8, now ? GOLD : LIGHT);
    if (!still) drawLetter(change(c, (Math.round(turn) + SIZE) % SIZE), at(i), low, 0, step * 0.8, "rgba(255,122,77,0.35)");
    else if (p >= 1) drawLetter(change(c, move), at(i), low, 0, step * 0.8, RED);
    else {
      fill(255, 122, 77, 70);
      rect(at(i) - step * 0.3, low + step * 0.36, step * 0.6, 2);
    }
    if (!now) return;
    const k = KANA.indexOf(c), [ox, oy, oa] = spot(X, Y, R * 0.9275, k), [ix, iy, ia] = spot(X, Y, R * 0.7725, k);
    const road = [[at(i), high], [ox, oy], [ix, iy], [at(i), low]], part = p * 3, n = Math.min(2, Math.floor(part)), q = part - n;
    const head = [lerp(road[n][0], road[n + 1][0], q), lerp(road[n][1], road[n + 1][1], q)];
    for (const [w, o] of [[7, 50], [2.2, 255]]) {
      noFill();
      stroke(n < 2 ? color(255, 215, 106, o) : color(255, 122, 77, o));
      strokeWeight(w);
      beginShape();
      road.slice(0, n + 1).forEach((v) => vertex(...v));
      vertex(...head);
      endShape();
    }
    if (part > 1) badge(c, ox, oy, oa, R, GOLD);
    if (part > 2) badge(change(c, move), ix, iy, ia, R, RED);
    noStroke();
    fill(255);
    circle(...head, 7);
  });
}
function badge(c, x, y, a, R, tone) {
  noStroke();
  fill(tone);
  circle(x, y, R * 0.19);
  drawLetter(c, x, y, a, R * 0.14, "#1b1230");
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
