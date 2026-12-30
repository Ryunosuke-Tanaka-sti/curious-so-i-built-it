// 写真に、小説を丸ごと隠す
// 写真の1マスは、赤・緑・青の3つの数（0〜255）。その2進数の最後の1けたを、文字のけたに置きかえます。
// 写真は本物（photo.js）。計算は、ぜんぶ本当にしています。
// p5.js 1.11.3

// 自分版にするときは、隠す文は BOOK、写真は photo.js の PHOTO を変えます

const PAPER = "#fcfbf6", INK = "#26345c", GREEN = "#7dffb0", AMBER = "#ffc24a", DARK = "#04100b";
const UNDER = 121;              // 写真の下の、拡大を出す所の高さ
const LONG = 2.8;               // 動きの長さ（秒）。演出

let WIDE = 1512, TALL = 2016;   // 写真のマスの数。開いた写真に合わせて決まる
let original, hidden, now;      // 写真の数の列。元、隠したあと、いま見えているもの
let layers = {};                // 画面に出すための絵
let load;                       // 隠した中身（どの文字を、何バイト目に入れたか）
let state = "wait", act = null, spot = [756, 24];
let result = null, panel, touch, reading = false;
let photo = { w: 0, h: 0 }, buttons = {};

function setup() {
  phoneHeight();
  window.addEventListener("resize", phoneHeight, true);
  const canvas = makeStage("写真に、|小説を丸ごと隠す",
    "写真の1マスは、赤・緑・青の3つの数。その最後の1けただけを、文字に使っています。",
    "写真は、著者が撮った本物です。飛ぶ文字は演出です。隠しているだけで、鍵はかけていません。" + SOURCE, stage.phoneView);
  canvas.elt.setAttribute("aria-label", "路地から見上げた塔の写真を、隠す前と後で横に並べ、同じ1マスを拡大して赤・緑・青の数を2進数で見せる絵");
  textFont("monospace");
  addStyle(`.stage .slide{display:none}.stage .push{flex-wrap:wrap}.stage .push button{flex:1 1 45%}
.wide .lead{top:3.9em}.wide .push{top:8.3em}
.found{overflow-y:auto;padding:6px 10px;background:${DARK};font-size:.875em;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}`);
  buttons.hide = stageButton("隠す", () => {
    hidden = embed(1);
    show(hidden);
    result = null;
    reading = false;
    state = "hidden";
    play("hide", BOOK, GREEN);
  });
  buttons.dig = stageButton("取り出す", () => {
    result = readOut(now);
    state = "read";
    play("dig", result.words, GREEN);
  });
  onPhotos();
  panel = over("写真から取り出した文字");
  panel.classList.add("found");
  panel.tabIndex = 0;
  openPhoto(PHOTO).then((data) => {
    original = data;
    show(data);
    layers.original = layers.now;
    state = "start";
  });
  windowResized();        // 中身がそろったので、もう一度高さを合わせる
}

function readOut(data) {
  const long = new DataView(digOut(data, 4).buffer).getUint32(0), most = load.bytes.length;
  const bytes = digOut(data, long === most - 4 ? 4 + long : most);       // 長さまで化けていたら、入れたはずの長さで読む
  let wrong = 0;
  load.bytes.forEach((b, i) => { for (let x = b ^ bytes[i]; x; x >>= 1) wrong += x & 1; });
  return { words: new TextDecoder().decode(bytes.slice(4)), wrong: wrong / most / 8 };
}

function show(data) {
  now = data;
  layers.now = small(data, false);
  layers.tail = small(data, true);
}

// ---- 画面 ----
function play(kind, chars, ink) {
  const list = [...chars.replace(/\s/g, "")].slice(0, 4000);
  const bits = Array.from({ length: list.length ? 320 : 0 }, (_, i) => ({
    c: list[i % list.length], a: random(), end: random(), when: i / 320 * (LONG - 0.7), size: random(13, 22),
  }));
  act = { kind, ink, bits, time: 0 };
}

function draw() {
  place();
  clear();
  scale(stage.k);
  noStroke();
  fill(DARK);
  rect(0, 0, stage.frame, stage.view);
  const busy = !!act || state === "wait";
  for (const [name, b] of Object.entries(buttons)) b.disabled = busy || (state === "start" && name !== "hide");
  touch.forEach((e, n) => put(e, photo.at[n], 0, photo.w, photo.h, !busy && !reading));
  put(panel, 0, photo.h * 0.56, stage.frame, stage.view - photo.h * 0.56, !act && reading);
  showMessage();
  if (state === "wait") return;
  cut(layers.original, 0, 0, 1);
  if (state === "start") {
    fill(255, 14);
    rect(photo.at[1], 0, photo.w, photo.h);
    label("隠すと、", photo.at[1] + photo.w / 2, photo.h / 2 - 12, "#cfe9da", 15, CENTER, false);
    label("ここに出る", photo.at[1] + photo.w / 2, photo.h / 2 + 12, "#cfe9da", 15, CENTER, false);
  } else if (act) {
    act.time += min(deltaTime / 1000, 0.05);
    const line = constrain(act.time / (LONG - 0.4), 0, 1), into = act.kind === "hide";
    cut(into ? layers.now : layers.tail, 1, 0, line);
    cut(into ? layers.original : layers.now, 1, line, 1);
    drawFlight(line);
    if (act.time > LONG) {
      reading = act.kind === "dig";
      act = null;
    }
  } else cut(layers.now, 1, 0, 1);
  drawLoupe(0, original);
  if (state !== "start" && !act) drawLoupe(1, now);
  if (!act) label(carried(), stage.frame / 2, stage.view - 10, "#cfe9da", 13, CENTER, false);
  label("元の写真", photo.at[0] + 9, 15, AMBER, 13);
  if (state !== "start" && !act) label("隠したあと", photo.at[1] + 9, 15, GREEN, 13);
}

// 文字が、写真に吸いこまれる／写真から下に落ちる
// 吸いこむときは枠の外から来る。広い所では右のボタンの上から、縦に積むときはボタンのすき間から
function drawFlight(line) {
  const into = act.kind === "hide", w = stage.frame;
  drawLine(photo.h * line, act.ink);
  noStroke();
  textAlign(CENTER, CENTER);
  for (const b of act.bits) {
    const t = (act.time - b.when) / 0.7;
    if (t < 0 || t > 1) continue;
    const go = into ? t * t : 1 - (1 - t) ** 2;
    const edge = photo.h * constrain((b.when + (into ? 0.7 : 0)) / (LONG - 0.4), 0, 1);
    const inX = photo.at[1] + 8 + b.end * (photo.w - 16);
    const side = stage.wide && into;
    const outX = side ? w + 20 + b.a * (STAGE.w - w - 30) : 8 + b.a * (w - 16);
    const outY = side ? b.size + (b.a * 7.3 % 1) * (stage.view - b.size * 2) : stage.view + (into ? STAGE.out - 8 : -8);
    const px = lerp(into ? outX : inX, into ? inX : outX, go), py = lerp(into ? outY : edge, into ? edge : outY, go);
    const c = color(px > w || py > stage.view ? INK : act.ink);
    c.setAlpha(255 * (into ? 1 - go * 0.5 : min(1, (1 - t) * 3)));
    fill(c);
    textSize(max(2, b.size * (into ? 1 - go * 0.85 : 0.15 + go * 0.85)));
    text(b.c, px, py);
  }
  label(into ? "隠しています" : "集めています", photo.at[1] + 9, 15, act.ink, 13);
  label(Math.round([...(into ? BOOK : result.words)].length * line).toLocaleString() + "文字", photo.at[1] + photo.w - 8, photo.h - 18, act.ink, 20, RIGHT);
}

function drawLoupe(side, seen) {                       // 同じマスを拡大して、数と2進数で見せる
  const [px, py] = spot, left = photo.at[side], cell = min(photo.w * 0.45 / 7, 13), top = photo.h + 8;
  const s = photo.w / WIDE;
  frameAt(left + constrain(px * s - 6, 1, photo.w - 13), constrain(py * s - 6, 1, photo.h - 13), 12, 12);
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
    const x = px + a, y = py + b;
    if (x < 0 || y < 0 || x >= WIDE || y >= TALL) continue;
    const i = (y * WIDE + x) * 4;
    fill(seen[i], seen[i + 1], seen[i + 2]);
    rect(left + (a + 3) * cell, top + (b + 3) * cell, cell + 0.6, cell + 0.6);
  }
  frameAt(left + 3 * cell, top + 3 * cell, cell, cell);
  const at = (py * WIDE + px) * 4, x = left + cell * 7 + 7, step = min((left + photo.w - x) / 8, 11);
  ["赤", "緑", "青"].forEach((name, c) => {
    const y = top + 6 + c * 32, v = seen[at + c], moved = v !== original[at + c];
    label(name, x, y, ["#ff8d84", "#8dff9f", "#8fc0ff"][c], 13, LEFT, false);
    label(v + "", x + 20, y, moved ? AMBER : "#cfe9da", 14, LEFT, false);
    [...v.toString(2).padStart(8, "0")].forEach((d, k) =>
      label(d, x + (k + 0.5) * step, y + 15, moved && (v ^ original[at + c]) >> (7 - k) & 1 ? AMBER : "#7fae95", 14, CENTER, false));
  });
}

function carried() {                                   // このマスが、どの文字のかけらを持っているか
  if (!load) return "写真をタップすると、そこを拡大";
  const n = spot[1] * WIDE + spot[0];
  if (n >= load.cells) return "この1マスは、使っていない";
  const byte = Math.floor(n * 3 / 8) - 4;
  if (byte < 0) return "この1マスには、文の長さ";
  load.letters ||= [...BOOK].flatMap((c) => Array(new TextEncoder().encode(c).length).fill(c));
  const c = load.letters[byte % load.one];
  return `この1マスに、「${c === "\n" ? "改行" : c === "　" ? "空白" : c}」のかけら`;
}

function showMessage() {
  const letters = [...BOOK].length.toLocaleString();
  const say = {
    wait: ["写真を開いています…", ""],
    start: [`この写真に、${letters}文字を隠す`, "『走れメロス』の全文を、写真の中に入れます。"],
    hidden: [`${letters}文字、ぜんぶ入った`, "左右をくらべると、数は最大で1ずれただけ。「取り出す」で、文に戻します。"],
  }[state];
  let [a, b] = say || [];
  if (state === "read") [a, b] = ["1文字もまちがえずに戻った", "黒い所を動かすと、終わりまで読める。"];
  if (act) [a, b] = act.kind === "hide" ? ["文字を、混ぜています…", "使うのは、2進数の最後の1けただけ。"] : ["文字を、取り出しています…", "最後の1けたを集めて、文字に戻す。"];
  stageSay(a, b);
  const out = result && !act ? result.words : "";
  if (panel.words === out) return;
  panel.words = out;
  panel.textContent = out;                             // 化けた文字も入るので、HTML としては読ませない
  panel.scrollTop = 0;
  panel.style.color = result && GREEN;
}

// ---- 写真を開いて、数の列にする ----
function openPhoto(url) {                              // 画像ファイルを開いて、赤・緑・青・透明さの数の列にする
  const img = new Image();
  img.src = url;
  return img.decode().then(() => {
    WIDE = img.naturalWidth;
    TALL = img.naturalHeight;
    const c = document.createElement("canvas"), pen = c.getContext("2d", { willReadFrequently: true });
    c.width = WIDE;
    c.height = TALL;
    pen.drawImage(img, 0, 0);
    const data = pen.getImageData(0, 0, WIDE, TALL).data;
    c.width = c.height = 0;                            // スマホのメモリを空ける
    return data;
  });
}

function small(data, last) {                           // 画面に出す絵。2×2マスを1つに平均する。last なら、最後の1けただけを光らせる
  const w = WIDE >> 1, h = TALL >> 1, out = new ImageData(w, h), to = out.data, row = WIDE * 4;
  for (let y = 0, o = 0; y < h; y++) for (let x = 0, i = y * 2 * row; x < w; x++, i += 8, o += 4) {
    for (let c = 0; c < 3; c++) {
      const a = data[i + c], b = data[i + c + 4], d = data[i + c + row], e = data[i + c + row + 4];
      to[o + c] = last ? ((a & 1) + (b & 1) + (d & 1) + (e & 1)) * 63.75 : (a + b + d + e) / 4;
    }
    to[o + 3] = 255;
  }
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d").putImageData(out, 0, 0);
  return c;
}

// ---- 主役はここ：隠す、取り出す ----
const room = () => Math.floor(WIDE * TALL * 3 / 8);    // 入る量（バイト）

function embed(copies) {                               // 最後の1けたを、文字のけたに置きかえる
  const one = new TextEncoder().encode(BOOK), long = one.length * copies;
  const bytes = new Uint8Array(4 + long);
  new DataView(bytes.buffer).setUint32(0, long);       // はじめの4バイトは、長さ
  for (let i = 0; i < copies; i++) bytes.set(one, 4 + one.length * i);
  const data = original.slice(), total = copies ? bytes.length * 8 : 0;
  for (let at = 0, i = 0; at < total; i++) {
    if (i % 4 === 3) continue;                         // 4つに1つは「透明さ」なので、さわらない
    data[i] = (data[i] & 254) | (bytes[at >> 3] >> (7 - at % 8) & 1);
    at++;
  }
  load = { bytes, one: one.length, cells: Math.ceil(total / 3) };
  return data;
}

function digOut(data, count) {                         // 最後の1けただけを集めて、バイトに戻す
  const out = new Uint8Array(count);
  for (let at = 0, i = 0; at < count * 8; i++) {
    if (i % 4 === 3) continue;
    out[at >> 3] |= (data[i] & 1) << (7 - at % 8);
    at++;
  }
  return out;
}

// ---- 並べ方：左右に写真を1枚ずつ、その下に同じ場所の拡大 ----
const GAP = 6;
const shape = () => WIDE / TALL;
function phoneHeight() {
  const w = Math.min(document.documentElement.clientWidth - 24, 460);
  stage.phoneView = Math.round((w - GAP) / 2 / shape()) + UNDER;
}
function place() {
  photo.w = min((stage.frame - GAP) / 2, (stage.view - UNDER) * shape());
  photo.h = photo.w / shape();
  photo.at = [(stage.frame - GAP) / 2 - photo.w, (stage.frame + GAP) / 2];      // 左の写真と、右の写真の左はし
}
function onPhotos(action) {                            // どちらの写真をタップしても、同じ場所を拡大する
  touch = [0, 1].map((n) => {
    const e = over(n ? "右の絵。タップした所を拡大します" : "左の写真。タップした所を拡大します");
    e.onclick = (at) => {
      const r = e.getBoundingClientRect(), go = (v, most) => constrain(floor(v * most), 0, most - 1);
      spot = [go((at.clientX - r.left) / r.width, WIDE), go((at.clientY - r.top) / r.height, TALL)];
      if (action) action();
    };
    return e;
  });
}
function cut(img, side, from, to) {                    // 絵の、上から何割めから何割めまでを出す
  if (to > from) drawingContext.drawImage(img, 0, img.height * from, img.width, img.height * (to - from), photo.at[side], photo.h * from, photo.w, photo.h * (to - from));
}
function frameAt(x, y, w, h) {                         // 白い枠
  noFill();
  stroke(0, 150);
  strokeWeight(4);
  rect(x, y, w, h);
  stroke(255);
  strokeWeight(1.5);
  rect(x, y, w, h);
  noStroke();
}
function over(name) {                                  // 絵の上に重ねる部品
  const e = document.createElement("div");
  e.setAttribute("aria-label", name);
  e.className = "over-view";
  stage.el.view.append(e);
  return e;
}
function put(e, x, y, w, h, on) {
  const css = [x, y, w, h].map((v) => v * stage.k + "px").join();
  if (e.spotNow !== css) { [e.style.left, e.style.top, e.style.width, e.style.height] = css.split(","); e.spotNow = css; }
  e.style.display = on ? "block" : "none";
}
function addStyle(more) {
  const style = document.createElement("style");
  style.textContent = `
.stage .push button{font-size:.875em;height:3.43em;padding:0 1px;white-space:nowrap}
.stage button:disabled{opacity:.4;cursor:default}
.over-view{position:absolute;z-index:3;box-sizing:border-box}
.over-view:focus-visible{outline:3px solid #3f7bff;outline-offset:-3px}
.tall{padding:8px 12px 0}.tall .head{margin:6px 0 0}.tall .detail{min-height:2.8em;font-size:.9375em}.tall .foot{margin-top:4px}
${more}`;
  document.head.append(style);
}

// ---- 部品 ----
function drawZoom(side, data, last = true) {                        // 写真の下に、同じ場所を大きく出す
  const left = photo.at[side], top = photo.h + 6, w = floor(photo.w / CELL), h = floor((stage.view - top) / CELL);
  const x = floor(constrain(spot[0] - w / 2, 0, WIDE - w)), y = floor(constrain(spot[1] - h / 2, 0, TALL - h));
  const name = [x, y, w, h].join();
  if (!zoom[side] || zoom[side].name !== name) {
    const c = document.createElement("canvas"), out = new ImageData(w, h);
    c.width = w;
    c.height = h;
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
      const i = ((y + b) * WIDE + x + a) * 4, o = (b * w + a) * 4;
      for (let k = 0; k < 3; k++) out.data[o + k] = last ? (data[i + k] & 1) * 255 : data[i + k];
      out.data[o + 3] = 255;
    }
    c.getContext("2d").putImageData(out, 0, 0);
    zoom[side] = c;
    c.name = name;
    c.top = y;
  }
  const pen = drawingContext;
  pen.imageSmoothingEnabled = false;
  pen.drawImage(zoom[side], left, top, photo.w, h * photo.w / w);
  pen.imageSmoothingEnabled = true;
  const s = photo.w / WIDE, bw = max(w * s, 12), bh = max(h * s, 12);
  frameAt(left + constrain((x + w / 2) * s - bw / 2, 1, photo.w - bw - 1), constrain((y + h / 2) * s - bh / 2, 1, photo.h - bh - 1), bw, bh);
}

function drawLine(y, ink) {                            // 右の写真の上を動く、光る線
  noStroke();
  for (let i = 0; i < min(24, y); i++) {
    const c = color(ink);
    c.setAlpha(110 - i * 4.5);
    fill(c);
    rect(photo.at[1], y - i, photo.w, 1);
  }
}
function label(chars, x, y, ink, size, side = LEFT, back = true) {
  push();
  textSize(size);
  textAlign(side, CENTER);
  noStroke();
  if (back) {                                          // 写真の上でも読めるように、下に暗い帯をしく
    const w = textWidth(chars) + 10;
    fill(4, 16, 11, 190);
    rect(side === RIGHT ? x - w + 5 : x - 5, y - size * 0.75, w, size * 1.5, 3);
  }
  fill(ink);
  text(chars, x, y);
  pop();
}
function mark(button, on) { button.setAttribute("aria-pressed", on); }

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

// ---- 隠す文 ----
const SOURCE = "本文は、太宰治「走れメロス」（青空文庫。底本は「太宰治全集3」ちくま文庫、筑摩書房。入力 金川一之、校正 高橋美奈子）。" +
  "ふりがなと、文字の位置の指定は外しました。";
const BOOK = `　メロスは激怒した。必ず、かの邪智暴虐の王を除かなければならぬと決意した。メロスには政治がわからぬ。メロスは、村の牧人である。笛を吹き、羊と遊んで暮して来た。けれども邪悪に対しては、人一倍に敏感であった。きょう未明メロスは村を出発し、野を越え山越え、十里はなれた此のシラクスの市にやって来た。メロスには父も、母も無い。女房も無い。十六の、内気な妹と二人暮しだ。この妹は、村の或る律気な一牧人を、近々、花婿として迎える事になっていた。結婚式も間近かなのである。メロスは、それゆえ、花嫁の衣裳やら祝宴の御馳走やらを買いに、はるばる市にやって来たのだ。先ず、その品々を買い集め、それから都の大路をぶらぶら歩いた。メロスには竹馬の友があった。セリヌンティウスである。今は此のシラクスの市で、石工をしている。その友を、これから訪ねてみるつもりなのだ。久しく逢わなかったのだから、訪ねて行くのが楽しみである。歩いているうちにメロスは、まちの様子を怪しく思った。ひっそりしている。もう既に日も落ちて、まちの暗いのは当りまえだが、けれども、なんだか、夜のせいばかりでは無く、市全体が、やけに寂しい。のんきなメロスも、だんだん不安になって来た。路で逢った若い衆をつかまえて、何かあったのか、二年まえに此の市に来たときは、夜でも皆が歌をうたって、まちは賑やかであった筈だが、と質問した。若い衆は、首を振って答えなかった。しばらく歩いて老爺に逢い、こんどはもっと、語勢を強くして質問した。老爺は答えなかった。メロスは両手で老爺のからだをゆすぶって質問を重ねた。老爺は、あたりをはばかる低声で、わずか答えた。
「王様は、人を殺します。」
「なぜ殺すのだ。」
「悪心を抱いている、というのですが、誰もそんな、悪心を持っては居りませぬ。」
「たくさんの人を殺したのか。」
「はい、はじめは王様の妹婿さまを。それから、御自身のお世嗣を。それから、妹さまを。それから、妹さまの御子さまを。それから、皇后さまを。それから、賢臣のアレキス様を。」
「おどろいた。国王は乱心か。」
「いいえ、乱心ではございませぬ。人を、信ずる事が出来ぬ、というのです。このごろは、臣下の心をも、お疑いになり、少しく派手な暮しをしている者には、人質ひとりずつ差し出すことを命じて居ります。御命令を拒めば十字架にかけられて、殺されます。きょうは、六人殺されました。」
　聞いて、メロスは激怒した。「呆れた王だ。生かして置けぬ。」
　メロスは、単純な男であった。買い物を、背負ったままで、のそのそ王城にはいって行った。たちまち彼は、巡邏の警吏に捕縛された。調べられて、メロスの懐中からは短剣が出て来たので、騒ぎが大きくなってしまった。メロスは、王の前に引き出された。
「この短刀で何をするつもりであったか。言え！」暴君ディオニスは静かに、けれども威厳を以て問いつめた。その王の顔は蒼白で、眉間の皺は、刻み込まれたように深かった。
「市を暴君の手から救うのだ。」とメロスは悪びれずに答えた。
「おまえがか？」王は、憫笑した。「仕方の無いやつじゃ。おまえには、わしの孤独がわからぬ。」
「言うな！」とメロスは、いきり立って反駁した。「人の心を疑うのは、最も恥ずべき悪徳だ。王は、民の忠誠をさえ疑って居られる。」
「疑うのが、正当の心構えなのだと、わしに教えてくれたのは、おまえたちだ。人の心は、あてにならない。人間は、もともと私慾のかたまりさ。信じては、ならぬ。」暴君は落着いて呟き、ほっと溜息をついた。「わしだって、平和を望んでいるのだが。」
「なんの為の平和だ。自分の地位を守る為か。」こんどはメロスが嘲笑した。「罪の無い人を殺して、何が平和だ。」
「だまれ、下賤の者。」王は、さっと顔を挙げて報いた。「口では、どんな清らかな事でも言える。わしには、人の腹綿の奥底が見え透いてならぬ。おまえだって、いまに、磔になってから、泣いて詫びたって聞かぬぞ。」
「ああ、王は悧巧だ。自惚れているがよい。私は、ちゃんと死ぬる覚悟で居るのに。命乞いなど決してしない。ただ、――」と言いかけて、メロスは足もとに視線を落し瞬時ためらい、「ただ、私に情をかけたいつもりなら、処刑までに三日間の日限を与えて下さい。たった一人の妹に、亭主を持たせてやりたいのです。三日のうちに、私は村で結婚式を挙げさせ、必ず、ここへ帰って来ます。」
「ばかな。」と暴君は、嗄れた声で低く笑った。「とんでもない嘘を言うわい。逃がした小鳥が帰って来るというのか。」
「そうです。帰って来るのです。」メロスは必死で言い張った。「私は約束を守ります。私を、三日間だけ許して下さい。妹が、私の帰りを待っているのだ。そんなに私を信じられないならば、よろしい、この市にセリヌンティウスという石工がいます。私の無二の友人だ。あれを、人質としてここに置いて行こう。私が逃げてしまって、三日目の日暮まで、ここに帰って来なかったら、あの友人を絞め殺して下さい。たのむ、そうして下さい。」
　それを聞いて王は、残虐な気持で、そっと北叟笑んだ。生意気なことを言うわい。どうせ帰って来ないにきまっている。この嘘つきに騙された振りして、放してやるのも面白い。そうして身代りの男を、三日目に殺してやるのも気味がいい。人は、これだから信じられぬと、わしは悲しい顔して、その身代りの男を磔刑に処してやるのだ。世の中の、正直者とかいう奴輩にうんと見せつけてやりたいものさ。
「願いを、聞いた。その身代りを呼ぶがよい。三日目には日没までに帰って来い。おくれたら、その身代りを、きっと殺すぞ。ちょっとおくれて来るがいい。おまえの罪は、永遠にゆるしてやろうぞ。」
「なに、何をおっしゃる。」
「はは。いのちが大事だったら、おくれて来い。おまえの心は、わかっているぞ。」
　メロスは口惜しく、地団駄踏んだ。ものも言いたくなくなった。
　竹馬の友、セリヌンティウスは、深夜、王城に召された。暴君ディオニスの面前で、佳き友と佳き友は、二年ぶりで相逢うた。メロスは、友に一切の事情を語った。セリヌンティウスは無言で首肯き、メロスをひしと抱きしめた。友と友の間は、それでよかった。セリヌンティウスは、縄打たれた。メロスは、すぐに出発した。初夏、満天の星である。
　メロスはその夜、一睡もせず十里の路を急ぎに急いで、村へ到着したのは、翌る日の午前、陽は既に高く昇って、村人たちは野に出て仕事をはじめていた。メロスの十六の妹も、きょうは兄の代りに羊群の番をしていた。よろめいて歩いて来る兄の、疲労困憊の姿を見つけて驚いた。そうして、うるさく兄に質問を浴びせた。
「なんでも無い。」メロスは無理に笑おうと努めた。「市に用事を残して来た。またすぐ市に行かなければならぬ。あす、おまえの結婚式を挙げる。早いほうがよかろう。」
　妹は頬をあからめた。
「うれしいか。綺麗な衣裳も買って来た。さあ、これから行って、村の人たちに知らせて来い。結婚式は、あすだと。」
　メロスは、また、よろよろと歩き出し、家へ帰って神々の祭壇を飾り、祝宴の席を調え、間もなく床に倒れ伏し、呼吸もせぬくらいの深い眠りに落ちてしまった。
　眼が覚めたのは夜だった。メロスは起きてすぐ、花婿の家を訪れた。そうして、少し事情があるから、結婚式を明日にしてくれ、と頼んだ。婿の牧人は驚き、それはいけない、こちらには未だ何の仕度も出来ていない、葡萄の季節まで待ってくれ、と答えた。メロスは、待つことは出来ぬ、どうか明日にしてくれ給え、と更に押してたのんだ。婿の牧人も頑強であった。なかなか承諾してくれない。夜明けまで議論をつづけて、やっと、どうにか婿をなだめ、すかして、説き伏せた。結婚式は、真昼に行われた。新郎新婦の、神々への宣誓が済んだころ、黒雲が空を覆い、ぽつりぽつり雨が降り出し、やがて車軸を流すような大雨となった。祝宴に列席していた村人たちは、何か不吉なものを感じたが、それでも、めいめい気持を引きたて、狭い家の中で、むんむん蒸し暑いのも怺え、陽気に歌をうたい、手を拍った。メロスも、満面に喜色を湛え、しばらくは、王とのあの約束をさえ忘れていた。祝宴は、夜に入っていよいよ乱れ華やかになり、人々は、外の豪雨を全く気にしなくなった。メロスは、一生このままここにいたい、と思った。この佳い人たちと生涯暮して行きたいと願ったが、いまは、自分のからだで、自分のものでは無い。ままならぬ事である。メロスは、わが身に鞭打ち、ついに出発を決意した。あすの日没までには、まだ十分の時が在る。ちょっと一眠りして、それからすぐに出発しよう、と考えた。その頃には、雨も小降りになっていよう。少しでも永くこの家に愚図愚図とどまっていたかった。メロスほどの男にも、やはり未練の情というものは在る。今宵呆然、歓喜に酔っているらしい花嫁に近寄り、
「おめでとう。私は疲れてしまったから、ちょっとご免こうむって眠りたい。眼が覚めたら、すぐに市に出かける。大切な用事があるのだ。私がいなくても、もうおまえには優しい亭主があるのだから、決して寂しい事は無い。おまえの兄の、一ばんきらいなものは、人を疑う事と、それから、嘘をつく事だ。おまえも、それは、知っているね。亭主との間に、どんな秘密でも作ってはならぬ。おまえに言いたいのは、それだけだ。おまえの兄は、たぶん偉い男なのだから、おまえもその誇りを持っていろ。」
　花嫁は、夢見心地で首肯いた。メロスは、それから花婿の肩をたたいて、
「仕度の無いのはお互さまさ。私の家にも、宝といっては、妹と羊だけだ。他には、何も無い。全部あげよう。もう一つ、メロスの弟になったことを誇ってくれ。」
　花婿は揉み手して、てれていた。メロスは笑って村人たちにも会釈して、宴席から立ち去り、羊小屋にもぐり込んで、死んだように深く眠った。
　眼が覚めたのは翌る日の薄明の頃である。メロスは跳ね起き、南無三、寝過したか、いや、まだまだ大丈夫、これからすぐに出発すれば、約束の刻限までには十分間に合う。きょうは是非とも、あの王に、人の信実の存するところを見せてやろう。そうして笑って磔の台に上ってやる。メロスは、悠々と身仕度をはじめた。雨も、いくぶん小降りになっている様子である。身仕度は出来た。さて、メロスは、ぶるんと両腕を大きく振って、雨中、矢の如く走り出た。
　私は、今宵、殺される。殺される為に走るのだ。身代りの友を救う為に走るのだ。王の奸佞邪智を打ち破る為に走るのだ。走らなければならぬ。そうして、私は殺される。若い時から名誉を守れ。さらば、ふるさと。若いメロスは、つらかった。幾度か、立ちどまりそうになった。えい、えいと大声挙げて自身を叱りながら走った。村を出て、野を横切り、森をくぐり抜け、隣村に着いた頃には、雨も止み、日は高く昇って、そろそろ暑くなって来た。メロスは額の汗をこぶしで払い、ここまで来れば大丈夫、もはや故郷への未練は無い。妹たちは、きっと佳い夫婦になるだろう。私には、いま、なんの気がかりも無い筈だ。まっすぐに王城に行き着けば、それでよいのだ。そんなに急ぐ必要も無い。ゆっくり歩こう、と持ちまえの呑気さを取り返し、好きな小歌をいい声で歌い出した。ぶらぶら歩いて二里行き三里行き、そろそろ全里程の半ばに到達した頃、降って湧いた災難、メロスの足は、はたと、とまった。見よ、前方の川を。きのうの豪雨で山の水源地は氾濫し、濁流滔々と下流に集り、猛勢一挙に橋を破壊し、どうどうと響きをあげる激流が、木葉微塵に橋桁を跳ね飛ばしていた。彼は茫然と、立ちすくんだ。あちこちと眺めまわし、また、声を限りに呼びたててみたが、繋舟は残らず浪に浚われて影なく、渡守りの姿も見えない。流れはいよいよ、ふくれ上り、海のようになっている。メロスは川岸にうずくまり、男泣きに泣きながらゼウスに手を挙げて哀願した。「ああ、鎮めたまえ、荒れ狂う流れを！　時は刻々に過ぎて行きます。太陽も既に真昼時です。あれが沈んでしまわぬうちに、王城に行き着くことが出来なかったら、あの佳い友達が、私のために死ぬのです。」
　濁流は、メロスの叫びをせせら笑う如く、ますます激しく躍り狂う。浪は浪を呑み、捲き、煽り立て、そうして時は、刻一刻と消えて行く。今はメロスも覚悟した。泳ぎ切るより他に無い。ああ、神々も照覧あれ！　濁流にも負けぬ愛と誠の偉大な力を、いまこそ発揮して見せる。メロスは、ざんぶと流れに飛び込み、百匹の大蛇のようにのた打ち荒れ狂う浪を相手に、必死の闘争を開始した。満身の力を腕にこめて、押し寄せ渦巻き引きずる流れを、なんのこれしきと掻きわけ掻きわけ、めくらめっぽう獅子奮迅の人の子の姿には、神も哀れと思ったか、ついに憐愍を垂れてくれた。押し流されつつも、見事、対岸の樹木の幹に、すがりつく事が出来たのである。ありがたい。メロスは馬のように大きな胴震いを一つして、すぐにまた先きを急いだ。一刻といえども、むだには出来ない。陽は既に西に傾きかけている。ぜいぜい荒い呼吸をしながら峠をのぼり、のぼり切って、ほっとした時、突然、目の前に一隊の山賊が躍り出た。
「待て。」
「何をするのだ。私は陽の沈まぬうちに王城へ行かなければならぬ。放せ。」
「どっこい放さぬ。持ちもの全部を置いて行け。」
「私にはいのちの他には何も無い。その、たった一つの命も、これから王にくれてやるのだ。」
「その、いのちが欲しいのだ。」
「さては、王の命令で、ここで私を待ち伏せしていたのだな。」
　山賊たちは、ものも言わず一斉に棍棒を振り挙げた。メロスはひょいと、からだを折り曲げ、飛鳥の如く身近かの一人に襲いかかり、その棍棒を奪い取って、
「気の毒だが正義のためだ！」と猛然一撃、たちまち、三人を殴り倒し、残る者のひるむ隙に、さっさと走って峠を下った。一気に峠を駈け降りたが、流石に疲労し、折から午後の灼熱の太陽がまともに、かっと照って来て、メロスは幾度となく眩暈を感じ、これではならぬ、と気を取り直しては、よろよろ二、三歩あるいて、ついに、がくりと膝を折った。立ち上る事が出来ぬのだ。天を仰いで、くやし泣きに泣き出した。ああ、あ、濁流を泳ぎ切り、山賊を三人も撃ち倒し韋駄天、ここまで突破して来たメロスよ。真の勇者、メロスよ。今、ここで、疲れ切って動けなくなるとは情無い。愛する友は、おまえを信じたばかりに、やがて殺されなければならぬ。おまえは、稀代の不信の人間、まさしく王の思う壺だぞ、と自分を叱ってみるのだが、全身萎えて、もはや芋虫ほどにも前進かなわぬ。路傍の草原にごろりと寝ころがった。身体疲労すれば、精神も共にやられる。もう、どうでもいいという、勇者に不似合いな不貞腐れた根性が、心の隅に巣喰った。私は、これほど努力したのだ。約束を破る心は、みじんも無かった。神も照覧、私は精一ぱいに努めて来たのだ。動けなくなるまで走って来たのだ。私は不信の徒では無い。ああ、できる事なら私の胸を截ち割って、真紅の心臓をお目に掛けたい。愛と信実の血液だけで動いているこの心臓を見せてやりたい。けれども私は、この大事な時に、精も根も尽きたのだ。私は、よくよく不幸な男だ。私は、きっと笑われる。私の一家も笑われる。私は友を欺いた。中途で倒れるのは、はじめから何もしないのと同じ事だ。ああ、もう、どうでもいい。これが、私の定った運命なのかも知れない。セリヌンティウスよ、ゆるしてくれ。君は、いつでも私を信じた。私も君を、欺かなかった。私たちは、本当に佳い友と友であったのだ。いちどだって、暗い疑惑の雲を、お互い胸に宿したことは無かった。いまだって、君は私を無心に待っているだろう。ああ、待っているだろう。ありがとう、セリヌンティウス。よくも私を信じてくれた。それを思えば、たまらない。友と友の間の信実は、この世で一ばん誇るべき宝なのだからな。セリヌンティウス、私は走ったのだ。君を欺くつもりは、みじんも無かった。信じてくれ！　私は急ぎに急いでここまで来たのだ。濁流を突破した。山賊の囲みからも、するりと抜けて一気に峠を駈け降りて来たのだ。私だから、出来たのだよ。ああ、この上、私に望み給うな。放って置いてくれ。どうでも、いいのだ。私は負けたのだ。だらしが無い。笑ってくれ。王は私に、ちょっとおくれて来い、と耳打ちした。おくれたら、身代りを殺して、私を助けてくれると約束した。私は王の卑劣を憎んだ。けれども、今になってみると、私は王の言うままになっている。私は、おくれて行くだろう。王は、ひとり合点して私を笑い、そうして事も無く私を放免するだろう。そうなったら、私は、死ぬよりつらい。私は、永遠に裏切者だ。地上で最も、不名誉の人種だ。セリヌンティウスよ、私も死ぬぞ。君と一緒に死なせてくれ。君だけは私を信じてくれるにちがい無い。いや、それも私の、ひとりよがりか？　ああ、もういっそ、悪徳者として生き伸びてやろうか。村には私の家が在る。羊も居る。妹夫婦は、まさか私を村から追い出すような事はしないだろう。正義だの、信実だの、愛だの、考えてみれば、くだらない。人を殺して自分が生きる。それが人間世界の定法ではなかったか。ああ、何もかも、ばかばかしい。私は、醜い裏切り者だ。どうとも、勝手にするがよい。やんぬる哉。――四肢を投げ出して、うとうと、まどろんでしまった。
　ふと耳に、潺々、水の流れる音が聞えた。そっと頭をもたげ、息を呑んで耳をすました。すぐ足もとで、水が流れているらしい。よろよろ起き上って、見ると、岩の裂目から滾々と、何か小さく囁きながら清水が湧き出ているのである。その泉に吸い込まれるようにメロスは身をかがめた。水を両手で掬って、一くち飲んだ。ほうと長い溜息が出て、夢から覚めたような気がした。歩ける。行こう。肉体の疲労恢復と共に、わずかながら希望が生れた。義務遂行の希望である。わが身を殺して、名誉を守る希望である。斜陽は赤い光を、樹々の葉に投じ、葉も枝も燃えるばかりに輝いている。日没までには、まだ間がある。私を、待っている人があるのだ。少しも疑わず、静かに期待してくれている人があるのだ。私は、信じられている。私の命なぞは、問題ではない。死んでお詫び、などと気のいい事は言って居られぬ。私は、信頼に報いなければならぬ。いまはただその一事だ。走れ！　メロス。
　私は信頼されている。私は信頼されている。先刻の、あの悪魔の囁きは、あれは夢だ。悪い夢だ。忘れてしまえ。五臓が疲れているときは、ふいとあんな悪い夢を見るものだ。メロス、おまえの恥ではない。やはり、おまえは真の勇者だ。再び立って走れるようになったではないか。ありがたい！　私は、正義の士として死ぬ事が出来るぞ。ああ、陽が沈む。ずんずん沈む。待ってくれ、ゼウスよ。私は生れた時から正直な男であった。正直な男のままにして死なせて下さい。
　路行く人を押しのけ、跳ねとばし、メロスは黒い風のように走った。野原で酒宴の、その宴席のまっただ中を駈け抜け、酒宴の人たちを仰天させ、犬を蹴とばし、小川を飛び越え、少しずつ沈んでゆく太陽の、十倍も早く走った。一団の旅人と颯っとすれちがった瞬間、不吉な会話を小耳にはさんだ。「いまごろは、あの男も、磔にかかっているよ。」ああ、その男、その男のために私は、いまこんなに走っているのだ。その男を死なせてはならない。急げ、メロス。おくれてはならぬ。愛と誠の力を、いまこそ知らせてやるがよい。風態なんかは、どうでもいい。メロスは、いまは、ほとんど全裸体であった。呼吸も出来ず、二度、三度、口から血が噴き出た。見える。はるか向うに小さく、シラクスの市の塔楼が見える。塔楼は、夕陽を受けてきらきら光っている。
「ああ、メロス様。」うめくような声が、風と共に聞えた。
「誰だ。」メロスは走りながら尋ねた。
「フィロストラトスでございます。貴方のお友達セリヌンティウス様の弟子でございます。」その若い石工も、メロスの後について走りながら叫んだ。「もう、駄目でございます。むだでございます。走るのは、やめて下さい。もう、あの方をお助けになることは出来ません。」
「いや、まだ陽は沈まぬ。」
「ちょうど今、あの方が死刑になるところです。ああ、あなたは遅かった。おうらみ申します。ほんの少し、もうちょっとでも、早かったなら！」
「いや、まだ陽は沈まぬ。」メロスは胸の張り裂ける思いで、赤く大きい夕陽ばかりを見つめていた。走るより他は無い。
「やめて下さい。走るのは、やめて下さい。いまはご自分のお命が大事です。あの方は、あなたを信じて居りました。刑場に引き出されても、平気でいました。王様が、さんざんあの方をからかっても、メロスは来ます、とだけ答え、強い信念を持ちつづけている様子でございました。」
「それだから、走るのだ。信じられているから走るのだ。間に合う、間に合わぬは問題でないのだ。人の命も問題でないのだ。私は、なんだか、もっと恐ろしく大きいものの為に走っているのだ。ついて来い！　フィロストラトス。」
「ああ、あなたは気が狂ったか。それでは、うんと走るがいい。ひょっとしたら、間に合わぬものでもない。走るがいい。」
　言うにや及ぶ。まだ陽は沈まぬ。最後の死力を尽して、メロスは走った。メロスの頭は、からっぽだ。何一つ考えていない。ただ、わけのわからぬ大きな力にひきずられて走った。陽は、ゆらゆら地平線に没し、まさに最後の一片の残光も、消えようとした時、メロスは疾風の如く刑場に突入した。間に合った。
「待て。その人を殺してはならぬ。メロスが帰って来た。約束のとおり、いま、帰って来た。」と大声で刑場の群衆にむかって叫んだつもりであったが、喉がつぶれて嗄れた声が幽かに出たばかり、群衆は、ひとりとして彼の到着に気がつかない。すでに磔の柱が高々と立てられ、縄を打たれたセリヌンティウスは、徐々に釣り上げられてゆく。メロスはそれを目撃して最後の勇、先刻、濁流を泳いだように群衆を掻きわけ、掻きわけ、
「私だ、刑吏！　殺されるのは、私だ。メロスだ。彼を人質にした私は、ここにいる！」と、かすれた声で精一ぱいに叫びながら、ついに磔台に昇り、釣り上げられてゆく友の両足に、齧りついた。群衆は、どよめいた。あっぱれ。ゆるせ、と口々にわめいた。セリヌンティウスの縄は、ほどかれたのである。
「セリヌンティウス。」メロスは眼に涙を浮べて言った。「私を殴れ。ちから一ぱいに頬を殴れ。私は、途中で一度、悪い夢を見た。君が若し私を殴ってくれなかったら、私は君と抱擁する資格さえ無いのだ。殴れ。」
　セリヌンティウスは、すべてを察した様子で首肯き、刑場一ぱいに鳴り響くほど音高くメロスの右頬を殴った。殴ってから優しく微笑み、
「メロス、私を殴れ。同じくらい音高く私の頬を殴れ。私はこの三日の間、たった一度だけ、ちらと君を疑った。生れて、はじめて君を疑った。君が私を殴ってくれなければ、私は君と抱擁できない。」
　メロスは腕に唸りをつけてセリヌンティウスの頬を殴った。
「ありがとう、友よ。」二人同時に言い、ひしと抱き合い、それから嬉し泣きにおいおい声を放って泣いた。
　群衆の中からも、歔欷の声が聞えた。暴君ディオニスは、群衆の背後から二人の様を、まじまじと見つめていたが、やがて静かに二人に近づき、顔をあからめて、こう言った。
「おまえらの望みは叶ったぞ。おまえらは、わしの心に勝ったのだ。信実とは、決して空虚な妄想ではなかった。どうか、わしをも仲間に入れてくれまいか。どうか、わしの願いを聞き入れて、おまえらの仲間の一人にしてほしい。」
　どっと群衆の間に、歓声が起った。
「万歳、王様万歳。」
　ひとりの少女が、緋のマントをメロスに捧げた。メロスは、まごついた。佳き友は、気をきかせて教えてやった。
「メロス、君は、まっぱだかじゃないか。早くそのマントを着るがいい。この可愛い娘さんは、メロスの裸体を、皆に見られるのが、たまらなく口惜しいのだ。」
　勇者は、ひどく赤面した。
（古伝説と、シルレルの詩から。）`;
