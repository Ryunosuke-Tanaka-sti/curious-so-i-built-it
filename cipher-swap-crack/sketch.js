// 文字を入れかえた暗号を、数えて破る
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
// [暗号にする文（ローマ字）, 読めたときに出す文, 入れかえの始め方の番号]
// 文を変えると、最後まで解けないことがあります。長い文ほど解けやすく、番号を変えると結果も変わります
const MESSAGES = [
  ["hannin wa kono naka ni iru kagi wa akai hako no naka da kagi ga hoshii nara yoru no tokeidai ni hitori de koi omae no koto wa mou wakatteiru yakusoku wa mamore",
    "犯人はこの中にいる。鍵は赤い箱の中だ。鍵が欲しいなら、夜の時計台に一人で来い。お前のことは、もうわかっている。約束は守れ", 1500],
  ["ashita no yoru minna de umi e ikou yoru no umi wa kurai kara akari wo motte kite hoshii hoshi ga kirei ni mieru basho ga aru okashi to nomimono wa watashi ga motte iku kara shinpai shinaide yo",
    "明日の夜、みんなで海へ行こう。夜の海は暗いから、明かりを持ってきてほしい。星がきれいに見える場所がある。お菓子と飲み物は、私が持っていくから、心配しないでよ", 582],
  ["takara no chizu wa furui yashiki no yuka no shita ni kakushita mazu kita no mori wo nukete kawa wo watare ookina kuri no ki ga mietara migi ni magare",
    "宝の地図は、古い屋敷の床の下に隠した。まず、北の森を抜けて、川を渡れ。大きな栗の木が見えたら、右に曲がれ", 1640],
];
const BLOCK = 200;       // 「次を試す」1回で、何回入れかえを試すか
const TRIES = 2000;      // 全部で何回まで試すか
const PACE = 0.75;       // 「最後まで試す」で、次へ進む秒数（演出の値）
// ------------------------------------------

const PAPER = "#fcfbf6";
const INK = "#26345c";
const NIGHT = "#071018";
const GREEN = "#46ff8c";
const DIM = "#2fae66";
const GOLD = "#ffe27a";
const LIGHT = "#eaf2ff";
const PHONE_VIEW = 334;
const ABC = "abcdefghijklmnopqrstuvwxyz";
const OFTEN = "aoinutkeshrmwdgybjczfplqvx";      // ローマ字の日本語で、よく出てくる順
// ある字の次に、どの字が来やすいか。行が前の字、列が次の字（最後は語の切れ目）で、0〜z の62段階。
// 青空文庫の『羅生門』『走れメロス』『銀河鉄道の夜』『こころ』『吾輩は猫である』などをローマ字にして、約112万字を数えた
const PAIRS = [
  "STSYZAbTjRi0cjTG0ljjO0V0RWs",
  "r111l111l11111n11111p111c11",
  "2222222y2222222222222222222",
  "s006t000000000o000000000000",
  "cYJYT0TOlMg0clPD0ghk80K0SRs",
  "AAAAAAAAAAAAAAAAAAAAyAAAAAA",
  "v000l000h00000m00000g000a00",
  "m000a000w00000l00000f000T00",
  "RXZZVHZRaUh0giQP0hbnZ0S0WUt",
  "k2222222v22222n22222k222222",
  "r000i000n0Z000o00000p000b00",
  "eeeeeeeeeeeeeeeeeeeeeeeeeee",
  "s000k000m00000s00000h000S00",
  "pSMcd4Z0oVY0PaqS0SaWV0F0PRn",
  "DWUbS5UKbRi0diVD0hcgm0O0OOt",
  "qBBBiBBBiBBBBBorBBBBiBBBWBB",
  "eeeeeeeeeeeeeeeeeeeeeeeeeee",
  "q000n000n00000l00000r000a00",
  "l000k00t000000l000Y0q000000",
  "r0Q0p000000000q000km0000000",
  "MYYZVNcScbi0dgHF0jgge0R0VWu",
  "eeeeeeeeeeeeeeeeeeeeeeeeeee",
  "v0000000000000s000000000000",
  "eeeeeeeeeeeeeeeeeeeeeeeeeee",
  "q0000000000000v00000m000000",
  "o444q444444444m44444t444444",
  "cXWhXUfeeZl0iocH0VljX0l0dS0",
].map((row) => [...row].map((c) => "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz".indexOf(c)));

let turn = -1, secret = "", counts = [], order = [], stages = [], goal = 0;
let step = 0;            // 0：拾っただけ、1：数えた、2：多い順に当てはめた、3〜：入れかえを試した
let since = 0, running = false, wonAt = -1e9, calm = false;

// 同じ始め方の番号なら、いつも同じ順に試す
function dice(s) {
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// 主役はここ：暗号だけを見て解く。もとの文も、入れかえ方も使わない
// 2文字を入れかえてみて、日本語らしくなったら残す。最初のうちは、少し悪くなっても残して、行き止まりを避ける
function solve(cipher, seed) {
  const END = 26, chars = [...` ${cipher} `], number = Object.fromEntries([...order].map((c, i) => [c, i]));
  number[" "] = END;
  const near = Array.from({ length: 27 }, () => new Array(27).fill(0));      // 暗号の中で、隣りあった回数
  chars.forEach((c, i) => { if (i) near[number[chars[i - 1]]][number[c]]++; });
  const guess = [...OFTEN].map((c) => ABC.indexOf(c)).concat(END);           // 多い字から順に、当てはめる
  const around = (p, q) => {               // p と q が関わる所の、日本語らしさ
    let v = 0;
    for (let b = 0; b < 27; b++) {
      v += near[p][b] * PAIRS[guess[p]][guess[b]] + near[q][b] * PAIRS[guess[q]][guess[b]];
      if (b !== p && b !== q) v += near[b][p] * PAIRS[guess[b]][guess[p]] + near[b][q] * PAIRS[guess[b]][guess[q]];
    }
    return v;
  };
  const used = [...order].filter((c) => counts[c]).length, roll = dice(seed);
  let score = 0;
  for (let a = 0; a < 27; a++) for (let b = 0; b < 27; b++) score += near[a][b] * PAIRS[guess[a]][guess[b]];
  let best = score, keep = [...guess];
  const read = () => Object.fromEntries([...order].map((c, i) => [c, ABC[keep[i]]])), list = [{ map: read(), score: best, tries: 0 }];
  for (let i = 0; i < TRIES; i++) {
    const heat = 8 * Math.pow(0.03, i / TRIES), p = Math.floor(roll() * used);
    let q = Math.floor(roll() * 25);
    if (q >= p) q++;
    const old = around(p, q);
    [guess[p], guess[q]] = [guess[q], guess[p]];
    const gain = around(p, q) - old;
    if (gain >= 0 || roll() < Math.exp(gain / heat)) {
      score += gain;
      if (score > best) [best, keep] = [score, [...guess]];
    } else [guess[p], guess[q]] = [guess[q], guess[p]];
    if ((i + 1) % BLOCK === 0) list.push({ map: read(), score: best, tries: i + 1 });
  }
  return list;
}

function setup() {
  const canvas = makeStage("入れかえた暗号を、|数えて破る",
    "全部試さなくても、言葉のくせで、しぼりこめる。",
    "解くプログラムは、もとの文を知りません。青空文庫の作品で数えた「どの字の次に、どの字が来やすいか」だけを手がかりにしています。" +
    "いつも解けるわけではなく、入れかえの始め方によっては行き止まりになるので、解けた始め方を選んであります。日本語らしさの棒の端は、この文の答えの点です。単語の切れ目は見えていることにしました。",
    PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", "暗号文と、文字の回数の棒グラフと、解いている途中の文");
  textFont("monospace");
  stageButton("次を試す", () => { running = false; next(); });
  stageButton("最後まで試す", () => { if (step >= goal) begin(); running = true; next(); });
  stage.el.slide.append(stageButton("別の暗号", newSecret));
  const style = document.createElement("style");
  style.textContent = `.stage .push button,.stage .slide button{background:${NIGHT};color:${GREEN};border-color:${DIM};font-weight:bold}
.stage .slide button{width:100%;height:40px;background:transparent;color:${INK};border-color:${INK};font-weight:normal}
.stage .push button:active{background:${GREEN};color:${NIGHT}}.tall .slide{margin:8px 0}.tall .detail{min-height:2.8em}.wide .slide button{height:2.75em}`;
  document.head.append(style);
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  newSecret();
  windowResized();
}

function newSecret() {
  turn = (turn + 1) % MESSAGES.length;
  const mixed = shuffle([...ABC]);                      // でたらめに入れかえる
  secret = [...MESSAGES[turn][0]].map((c) => c === " " ? c : mixed[ABC.indexOf(c)]).join("");
  counts = Object.fromEntries([...ABC].map((c) => [c, secret.split(c).length - 1]));
  const first = (c) => (secret.indexOf(c) + 999) % 999;
  order = [...ABC].sort((a, b) => counts[b] - counts[a] || first(a) - first(b));
  stages = solve(secret, MESSAGES[turn][2]);
  const last = stages[stages.length - 1].score;
  goal = 2 + stages.findIndex((s) => s.score === last);  // これ以上よくならなくなった所で、止める
  begin();
}
function begin() {
  step = 0;
  since = 0;
  running = false;
  wonAt = -1e9;
}
function next() {
  if (millis() - wonAt < 700) return;
  if (step >= goal) { begin(); return; }
  step++;
  since = 0;
}

function draw() {
  const seconds = Math.min(deltaTime / 1000, 0.05);
  since += seconds;
  const slow = step === 1 ? 1.6 : PACE;
  if (running && since > slow && step < goal) next();
  if (step === goal && since > 0.6 && wonAt < 0) { wonAt = millis(); running = false; }
  clear();
  scale(stage.k);
  noStroke();
  fill(NIGHT);
  rect(0, 0, stage.frame, stage.view);
  drawCounts();
  drawText();
  drawWon();
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);
  const now = stages[Math.max(0, step - 2)], top = order[0].toUpperCase();
  if (wonAt > 0) stageSay("解読成功", `入れかえを試したのは、${now.tries.toLocaleString()}回`);
  else if (step === 0) stageSay("何の字が何に変わったかは、わからない", "単語の切れ目だけは、見えている");
  else if (step === 1) stageSay("まず、文字の回数を数える", `いちばん多いのは「${top}」で、${counts[order[0]]}回`);
  else if (step === 2) stageSay("多い順に、当てはめてみる", "日本語のローマ字は、A、O、I の順に多い");
  else stageSay(`入れかえを${now.tries.toLocaleString()}回、試した`, "2文字を入れかえて、日本語らしくなったら残す");
}

// ---- 上：文字の回数の棒。多い順に並べる ----
const BARS = 74;         // 棒の下の端
function drawCounts() {
  const wide = (stage.frame - 24) / 26, most = counts[order[0]], now = step >= 2 ? stages[step - 2].map : null;
  const grow = step === 0 ? 0 : step === 1 && !calm ? Math.min(1, since / 1.3) : 1;
  textAlign(LEFT, CENTER);
  textSize(11);
  fill(LIGHT);
  textFont("sans-serif");
  text(step ? "文字の回数（多い順）" : "拾った暗号", 12, 13);
  if (step >= 2) {                          // 日本語らしさ
    const low = stages[0].score * 0.9, part = (stages[step - 2].score - low) / (stages[stages.length - 1].score - low), x = stage.frame * 0.58, w = stage.frame - 12 - x;
    textAlign(RIGHT, CENTER);
    text("日本語らしさ", x - 6, 13);
    fill("#123524");
    rect(x, 8, w, 10);
    fill(wonAt > 0 ? GOLD : GREEN);
    rect(x, 8, w * part, 10);
  }
  textFont("monospace");
  textAlign(CENTER, CENTER);
  if (!step) return;
  order.forEach((c, i) => {
    const x = 12 + i * wide, high = 46 * counts[c] / most * grow;
    fill(DIM);
    rect(x + 1, BARS - high, wide - 2, high);
    textSize(11);
    fill(counts[c] ? DIM : "#1d5c3a");
    text(c.toUpperCase(), x + wide / 2, BARS + 9);
    if (!now || !counts[c]) return;
    fill(wonAt > 0 ? GOLD : LIGHT);
    text(now[c].toUpperCase(), x + wide / 2, BARS + 23);
  });
}

// ---- 下：上の段が暗号、下の段が、いまの読み ----
function drawText() {
  const size = 13, one = size * 0.602, cols = Math.floor((stage.frame - 24) / one), lines = [[]];
  let used = 0;
  for (const w of secret.split(" ")) {      // 語の途中では、行を変えない
    if (used && used + w.length > cols) { lines.push([]); used = 0; }
    lines[lines.length - 1].push([used, w]);
    used += w.length + 1;
  }
  const top = step ? BARS + 38 : 30, tall = Math.min(38, (stage.view - top - 8) / lines.length);
  const now = step >= 2 ? stages[step - 2].map : null, old = step > 2 ? stages[step - 3].map : {};
  const scan = step === 1 && !calm ? since / 1.3 * secret.length : -1;
  let at = 0;
  textAlign(CENTER, CENTER);
  lines.forEach((words, row) => {
    const y = top + tall * (row + 0.5);
    for (const [from, w] of words) {
      [...w].forEach((c, i) => {
        const x = 12 + (from + i + 0.5) * one, lit = scan >= 0 && at <= scan && at > scan - 8;
        at++;
        textSize(now ? 10 : size);
        fill(now ? DIM : lit ? GOLD : GREEN);
        text(c.toUpperCase(), x, now ? y - tall * 0.24 : y);
        if (!now) return;
        const fresh = now[c] !== old[c], spin = fresh && !calm && since < 0.35;
        textSize(size);
        fill(wonAt > 0 ? GOLD : fresh ? LIGHT : GREEN);
        text((spin ? random([...ABC]) : now[c]).toUpperCase(), x, y + tall * 0.14);
      });
      at++;
    }
  });
}

// 読めたとき
function drawWon() {
  const t = (millis() - wonAt) / 1000;
  if (t > 5.5) return;
  if (!calm && t < 0.4) {
    fill(255, 226, 122, 90 * (1 - t / 0.4));
    rect(0, 0, stage.frame, stage.view);
  }
  const wide = stage.frame - 28, x = 14, size = 14, across = Math.floor((wide - 24) / size), found = [...MESSAGES[turn][1]], lines = [""];
  for (const c of found) {
    if (lines[lines.length - 1].length >= across && !"。、".includes(c)) lines.push("");
    lines[lines.length - 1] += c;
  }
  const tall = 58 + lines.length * 20, y = 6;                     // 上の棒の所に出して、読めた文は隠さない
  fill(NIGHT);
  stroke(GOLD);
  strokeWeight(2);
  rect(x, y, wide, tall);
  noStroke();
  fill(GOLD);
  textFont("sans-serif");
  textAlign(CENTER, CENTER);
  textSize(28);
  text("解読成功", stage.frame / 2, y + 27);
  textAlign(LEFT, CENTER);
  textSize(size);
  fill(LIGHT);
  let typed = calm ? 999 : Math.floor(t * 40);
  lines.forEach((l, i) => {
    text(l.slice(0, Math.max(0, typed)), x + 12, y + 58 + i * 20);
    typed -= l.length;
  });
  textFont("monospace");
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
