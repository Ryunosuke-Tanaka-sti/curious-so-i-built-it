// 同じだけ遅れたら、低い音と高い音、どっちが消える？
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
const TONES = [300, 3000];     // 低い音と高い音（ヘルツ＝1秒に揺れる回数）
const FIRST = 50;              // 最初の遅れ（マイクロ秒。50 は 0.00005秒）
const MOST = 100;              // 遅れの上限（マイクロ秒）
const VOLUME = [0.06, 0.03];   // 鳴らす音の大きさ。大きくしすぎない
const WAIT = 1.3;              // 逆の波を足すまでの秒数（演出の値）
const PLAY = 9;                // 音が自動で止まるまでの秒数
// ------------------------------------------

const PAPER = "#fcfbf6", INK = "#26345c", NIGHT = "#0b1430", LIGHT = "#eaf2ff";
const BLUE = "#7db7ff", GOLD = "#ffd65c", RED = "#ff6f5e";
const SPAN = 0.0036;           // 絵の横幅いっぱいで、何秒ぶんの波か
const DRIFT = 34;              // 波が流れる速さ（1秒に何ピクセルか。演出の値）

let tone = 0, late = FIRST, clock = 0, joined = 0, calm = false;
let toneButtons, playButton, sound = null, playing = false;

// 主役はここ：元の波と、遅れてきた逆の波を足す
function original(t) { return Math.sin(TWO_PI * TONES[tone] * t); }
function opposite(t) { return -original(t - late / 1e6); }
// 足したあとに残る大きさ（元の音を1とする）
function remains() { return 2 * Math.abs(Math.sin(Math.PI * TONES[tone] * late / 1e6)); }

function setup() {
  const canvas = makeStage("同じだけ遅れたら、|どっちが消える？",
    "遅れは同じ。波1回の長さがちがう。",
    `低い音は${TONES[0]}ヘルツ、高い音は${TONES[1]}ヘルツ。大きさのそろった、1つの高さの音だけの計算です。` +
    "音は、機械の中で足してから鳴らしています。空気の中で消しているわけではありません。" +
    "高い音は大きく聞こえるので、小さめに鳴らします。波の流れは、とてもゆっくりにしています。" +
    "鳴らないときは、スマホの消音モードを見てください。",
    322);
  canvas.elt.setAttribute("aria-label", "元の音の波、遅れてきた逆の波、2つを足した波を、上から順に並べた絵");
  textFont("sans-serif");
  stageSlider("逆の波の遅れ", 0, MOST, FIRST, 10, (v) => (v / 1e6).toFixed(5) + "秒", (v) => { late = v; tune(); });
  toneButtons = ["低い音", "高い音"].map((name, i) => stageButton(name, () => choose(i)));
  playButton = stageButton("♪ 鳴らす", () => (playing ? hush() : play()));
  const style = document.createElement("style");
  style.textContent = ".stage .push button{padding:0;white-space:nowrap;font-size:.9375em}.tall .slide output{width:5.6em}.tall .lead{margin-top:4px}";
  document.head.append(style);
  document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); });
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  choose(0);
  if (calm) joined = 1;
  windowResized();
}

function choose(i) {
  tone = i;
  toneButtons.forEach((b, n) => b.setAttribute("aria-pressed", n === i));
  clock = 0;
  if (playing) play();         // 元の音から聞き直す
}

// ---- 音。元の音を先に鳴らし、少しあとに、遅れた逆の波を足す ----
function play() {
  if (!sound) {
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    sound = { audio, all: audio.createGain(), turn: audio.createGain(), delay: audio.createDelay(0.01), source: audio.createOscillator() };
    sound.all.gain.value = 0;
    sound.turn.gain.value = 0;
    sound.source.connect(sound.all);
    sound.source.connect(sound.delay).connect(sound.turn).connect(sound.all).connect(audio.destination);
    sound.source.start();
  }
  sound.audio.resume();
  playing = true;
  clock = 0;
  playButton.textContent = "♪ 止める";
  const now = sound.audio.currentTime, all = sound.all.gain, turn = sound.turn.gain;
  for (const g of [all, turn]) { g.cancelScheduledValues(now); g.setTargetAtTime(0, now, 0.012); }
  sound.source.frequency.setValueAtTime(TONES[tone], now + 0.07);
  sound.delay.delayTime.setValueAtTime(late / 1e6, now + 0.07);
  all.setTargetAtTime(VOLUME[tone], now + 0.1, 0.02);
  turn.setTargetAtTime(-1, now + WAIT, 0.08);
}
function hush() {
  if (!playing) return;
  playing = false;
  playButton.textContent = "♪ 鳴らす";
  const now = sound.audio.currentTime;
  sound.all.gain.cancelScheduledValues(now);
  sound.all.gain.setTargetAtTime(0, now, 0.03);
}
function tune() { if (playing) sound.delay.delayTime.setTargetAtTime(late / 1e6, sound.audio.currentTime, 0.02); }

function draw() {
  clock += Math.min(deltaTime / 1000, 0.05);
  if (playing && clock > PLAY) hush();
  joined = calm ? 1 : constrain((clock - WAIT) / 0.5, 0, 1);
  clear();
  scale(stage.k);
  const w = stage.frame, h = stage.view, lane = h / 3, a = lane * 0.21;
  const pen = drawingContext;
  noStroke();
  fill(NIGHT);
  rect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, w, h);
  pen.clip();
  stroke(255, 26);
  strokeWeight(1);
  for (let x = w / 12; x < w; x += w / 12) line(x, 0, x, h);
  const mid = [lane * 0.55, lane * 1.55, lane * 2.6];
  const flow = calm ? 0 : clock * DRIFT / w * SPAN;
  const at = (x) => flow - x / w * SPAN;          // 右へ流れる
  wave(mid[0], BLUE, 3, a, (x) => original(at(x)));
  pen.globalAlpha = joined;
  pen.setLineDash([3, 5]);
  wave(mid[1], "#8a97bd", 1.5, a, (x) => -original(at(x)));   // 遅れなかったときの逆の波
  pen.setLineDash([]);
  wave(mid[1], GOLD, 3, a, (x) => opposite(at(x)));
  pen.globalAlpha = 1;
  const left = remains();
  stroke(RED);
  pen.shadowColor = RED;
  pen.shadowBlur = 12;
  wave(mid[2], RED, 3.5, a * 0.86, (x) => original(at(x)) + joined * opposite(at(x)));
  pen.shadowBlur = 0;
  for (const y of [lane, lane * 2]) { stroke(255, 60); strokeWeight(1); line(0, y, w, y); }
  word("外の音", 12, 22, BLUE);
  word("遅れてきた、逆の波", 12, lane + 22, GOLD);
  word("足すと", 12, lane * 2 + 22, RED);
  if (joined === 1) {
    textAlign(RIGHT);
    word(`残り ${Math.round(left * 100)}%`, w - 12, lane * 2 + 25, LIGHT, 21);
    textAlign(LEFT);
  }
  measure(w, lane);
  pen.restore();
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, w - 4, h - 4);
  const share = TONES[tone] * late / 1e4, part = share < 10 && share % 1 ? share.toFixed(1) : Math.round(share);
  if (joined < 1) stageSay("まず、元の音だけ", "このあと、逆の波を足します。");
  else stageSay(late === 0 ? "ぴったり消えた" : left < 0.25 ? "ほとんど消えた" : left < 0.75 ? "消え残った" : left <= 1 ? "ほとんど消えない" : "逆に、大きくなった",
    late === 0 ? "遅れが0なら、どの高さの音でも消える。" : `この遅れは、${tone ? "高い" : "低い"}音の波1回の、${part}%にあたる。`);
}

function wave(y, color, thick, a, f) {
  noFill();
  stroke(color);
  strokeWeight(thick);
  beginShape();
  for (let x = -2; x <= stage.frame + 2; x += 2) vertex(x, y - a * f(x));
  endShape();
}
// 波1回の長さと、遅れの長さを、同じ物差しで並べる
function measure(w, lane) {
  const one = w / SPAN / TONES[tone], gap = w / SPAN * late / 1e6, y = lane - 9;
  const right = w - 12;
  stroke(BLUE);
  strokeWeight(2);
  line(right - one, y, right, y);
  line(right - one, y - 5, right - one, y + 5);
  line(right, y - 5, right, y + 5);
  textAlign(RIGHT);
  word("波1回の長さ", tone ? right - one - 8 : right, tone ? y + 4 : 22, BLUE, 13);
  noStroke();
  fill(GOLD);
  const Y = lane * 2 - 14;
  if (late) rect(right - gap, Y, gap, 9);
  word("遅れの長さ", right - gap - 8, Y + 9, GOLD, 13);
  textAlign(LEFT);
}
function word(s, x, y, color, size = 15) {
  noStroke();
  fill(color);
  textSize(size);
  textStyle(BOLD);
  text(s, x, y);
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
