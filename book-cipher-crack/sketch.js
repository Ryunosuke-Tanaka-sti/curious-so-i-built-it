// ---- 共通の形：総当たりで破る画面（cipher/hack.js） ----
// 使う側で用意するもの：WAYS, ROWS, COLS, PER_SECOND, TITLE, FOOT, NOTE, right, rowName(n), tryWay(n), answer(), newSecret(), drawTop(), words(state)
const PAPER = "#fcfbf6";
const INK = "#26345c";
const NIGHT = "#071018";
const GREEN = "#46ff8c";
const DIM = "#2fae66";
const GOLD = "#ffe27a";
const LIGHT = "#eaf2ff";
const PHONE_VIEW = 334;
const TOP = 62;               // 上の、大きい字の高さ
const RAIN = [..."あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"];
// back：選んだ行、shown：何通り目まで出したか、step：「次を試す」で出したばかりの行、found：当たりが出たか
const hack = { back: 0, step: 0, shown: 0, found: false, running: false, wonAt: -1e9, calm: false, born: [] };

function setup() {
  const canvas = makeStage(TITLE, FOOT, NOTE, PHONE_VIEW);
  canvas.elt.setAttribute("aria-label", `暗号文と、${WAYS}通りに戻した文の一覧`);
  textFont("sans-serif");
  stageButton("次を試す", tryOne);
  stageButton("全部試す", tryAll);
  stage.el.slide.append(stageButton("別の暗号", restart));      // スライダーの場所に、3つ目のボタンを置く
  const style = document.createElement("style");
  style.textContent = `.stage .push button,.stage .slide button{background:${NIGHT};color:${GREEN};border-color:${DIM};font-weight:bold}
.stage .slide button{width:100%;height:40px;background:transparent;color:${INK};border-color:${INK};font-weight:normal}
.stage .push button:active{background:${GREEN};color:${NIGHT}}.tall .slide{margin:8px 0}.tall .detail{min-height:2.8em}.wide .slide button{height:2.75em}`;
  document.head.append(style);
  // 一覧の行をタップしても選べる
  stage.el.box.addEventListener("pointerup", (e) => {
    if (e.target.closest("button, input, label, details, .note")) return;
    const r = canvas.elt.getBoundingClientRect();
    const n = rowAt((e.clientX - r.left) / stage.k, (e.clientY - r.top) / stage.k);
    if (n && n <= hack.shown) choose(n);
  });
  hack.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  restart();
  windowResized();
}
function restart() {
  newSecret();
  hack.found = false;
  hack.shown = 0;
  hack.running = false;
  choose(0);
}
function choose(n) {
  hack.back = n;
  hack.ending = false;
  hack.step = 0;
  hack.wonAt = n === right ? millis() : -1e9;
}
// 押すたびに、次の1通りを出す。最後まで出ていたら、最初から
function tryOne() {
  // 当たりの字が決まるまでと、「解読成功」が出た直後は、連打しても通りすぎない
  if ((hack.step === right && !hack.found) || millis() - hack.wonAt < 700) return;
  const n = hack.shown >= WAYS ? 1 : Math.floor(hack.shown) + 1;
  choose(0);
  if (n === 1) [hack.born, hack.found] = [[], false];
  hack.running = false;
  hack.shown = hack.step = n;
  hack.born[n] = millis();
}
// 上に大きく出す行
function looking() { return hack.running ? Math.floor(hack.shown) : hack.back || hack.step; }
// 出たばかりの行は、左から順に字が決まっていく。決まった字の数を返す
function settled(n) {
  if (hack.calm || n === hack.back) return 1e9;
  return (millis() - (hack.born[n] ?? -1e9)) / 1000 * (n === hack.step ? 2.4 : PER_SECOND / 1.6) * tryWay(n).length;
}
function tryAll() {
  choose(0);
  if (hack.shown >= WAYS) [hack.shown, hack.born, hack.found] = [0, [], false];   // 途中からなら、続きを試す
  hack.running = true;
  if (hack.calm) hack.shown = WAYS;
}

function rowPlace(n) {
  const h = (stage.view - TOP - 12) / ROWS, col = Math.floor((n - 1) / ROWS), wide = (stage.frame - 12) / COLS;
  return { x: 6 + col * wide, y: TOP + 6 + ((n - 1) % ROWS) * h, w: wide, h };
}
function rowAt(x, y) {
  for (let n = 1; n <= WAYS; n++) {
    const p = rowPlace(n);
    if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return n;
  }
  return 0;
}
function spread(string, x, y, step) {      // 1文字ずつ、同じ間隔で置く
  [...string].forEach((c, i) => text(c, x + i * step, y));
}

function draw() {
  const wasRunning = hack.running;
  if (hack.running) {
    hack.shown = Math.min(WAYS, hack.shown + Math.min(deltaTime / 1000, 0.05) * PER_SECOND);
    for (let n = 1; n <= hack.shown; n++) hack.born[n] ??= millis();
    if (hack.shown >= WAYS) hack.running = false;
  }
  // 当たりの字が決まったら光らせる。「次を試す」ならすぐ、「全部試す」なら最後まで出してから、知らせる
  if (!hack.found && hack.shown >= right && settled(right) >= tryWay(right).length) {
    hack.found = true;
    if (hack.step === right) choose(right);
  }
  if (wasRunning && !hack.running) hack.ending = true;
  if (hack.ending && hack.found) {
    hack.ending = false;
    choose(right);
  }
  clear();
  scale(stage.k);
  noStroke();
  fill(NIGHT);
  rect(0, 0, stage.frame, stage.view);
  if (!hack.shown && !hack.back) drawRain();
  drawTop();
  stroke(DIM);
  strokeWeight(1);
  line(8, TOP, stage.frame - 8, TOP);
  noStroke();
  if (hack.shown) {                         // どこまで試したか
    fill(GREEN);
    rect(8, TOP - 1, (stage.frame - 16) * hack.shown / WAYS, 3);
  }
  drawRows();
  drawWon();
  noFill();
  stroke(INK);
  strokeWeight(4);
  rect(2, 2, stage.frame - 4, stage.view - 4);
  const state = hack.running ? "running" : hack.back === right ? "won" : hack.shown >= WAYS && !hack.back ? "all" : hack.back ? "miss" : hack.step ? "step" : "start";
  stageSay(...words(state));
}

// 始める前の画面。字が上から降ってくる
function drawRain() {
  const size = 16, cols = Math.floor((stage.frame - 12) / size), rows = Math.ceil((stage.view - TOP) / size);
  const t = hack.calm ? 3 : millis() / 1000;
  textAlign(CENTER, CENTER);
  textSize(13);
  for (let c = 0; c < cols; c++) {
    const speed = 5 + (c * 7) % 6, head = (t * speed + (c * 13) % 29) % (rows + 14);
    for (let r = 0; r < rows; r++) {
      const behind = head - r;
      if (behind < 0 || behind > 12) continue;
      const a = 1 - behind / 12;
      fill(70, 255, 140, behind < 1 ? 210 : 120 * a);
      text(RAIN[(c * 17 + r * 5 + Math.floor(t * 2 + c) * 3) % RAIN.length], 6 + (c + 0.5) * size, TOP + 10 + r * size);
    }
  }
}

// 読める行を選んだとき
function drawWon() {
  const t = (millis() - hack.wonAt) / 1000;
  if (t > 2.8) return;
  if (!hack.calm && t < 0.4) {
    fill(255, 226, 122, 90 * (1 - t / 0.4));
    rect(0, 0, stage.frame, stage.view);
  }
  const wide = stage.frame - 36, tall = 104, x = 18, p = rowPlace(right);
  const y = p.y + p.h / 2 > TOP + (stage.view - TOP) / 2 ? TOP + 14 : stage.view - tall - 14;   // 見つけた行は隠さない
  fill(NIGHT);
  stroke(GOLD);
  strokeWeight(2);
  rect(x, y, wide, tall);
  noStroke();
  fill(GOLD);
  textAlign(CENTER, CENTER);
  textSize(32);
  text("解読成功", stage.frame / 2, y + 36);
  const found = answer(), size = Math.min(19, (wide - 20) / found.length);
  textSize(size);
  fill(LIGHT);
  textAlign(LEFT, CENTER);
  const typed = hack.calm ? found.length : Math.floor(t * 22);
  text([...found].slice(0, typed).join(""), stage.frame / 2 - textWidth(found) / 2, y + 76);
}

// 数字の暗号を、本を当てて破る
// p5.js 1.11.3

// ---- ここをいじると、自分版になります ----
// [数字の暗号（何文目-何文字目）, 読めたときに出す文, 何冊目が当たりか]
const MESSAGES = [
  ["8-5 2-19 5-2 8-10 6-21 5-13 7-19 7-1 8-4", "花を持って駅に", 7],
  ["5-9 3-1 4-6 6-10 2-2 4-2 3-8 2-3 8-7", "箱の中は空だ", 5],
  ["1-21 2-7 3-5 6-13 6-1 5-10 2-21 3-11 8-11", "お宝はもうない", 8]
];
// 候補の本：それぞれの最初の8文（青空文庫）
const BOOKS = [
  ["吾輩は猫である", ["吾輩は猫である。",
    "名前はまだ無い。",
    "どこで生れたかとんと見当がつかぬ。",
    "何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。",
    "吾輩はここで始めて人間というものを見た。",
    "しかもあとで聞くとそれは書生という人間中で一番獰悪な種族であったそうだ。",
    "この書生というのは時々我々を捕えて煮て食うという話である。",
    "しかしその当時は何という考もなかったから別段恐しいとも思わなかった。"]],
  ["坊っちゃん", ["親譲りの無鉄砲で小供の時から損ばかりしている。",
    "小学校に居る時分学校の二階から飛び降りて一週間ほど腰を抜かした事がある。",
    "なぜそんな無闇をしたと聞く人があるかも知れぬ。",
    "別段深い理由でもない。",
    "新築の二階から首を出していたら、同級生の一人が冗談に、いくら威張っても、そこから飛び降りる事は出来まい。",
    "弱虫やーい。",
    "と囃したからである。",
    "小使に負ぶさって帰って来た時、おやじが大きな眼をして二階ぐらいから飛び降りて腰を抜かす奴があるかと云ったから、この次は抜かさずに飛んで見せますと答えた。"]],
  ["羅生門", ["ある日の暮方の事である。",
    "一人の下人が、羅生門の下で雨やみを待っていた。",
    "広い門の下には、この男のほかに誰もいない。",
    "ただ、所々丹塗の剥げた、大きな円柱に、蟋蟀が一匹とまっている。",
    "羅生門が、朱雀大路にある以上は、この男のほかにも、雨やみをする市女笠や揉烏帽子が、もう二三人はありそうなものである。",
    "それが、この男のほかには誰もいない。",
    "何故かと云うと、この二三年、京都には、地震とか辻風とか火事とか饑饉とか云う災がつづいて起った。",
    "そこで洛中のさびれ方は一通りではない。"]],
  ["銀河鉄道の夜", ["「ではみなさんは、そういうふうに川だと言われたり、乳の流れたあとだと言われたりしていた、このぼんやりと白いものがほんとうは何かご承知ですか」先生は、黒板につるした大きな黒い星座の図の、上から下へ白くけぶった銀河帯のようなところを指しながら、みんなに問いをかけました。",
    "カムパネルラが手をあげました。",
    "それから四、五人手をあげました。",
    "ジョバンニも手をあげようとして、急いでそのままやめました。",
    "たしかにあれがみんな星だと、いつか雑誌で読んだのでしたが、このごろはジョバンニはまるで毎日教室でもねむく、本を読むひまも読む本もないので、なんだかどんなこともよくわからないという気持ちがするのでした。",
    "ところが先生は早くもそれを見つけたのでした。",
    "「ジョバンニさん。",
    "あなたはわかっているのでしょう」ジョバンニは勢いよく立ちあがりましたが、立ってみるともうはっきりとそれを答えることができないのでした。"]],
  ["こころ", ["私はその人を常に先生と呼んでいた。",
    "だからここでもただ先生と書くだけで本名は打ち明けない。",
    "これは世間を憚かる遠慮というよりも、その方が私にとって自然だからである。",
    "私はその人の記憶を呼び起すごとに、すぐ「先生」といいたくなる。",
    "筆を執っても心持は同じ事である。",
    "よそよそしい頭文字などはとても使う気にならない。",
    "私が先生と知り合いになったのは鎌倉である。",
    "その時私はまだ若々しい書生であった。"]],
  ["蜘蛛の糸", ["ある日の事でございます。",
    "御釈迦様は極楽の蓮池のふちを、独りでぶらぶら御歩きになっていらっしゃいました。",
    "池の中に咲いている蓮の花は、みんな玉のようにまっ白で、そのまん中にある金色の蕊からは、何とも云えない好い匂が、絶間なくあたりへ溢れて居ります。",
    "極楽は丁度朝なのでございましょう。",
    "やがて御釈迦様はその池のふちに御佇みになって、水の面を蔽っている蓮の葉の間から、ふと下の容子を御覧になりました。",
    "この極楽の蓮池の下は、丁度地獄の底に当って居りますから、水晶のような水を透き徹して、三途の河や針の山の景色が、丁度覗き眼鏡を見るように、はっきりと見えるのでございます。",
    "するとその地獄の底に、犍陀多と云う男が一人、ほかの罪人と一しょに蠢いている姿が、御眼に止まりました。",
    "この犍陀多と云う男は、人を殺したり家に火をつけたり、いろいろ悪事を働いた大泥坊でございますが、それでもたった一つ、善い事を致した覚えがございます。"]],
  ["走れメロス", ["メロスは激怒した。",
    "必ず、かの邪智暴虐の王を除かなければならぬと決意した。",
    "メロスには政治がわからぬ。",
    "メロスは、村の牧人である。",
    "笛を吹き、羊と遊んで暮して来た。",
    "けれども邪悪に対しては、人一倍に敏感であった。",
    "きょう未明メロスは村を出発し、野を越え山越え、十里はなれた此のシラクスの市にやって来た。",
    "メロスには父も、母も無い。"]],
  ["ごん狐", ["これは、私が小さいときに、村の茂平というおじいさんからきいたお話です。",
    "むかしは、私たちの村のちかくの、中山というところに小さなお城があって、中山さまというおとのさまが、おられたそうです。",
    "その中山から、少しはなれた山の中に、「ごん狐」という狐がいました。",
    "ごんは、一人ぼっちの小狐で、しだの一ぱいしげった森の中に穴をほって住んでいました。",
    "そして、夜でも昼でも、あたりの村へ出てきて、いたずらばかりしました。",
    "はたけへ入って芋をほりちらしたり、菜種がらの、ほしてあるのへ火をつけたり、百姓家の裏手につるしてあるとんがらしをむしりとって、いったり、いろんなことをしました。",
    "或秋のことでした。",
    "二、三日雨がふりつづいたその間、ごんは、外へも出られなくて穴の中にしゃがんでいました。"]]
];
const PER_SECOND = 1.6;     // 「全部試す」で、1秒に何冊試すか（演出の値）
// ------------------------------------------

const WAYS = BOOKS.length, ROWS = WAYS, COLS = 1;
const TITLE = "数字の暗号を、|本を当てて破る";
const FOOT = "どの本か当たれば、あとは数えるだけ。";
const NOTE = "候補は、青空文庫の8冊の、最初の8文だけにしぼっています。数字は「何文目-何文字目」で、「。」も1文字に数えます。「・」は、その文にそこまで文字がない所です。" +
  "当たりを光らせているのは、デモが正解を知っているからです。本物の解読では、文として読めるかどうかで見分けます。「全部試す」の速さは演出です。";

let turn = -1, right = 0, secret = [];
// 主役はここ：n 冊目の本を開いて、数字の場所の字を拾う
const tryWay = (n) => secret.map(([s, c]) => BOOKS[n - 1][1][s - 1]?.[c - 1] ?? "・").join("");
const rowName = (n) => n;
const answer = () => MESSAGES[turn][1];
const title = (n) => `『${BOOKS[n - 1][0]}』`;

function newSecret() {
  turn = (turn + 1) % MESSAGES.length;
  secret = MESSAGES[turn][0].split(" ").map((p) => p.split("-").map(Number));
  right = MESSAGES[turn][2];
}

function drawTop() {
  const n = looking(), step = (stage.frame - 20) / secret.length;
  textAlign(LEFT, CENTER);
  textSize(12);
  fill(LIGHT);
  text(n ? `${title(n)}で読むと` : "拾った数字", 14, 15);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(Math.min(17, step * 0.4));
  fill(hack.back === right ? GOLD : GREEN);
  secret.forEach((p, i) => text(p.join("-"), 10 + (i + 0.5) * step, 42));
  textStyle(NORMAL);
}

// 1冊を2段で出す。上に本の名前、下に拾った字
function drawRows() {
  const last = Math.floor(hack.shown);
  if (!last && !hack.back) return;
  for (let n = 1; n <= WAYS; n++) {
    const p = rowPlace(n), string = [...tryWay(n)], chosen = n === hack.back, gold = n === right && (chosen || hack.found);
    const mid = p.y + p.h / 2, from = p.x + 122, step = (p.w - 134) / string.length;
    if (chosen || gold) {
      fill(gold ? GOLD : "#1d5c3a");
      rect(p.x, p.y + 1, p.w - 4, p.h - 2);
    }
    textAlign(LEFT, CENTER);
    textSize(13);
    fill(gold ? NIGHT : n > last ? "#1f6b45" : DIM);
    text(BOOKS[n - 1][0], p.x + 8, mid);
    if (n > last && !chosen) continue;
    const fixed = settled(n);
    textAlign(CENTER, CENTER);
    textSize(Math.min(20, step * 0.88));
    string.forEach((c, i) => {
      const loose = i > fixed;
      fill(gold ? NIGHT : loose ? LIGHT : GREEN);
      text(loose ? random(RAIN) : c, from + (i + 0.5) * step, mid);
    });
  }
}

function words(state) {
  return {
    running: [hack.found ? "当たりが出た！" : `${title(Math.max(1, Math.floor(hack.shown)))}なら……`, "本を1冊ずつ開いて、同じ場所の字を拾っている"],
    won: [`鍵は${title(right)}だった`, `「${answer()}」`],
    all: [`${WAYS}冊、全部試した`, ""],
    miss: [`${title(hack.back || 1)}では、読めない`, hack.found ? "当たりは、金色の行" : "続きを試す"],
    step: [`${hack.step}冊目：${title(hack.step || 1)}`, hack.found ? "当たりは、金色の行" : hack.step === right ? "" : "読めない。次の本へ"],
    start: ["拾ったのは、数字だけ", "どの本を開けばいいのかは、わからない"],
  }[state];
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
