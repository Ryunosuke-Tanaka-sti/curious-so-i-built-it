// 同じ数字が、2冊で別の文になる
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
// [数字の暗号（何文目-何文字目）, 新しい版で読んだ文, 昔の版で読んだ文]
const CODES = [
  ["1-6 4-24 12-21 5-3 12-21 15-10 12-11 5-9 2-7 1-7 3-17", "あいつは疲れている", "あたしは調べている"],
  ["8-29 3-6 10-6 3-13 1-6 5-19 8-18 8-2 2-7 5-15 5-16 5-17 4-24 12-11 5-19 5-20", "私が温かいものを入れた", "彼氏が新しいものを食べた"],
  ["4-24 12-21 8-14 1-6 5-19 8-18 8-2 5-13 5-20", "いつも温かい", "確か新しい"]
];
const STEP = 1.1;        // 1文字を拾う秒数（演出の値）
// ------------------------------------------

// どちらも『吾輩は猫である』の1〜12文目と15文目（青空文庫）。13文目と14文目は、使わないので空けてある
const NEW = [
  "吾輩は猫である。",
  "名前はまだ無い。",
  "どこで生れたかとんと見当がつかぬ。",
  "何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。",
  "吾輩はここで始めて人間というものを見た。",
  "しかもあとで聞くとそれは書生という人間中で一番獰悪な種族であったそうだ。",
  "この書生というのは時々我々を捕えて煮て食うという話である。",
  "しかしその当時は何という考もなかったから別段恐しいとも思わなかった。",
  "ただ彼の掌に載せられてスーと持ち上げられた時何だかフワフワした感じがあったばかりである。",
  "掌の上で少し落ちついて書生の顔を見たのがいわゆる人間というものの見始であろう。",
  "この時妙なものだと思った感じが今でも残っている。",
  "第一毛をもって装飾されべきはずの顔がつるつるしてまるで薬缶だ。",
  "",
  "",
  "そうしてその穴の中から時々ぷうぷうと煙を吹く。",
];
const OLD = [
  "吾輩は猫である。",
  "名前はまだ無い。",
  "どこで生まれたか頓と見當がつかぬ。",
  "何ても暗薄いじめじめした所でニャー／＼泣いて居た事丈は記憶して居る。",
  "吾輩はこゝで始めて人間といふものを見た。",
  "然もあとで聞くとそれは書生といふ人間で一番獰惡な種族であつたさうだ。",
  "此書生といふのは時々我々を捕へて煮て食ふといふ話である。",
  "然し其當時は何といふ考もなかつたから別段恐しいとも思はなかつた。",
  "但彼の掌に載せられてスーと持ち上げられた時何だかフハフハした感じが有つた許りである。",
  "掌の上で少し落ち付いて書生の顏を見たが所謂人間といふものゝ見始であらう。",
  "此の時妙なものだと思つた感じが今でも殘つて居る。",
  "第一毛を以て裝飾されべき筈の顏がつる／＼して丸で藥罐だ。",
  "",
  "",
  "そうして其穴の中から時々ぷう／＼と烟を吹く。",
];

const PAPER = "#fcfbf6";
const INK = "#26345c";
const PRINT = "#3f3226";
const GOLD = "#ffcf4d";
const RED = "#ff8a5c";
const LIGHT = "#fff3d6";
const PHONE_VIEW = 340;
const TALL = 11;         // 1行に11文字
const SIDES = [{ name: "新しい版", text: NEW, page: "#fbf6ea", cover: "#2f5f8f" }, { name: "昔の版（1905年）", text: OLD, page: "#e6d3a8", cover: "#7a2e22" }];

let turn = 0, time = 0, calm = false;
const spots = () => CODES[turn][0].split(" ").map((p) => p.split("-").map(Number));
// 主役はここ：同じ数字で、それぞれの版から字を拾う
const pick = (side, [s, c]) => [...SIDES[side].text[s - 1]][c - 1];

function setup() {
  const canvas = makeStage("同じ数字が、|2冊で別の文になる",
    "鍵の本は、版までそろえないといけない。",
    "数字は「何文目-何文字目」です。本文は、青空文庫の『吾輩は猫である』の2つの版です。昔の版は、1905年の本の復刻版がもとです。どちらも文として読める場所を、わざと選んで作った暗号です。くり返しの記号「／＼」は2文字に数えます。光は演出です。",
    PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", "新しい版と昔の版の本を左右に並べ、同じ場所の字を拾っていく");
  textFont("Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif");
  stageButton("もう一度", () => { time = 0; });
  stageButton("次の暗号", () => { turn = (turn + 1) % CODES.length; time = 0; });
  const style = document.createElement("style");
  style.textContent = ".tall .lead{margin-top:10px}";
  document.head.append(style);
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  windowResized();
}

function draw() {
  const code = spots();
  time += Math.min(deltaTime / 1000, 0.05);
  const done = calm ? code.length : Math.min(code.length, time / STEP), now = Math.floor(done), part = done - now;
  clear();
  scale(stage.k);
  noStroke();
  fill("#1b1a2b");
  rect(0, 0, stage.frame, stage.view);
  drawCode(code, now);
  SIDES.forEach((s, i) => drawSide(i, code, now, part));
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);
  if (now < code.length) {
    const [s, c] = code[now], a = pick(0, code[now]), b = pick(1, code[now]);
    stageSay(`${s}文目の、${c}文字目`, part < 0.45 ? "" : a === b ? `どちらも「${a}」` : `新しい版は「${a}」、昔の版は「${b}」`);
  } else stageSay("両方とも、文になった", `新しい版は「${CODES[turn][1]}」、昔の版は「${CODES[turn][2]}」`);
}

function drawCode(code, now) {     // 上の数字。9個からは2段にする
  const rows = code.length > 9 ? 2 : 1, per = Math.ceil(code.length / rows), step = (stage.frame - 20) / per;
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(Math.min(17, step * 0.36));
  code.forEach((p, i) => {
    const x = 10 + (i % per + 0.5) * step, y = rows === 1 ? 27 : 17 + Math.floor(i / per) * 21;
    if (i === now) {
      fill(GOLD);
      rect(x - step * 0.48, y - 10, step * 0.96, 20, 4);
    }
    fill(i === now ? "#1b1a2b" : i < now ? "#a99a78" : LIGHT);
    text(p.join("-"), x, y);
  });
  textStyle(NORMAL);
}

function drawSide(side, code, now, part) {
  const s = SIDES[side], wide = (stage.frame - 30) / 2, x = 10 + side * (wide + 10), top = 53, tall = stage.view * 0.58;
  noStroke();
  fill(s.cover);
  rect(x - 3, top - 3, wide + 6, tall + 6, 4);
  fill(s.page);
  rect(x, top, wide, tall, 2);
  fill(s.cover);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(13);
  const at = code[Math.min(now, code.length - 1)];
  text(s.name, x + wide / 2, top + 13);
  textStyle(NORMAL);

  // いまの文。同じ場所が、2冊で同時に光る
  const line = (tall - 32) / TALL, size = Math.min(line * 0.9, 17), pitch = Math.min(wide / 4.6, 34), chars = [...s.text[at[0] - 1]];
  const rows = Math.ceil(chars.length / TALL), first = x + wide / 2 + (rows - 1) * pitch / 2;
  const run = now >= code.length ? at[1] : Math.min(at[1], Math.floor(constrain(part / 0.45, 0, 1) * at[1]));
  chars.forEach((c, k) => {
    const X = first - Math.floor(k / TALL) * pitch, Y = top + 27 + (k % TALL + 0.5) * line, hit = k + 1 === at[1] && run === at[1];
    noStroke();
    if (k < run) {
      fill(hit ? GOLD : "rgba(255,190,60,.3)");
      rect(X - pitch * 0.38, Y - line / 2, pitch * 0.76, line, 2);
    }
    upright(c, X, Y, size, PRINT);
  });

  // 拾った字。2冊でちがう字は、赤
  const low = top + tall + 8, room = stage.view - low - 8, per = 8, step = Math.min(wide / per, 24), lines = Math.ceil(code.length / per);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  code.forEach((p, i) => {
    if (i > now || (i === now && part < 0.5)) return;
    fill(pick(0, p) === pick(1, p) ? LIGHT : RED);
    const pop = i === now ? 1 + 0.5 * (1 - constrain((part - 0.5) / 0.25, 0, 1)) : 1;
    textSize(step * 0.94 * pop);
    text(pick(side, p), x + (i % per + 0.5) * step, low + room / 2 + (Math.floor(i / per) - (lines - 1) / 2) * 27);
  });
  textStyle(NORMAL);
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
