// 赤羽の道で、酔っ払いは帰りつける？
// 本物の道の上を、道しるべを頼りに、仮想の家まで歩かせる
// p5.js 1.11.3

// ---- ここをいじると、自分版になります。どれも仮の値 ----
const STEP = 0.7;           // 1歩の長さ（m）
const ROAD = 5;             // 道の幅（m）。どの道も同じにした
const NEAR = 3;             // 家まで何m以内に入ったら、着いたことにするか
const PEOPLE = 21;          // 絵で歩く人数
const CROWD = 300;          // 確率を出すために、裏で歩かせる人数
const FIRST = { wobble: 45, sway: 50, every: 30, power: 1200 };   // スライダーの最初の値
// ------------------------------------------

const BLUE = "#4a7bc4", RED = "#d9482b", INK = "#26345c", PAPER = "#fcfbf6";
const ZOOM = 2.8;              // 歩いているあいだ、地図を何倍に拡大するか
const BOTTOM = 34;             // 結果の文字の高さ
let W = 0, PANEL = 0, town = null, trail = null, credit, signButton;
let lines = {}, guide = true;
let people = [], running = false, time = 0, rest = 0;
let crowd;
let stamps = [];              // 帰りつけなかった場所に押すスタンプ
let cam = { x: 0, y: 0, s: 1 };   // 地図のどこを、1mを何pxで見ているか

function setup() {
  buildTown();
  const canvas = makeRows("赤羽の道で、|酔っ払いは帰りつける？",
    `道の形は、OpenStreetMap の本物の赤羽です（2026年12月29日に取り出しました。ライセンスは ODbL）。細い道だけを使い、道の幅はどこも${ROAD}mにしました。家は仮想で、交差点に置いただけです。道しるべの道は、いちばん短い道ではなく、曲がり角が多くなるように選びました。車、信号、坂、ほかの人、建物の中は省きました。` +
    `酔っ払いは、確かめるときに、道しるべのほうへ向き直ります。次の道しるべが見えたら、そっちに乗りかえます。見えなければ、道なりに戻ります。確かめるまでの歩数は毎回ばらばらで、スライダーはその平均です。道の端にぶつかったら、まん中へよろけて、次の1歩で確かめます。ぶつかった1歩も体力に入れます。道しるべなしのときは、家の方角だけを頼りに歩きます。` +
    `1歩は平均${STEP}m。家まで${NEAR}m以内に入ったら、着いたことにしました。確率は、裏で${CROWD}人を歩かせて数えています。スタンプは、近くに重なる分を間引いています。`,
    { least: 250, most: 420, lead: 1, detail: 0 });
  canvas.elt.setAttribute("aria-label", "赤羽駅の近くの道の地図の上を、21人が道しるべを頼りに、仮想の家まで歩いた跡の絵");
  const style = document.createElement("style");
  style.textContent = `.stage .credit{position:absolute;z-index:3;font-size:11px;line-height:1.2;padding:4px 5px;background:rgba(252,251,246,.9);color:${INK}}
.tall[data-rows] .slide{margin-top:-3px}.tall .slide label{width:5.2em;font-size:.9375em}.wide[data-rows] .slide{font-size:.875em}.wide[data-rows] .slide input{height:1.7em}
.tall .slide output{white-space:nowrap}`;
  document.head.append(style);
  credit = Object.assign(document.createElement("a"), { className: "credit", textContent: "© OpenStreetMap contributors", href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noopener" });
  stage.el.view.append(credit);
  textFont("sans-serif");
  stageRow();
  stageButton("歩いて帰る", start).setAttribute("aria-pressed", true);
  signButton = stageButton("道しるべ：あり", () => {
    guide = !guide;
    signButton.textContent = "道しるべ：" + (guide ? "あり" : "なし");
    reset();
  });
  lines.wobble = stageLine("ふらつき", 0, 90, FIRST.wobble, 5, (v) => `左右${v}度`, reset);
  lines.sway = stageLine("一歩のぶれ", 0, 100, FIRST.sway, 10, (v) => `±${v}%`, reset);
  lines.every = stageLine("確かめる", 1, 60, FIRST.every, 1, (v) => `${v}歩ごと`, reset);
  lines.power = stageLine("体力", 300, 3000, FIRST.power, 100, (v) => `${v}m`, reset);
  windowResized();
}

function human() {
  const set = { guide };
  for (const k in lines) set[k] = lines[k].valueAsNumber;
  return set;
}

function fitScene() {
  W = stage.frame;
  PANEL = stage.view - BOTTOM;
  credit.style.fontSize = 11 * stage.k + "px";
  credit.style.left = 2 * stage.k + "px";
  credit.style.top = PANEL * stage.k - credit.offsetHeight - 2 * stage.k + "px";
  if (town) town.remove();
  town = sheet();
  drawTown(town);
  reset();
  Object.assign(cam, view());
}

// 地図ぜんぶを、拡大したときの大きさで持っておく紙。座標は、左上が (WEST, NORTH) の m
function sheet() {
  const g = createGraphics(EAST - WEST, SOUTH - NORTH);
  g.pixelDensity(meter() * ZOOM * stage.k * min(pixelDensity(), 2));
  g.translate(-WEST, -NORTH);
  return g;
}

// 歩いているあいだは、濃い線の人を追いかける。止まっているときは、全体を見せる
function view() {
  const all = meter(), me = people[0];
  if (!running || me.home || me.out) return { x: (WEST + EAST) / 2, y: (NORTH + SOUTH) / 2, s: all };
  const s = all * ZOOM, half = [W / s / 2, PANEL / s / 2];
  return { x: constrain(me.x, WEST + half[0], EAST - half[0]), y: constrain(me.y - 5, NORTH + half[1], SOUTH - half[1]), s };
}

function moveCamera() {
  const to = view(), part = 1 - Math.exp(-min(deltaTime / 1000, 0.1) * 4);
  for (const k in cam) cam[k] += (to[k] - cam[k]) * part;
}

function reset() {
  running = false;
  time = rest = 0;
  stamps = [];
  crowd = { done: 0, home: 0, m: 0, now: null };
  people = Array.from({ length: PEOPLE }, newPerson);
  if (trail) trail.remove();
  trail = sheet();
}

function start() {
  reset();
  running = true;
}

// 確率：画面が止まらないように、少しずつ数える
function countCrowd() {
  const until = performance.now() + 7, set = human();
  while (crowd.done < CROWD && performance.now() < until) {
    const p = crowd.now ||= newPerson();
    for (let i = 0; i < 50 && !p.home && !p.out; i++) walk(p, set);
    if (!p.home && !p.out) continue;
    crowd.done++;
    crowd.now = null;
    if (p.home) { crowd.home++; crowd.m += p.m; }
  }
}

function meter() { return Math.min(W / (EAST - WEST), PANEL / (SOUTH - NORTH)); }
function X(x) { return W / 2 + (x - cam.x) * cam.s; }
function Y(y) { return PANEL / 2 + (y - cam.y) * cam.s; }

function draw() {
  if (stageChanged()) fitScene();
  countCrowd();
  if (running) {
    const seconds = min(deltaTime / 1000, 0.05), set = human();
    time += seconds;
    rest += seconds * (14 + 9 * time);           // だんだん早送りにする
    for (; rest >= 1; rest--) people.forEach((p, i) => stepOne(p, i, set));
    if (people.every((p) => p.home || p.out)) running = false;
  }
  moveCamera();
  drawScene();
  const home = people.filter((p) => p.home).length;
  stageSay(running ? "だんだん早送りになります" : time > 0 ? `${PEOPLE}人のうち、${home}人が帰りついた` : `道しるべのとおりなら、${MAP.dist}m`, "");
}

function stepOne(p, i, set) {
  if (p.home || p.out) return;
  const { x, y } = p;
  walk(p, set);
  const ink = color(BLUE);
  ink.setAlpha(i === 0 ? 255 : 60);
  trail.stroke(ink);
  trail.strokeWeight(i === 0 ? 0.7 : 0.35);
  trail.line(x, y, p.x, p.y);
  if (p.out) stamp(p, i);
}

// 近くにもう押してあったら、押さない。全体の地図で見て、重ならない間隔だけあける
function stamp(p, i) {
  const wide = 50 / meter(), tall = 27 / meter();
  const near = (x, y) => Math.abs(x - p.x) < wide && Math.abs(y - p.y) < tall;
  if (stamps.some((s) => near(s.x, s.y))) return;
  stamps.push({ x: p.x, y: p.y, word: stamps.length % 2 ? "諦めた" : "寝た", tilt: (i % 5 - 2) * 0.07, at: time });
}

function drawStamp(s) {
  const big = 1 + 0.8 * Math.max(0, 1 - (time - s.at) / 0.2);   // 押した瞬間だけ大きい
  push();
  translate(X(s.x), Y(s.y) + 13);
  rotate(s.tilt);
  scale(running ? big : 1);
  textSize(13);
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  const wide = textWidth(s.word) + 9;
  rectMode(CENTER);
  stroke(RED);
  strokeWeight(1.8);
  fill(255, 255, 255, 225);
  rect(0, 0, wide, 20, 3);
  noStroke();
  fill(RED);
  text(s.word, 0, 1);
  pop();
}

function drawTown(g) {
  const lay = (all, ink, wide) => {
    g.noFill();
    g.stroke(ink);
    g.strokeWeight(wide);
    for (const line of all) {
      g.beginShape();
      for (const [x, y] of line) g.vertex(x, y);
      g.endShape();
    }
  };
  g.background("#e6e9ef");
  g.strokeJoin(ROUND);
  lay(MAP.rails, "#a9afbf", 0.8);
  lay(MAP.big, "#d3d9e6", 11);
  lay(MAP.roads, "#c3cadb", ROAD + 1.4);
  lay(MAP.roads, "#ffffff", ROAD);
}

function drawScene() {
  clear();
  scale(stage.k);
  push();
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(1, 1, W - 2, PANEL - 2);
  drawingContext.clip();
  background("#e6e9ef");
  for (const g of [town, trail]) image(g, X(WEST), Y(NORTH), (EAST - WEST) * cam.s, (SOUTH - NORTH) * cam.s);
  const near = cam.s > meter() * 1.6;           // 拡大しているか
  drawNames(near);
  const me = people[0];
  if (guide) posts.forEach((p, i) => { if (p !== HOME) (near ? drawSign : drawDot)(X(p[0]), Y(p[1]), i + 1, running && !me.home && me.sign === i); });
  push();
  translate(X(HOME[0]), Y(HOME[1]));
  scale(near ? 1.3 : 0.65);
  drawHouse(-10, -2);
  pop();
  noStroke();
  people.forEach((p, i) => {
    if (p.home || i === 0) return;
    const ink = color(p.out ? "#777f92" : BLUE);
    ink.setAlpha(170);
    fill(ink);
    circle(X(p.x), Y(p.y), near ? 8 : 5);
  });
  if (!me.home) drawPerson(X(me.x), Y(me.y), running && !me.out ? Math.sin(me.m * 0.7) * 0.3 : 0);
  stamps.forEach(drawStamp);
  drawingContext.restore();
  pop();
  noFill();
  stroke(INK);
  strokeWeight(2);
  rect(1, 1, W - 2, PANEL - 2);

  noStroke();
  textAlign(LEFT, CENTER);
  textSize(14);
  fill(INK);
  const far = crowd.home ? `帰りついた人は平均${Math.round(crowd.m / crowd.home)}m` : "";
  text("帰りつく確率", 4, PANEL + 19);
  textSize(12);
  fill("#5b6478");
  text(crowd.done < CROWD ? `${CROWD}人で計算中` : far, 94, PANEL + 19);
  textAlign(RIGHT, CENTER);
  textSize(24);
  textStyle(BOLD);
  fill(RED);
  text(crowd.done ? Math.round(100 * crowd.home / crowd.done) + "%" : "…", W - 4, PANEL + 18);
  textStyle(NORMAL);
}

function drawNames(near) {
  noStroke();
  fill("#5b6478");
  textAlign(CENTER, CENTER);
  textSize(12);
  const names = near ? [["シルクロード", 196, 390], ["明店街", 92, 378], ["一番街", 139, 412], ["一番街", 98, 305]] : [["一番街", 82, 290]];
  for (const [name, x, y] of names) text(name, X(x), Y(y));
  text("↓ 赤羽駅", X(near ? 187 : 200), Y(near ? 479 : 474));
}

function drawDot(x, y, n) {                     // 全体を見せるときの、小さい道しるべ
  stroke(INK);
  strokeWeight(1.5);
  fill("#ffffff");
  circle(x, y, 15);
  noStroke();
  fill(INK);
  textAlign(CENTER, CENTER);
  textSize(11);
  textStyle(BOLD);
  text(n, x, y + 0.5);
  textStyle(NORMAL);
}

function drawSign(x, y, n, hot) {               // 足元が (x, y)。いま目指している道しるべは赤
  stroke(INK);
  strokeWeight(2);
  line(x, y, x, y - 16);
  fill(hot ? RED : "#ffffff");
  strokeWeight(1.5);
  beginShape();
  for (const [a, b] of [[-8, -28], [6, -28], [12, -21.5], [6, -15], [-8, -15]]) vertex(x + a, y + b);
  endShape(CLOSE);
  noStroke();
  fill(hot ? "#ffffff" : INK);
  textAlign(CENTER, CENTER);
  textSize(12);
  textStyle(BOLD);
  text(n, x - 0.5, y - 21);
  textStyle(NORMAL);
}

// 赤羽駅の東口のあたりの道。© OpenStreetMap contributors（ODbL） https://www.openstreetmap.org/copyright
// 2026-12-29 に取り出した。x は東、y は南、単位は m
const MAP = {"box":[-8.0,172.0,340.0,484.0],"start":[170.2,478],"home":[168.0,203.5],"dist":447,"posts":[[168.8,434.0],[196.4,433.5],[194.7,418.1],[160.5,369.1],[114.2,393.0],[105.5,355.8],[176.4,291.8],[136.8,236.3],[168.0,203.5]],"roads":[[[274.2,201.8],[267.5,200.4],[237.8,229.3],[210.3,257.9],[207.3,261.0],[176.4,291.8],[126.8,341.1]],[[274.4,346.2],[274.2,274.4],[274.2,239.2],[274.2,201.8],[273.2,172.2],[273.1,172.0]],[[197.6,172.0],[194.5,175.4],[168.0,203.5],[136.8,236.3],[107.0,266.9]],[[312.0,201.4],[303.9,201.5],[274.2,201.8]],[[267.5,200.4],[244.9,172.0]],[[136.6,380.0],[147.8,398.5],[168.8,434.0],[170.0,453.6],[170.4,475.0],[170.4,484.0]],[[312.0,426.9],[305.4,427.6],[239.1,438.4]],[[312.0,375.2],[306.0,375.1],[295.5,374.9]],[[29.8,172.0],[41.4,217.5],[46.8,239.3],[49.2,248.8],[65.0,309.9],[72.8,342.7],[74.9,350.8],[87.4,401.8],[90.9,408.1],[94.9,415.0],[115.2,448.9]],[[240.2,448.3],[196.9,454.1]],[[126.8,341.1],[105.5,355.8],[114.2,393.0]],[[65.0,309.9],[70.4,308.6],[114.6,297.7]],[[72.8,342.7],[68.5,343.8],[56.8,346.9],[54.4,346.5],[52.7,344.5],[10.0,241.2]],[[234.9,427.3],[238.1,431.9],[239.1,438.4],[240.2,448.3],[244.7,467.9],[246.3,477.5]],[[90.9,408.1],[96.1,404.8],[114.2,393.0],[136.6,380.0],[160.5,369.1],[173.6,363.1]],[[99.2,236.5],[54.1,247.6],[49.2,248.8]],[[196.9,454.1],[170.0,453.6]],[[274.4,346.2],[302.3,326.6],[305.4,326.5],[312.0,326.6]],[[194.5,175.4],[237.8,229.3]],[[136.6,380.0],[126.8,341.1],[117.0,307.6],[114.6,297.7],[107.0,266.9],[99.2,236.5],[83.7,172.0]],[[210.3,257.9],[168.0,203.5]],[[234.9,427.3],[217.5,430.3],[196.4,433.5],[168.8,434.0]],[[190.2,172.0],[194.5,175.4]],[[120.5,172.0],[136.8,236.3],[162.9,273.3],[176.4,291.8]],[[168.0,203.5],[123.8,172.0]],[[117.0,307.6],[162.9,273.3]],[[207.3,261.0],[220.9,277.7],[239.0,300.0],[274.4,346.2],[295.5,374.9]],[[295.5,374.9],[234.9,427.3]],[[196.4,433.5],[194.7,418.1],[171.9,385.6],[160.5,369.1]],[[274.2,239.2],[220.9,277.7]],[[239.0,300.0],[274.2,274.4],[279.6,271.8],[305.3,271.4],[312.0,271.2]],[[114.2,393.0],[142.3,439.5],[150.5,453.1],[170.0,453.6]],[[115.2,448.9],[133.4,479.5],[136.1,484.0]]],"big":[[[312.5,468.9],[322.6,469.3]],[[312.5,468.9],[312.4,456.9],[312.6,426.9],[312.8,394.1],[313.1,375.2],[313.8,326.6],[313.9,319.8],[313.3,271.2],[312.1,212.0],[312.1,201.4],[311.9,191.0],[311.2,172.0]],[[273.3,473.0],[300.2,468.5],[312.5,468.9]],[[-6.1,391.5],[5.4,413.1],[17.9,437.3],[33.9,469.7],[35.5,472.7],[41.7,484.0]],[[321.1,172.0],[321.3,191.0],[321.4,201.0],[321.7,211.7],[323.6,307.9],[323.4,320.0],[323.3,331.5],[322.7,400.2],[322.5,457.1],[322.6,469.3]],[[314.4,484.0],[314.1,482.3],[312.5,468.9]],[[232.1,479.8],[215.9,482.5],[213.4,483.0]],[[232.1,479.8],[246.3,477.5],[257.9,475.6],[273.3,473.0]],[[322.6,469.3],[323.8,481.1],[324.2,484.0]],[[213.4,483.0],[207.9,483.4],[194.0,484.0]],[[194.0,484.0],[192.2,484.0]]],"rails":[[[-8.0,313.6],[-3.1,324.9],[28.7,401.6]],[[28.7,401.6],[66.6,473.8],[72.0,484.0]],[[55.7,484.0],[54.0,480.8],[47.3,469.2],[42.4,460.3],[31.7,440.1],[23.0,423.4],[16.3,409.8],[10.3,398.4],[4.8,387.4],[-1.6,374.7],[-8.0,362.1]],[[-8.0,219.9],[-4.7,227.3],[22.6,294.6],[46.5,348.6],[71.6,399.0],[86.5,425.3],[96.8,442.2]],[[89.3,447.4],[65.5,406.7],[46.8,370.1],[31.1,335.3],[15.4,298.5],[-8.0,241.2]],[[113.6,484.0],[104.1,465.3],[94.1,446.6]],[[52.7,481.7],[45.5,446.8]],[[66.6,473.8],[45.5,446.8]],[[118.1,484.0],[118.0,484.0],[108.1,469.3],[94.1,446.6]],[[45.5,446.8],[35.4,429.1],[26.5,409.6],[18.6,390.3],[-3.1,335.9],[-8.0,325.3]],[[59.5,451.3],[41.7,416.1],[25.2,380.6],[-1.4,316.5],[-8.0,300.5]],[[91.9,478.2],[74.2,446.2],[57.6,415.4],[44.1,388.8],[34.5,367.8],[25.1,347.2],[15.1,323.6],[-0.1,285.9],[-8.0,266.7]],[[54.0,484.0],[52.7,481.7],[46.9,471.3],[31.0,439.8],[7.4,384.8],[-8.0,343.5]],[[-8.0,352.2],[-3.3,361.8],[8.6,385.2],[26.7,421.1],[50.9,466.8],[57.9,479.3],[60.6,484.0]],[[94.1,446.6],[77.7,418.9],[61.0,388.4],[44.1,354.0],[33.0,328.9],[20.1,297.8],[-5.9,234.5]],[[-8.0,290.1],[2.2,314.6],[29.0,378.3],[45.6,413.0],[64.7,448.8]],[[-8.0,255.7],[-4.0,265.3],[17.4,318.7],[38.0,365.5],[56.7,402.5],[77.3,438.3],[99.1,474.2]],[[84.3,482.3],[85.4,484.0]],[[111.3,484.0],[103.9,471.6]],[[112.6,466.8],[122.2,481.8],[123.6,484.0]],[[76.6,484.0],[68.0,467.5],[59.5,451.3]],[[64.7,448.8],[84.3,482.3]],[[95.1,484.0],[91.9,478.2]],[[103.9,471.6],[89.3,447.4]],[[96.8,442.2],[112.6,466.8]],[[99.1,474.2],[105.0,484.0]]]};

// ---- 道の網と、歩き方。地図の座標は m（x は東、y は南） ----
const [WEST, NORTH, EAST, SOUTH] = MAP.box;
const HOME = MAP.posts[MAP.posts.length - 1], START = MAP.start;
const CELL = 0.5;                                   // 道を細かいマスに塗って、道の上かどうかを見る（m）
const GW = Math.ceil((EAST - WEST) / CELL), GH = Math.ceil((SOUTH - NORTH) / CELL);
const road = new Uint8Array(GW * GH), middle = new Uint8Array(GW * GH);
const cellAt = (x, y) => {
  const a = Math.floor((x - WEST) / CELL), b = Math.floor((y - NORTH) / CELL);
  return a < 0 || b < 0 || a >= GW || b >= GH ? -1 : b * GW + a;
};
const center = (c) => [WEST + (c % GW + 0.5) * CELL, NORTH + (Math.floor(c / GW) + 0.5) * CELL];
const onRoad = (x, y) => road[cellAt(x, y)] === 1;
const posts = MAP.posts;                            // 道しるべ。最後の1つは家
let toSign = [], toMiddle;                          // そこへ道なりに向かう矢印

function paint(line, half) {
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy || 1;
    const from = (v, start) => Math.max(0, Math.floor((v - half - start) / CELL));
    const x1 = Math.min(GW - 1, (Math.max(ax, bx) + half - WEST) / CELL), y1 = Math.min(GH - 1, (Math.max(ay, by) + half - NORTH) / CELL);
    for (let gy = from(Math.min(ay, by), NORTH); gy <= y1; gy++) for (let gx = from(Math.min(ax, bx), WEST); gx <= x1; gx++) {
      const [x, y] = center(gy * GW + gx), t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= half) road[gy * GW + gx] = 1;
    }
  }
}

// (x, y) から p まで、道の外を通らずに見通せるか
function sees(x, y, p) {
  const n = Math.ceil(Math.hypot(p[0] - x, p[1] - y) / CELL);
  for (let i = 3; i < n; i++) if (!middle[cellAt(x + (p[0] - x) * i / n, y + (p[1] - y) * i / n)]) return false;
  return true;
}

// starts のマスまで、道の上だけを通って向かう矢印。まず道のまん中どうしをつなぎ、端のマスはその後でつなぐ
function arrows(starts) {
  const back = new Int32Array(GW * GH).fill(-1), list = starts.slice();
  for (const c of starts) back[c] = c;
  for (const where of [middle, road]) for (let i = 0; i < list.length; i++) for (const d of [1, -1, GW, -GW, GW + 1, GW - 1, 1 - GW, -1 - GW]) {
    const c = list[i] + d;
    if (where[c] === 1 && back[c] < 0) { back[c] = list[i]; list.push(c); }
  }
  return back;
}

function buildTown() {
  for (const line of MAP.roads) paint(line, ROAD / 2);
  for (let c = 0; c < GW * GH; c++) if (road[c]) {
    const [x, y] = center(c);
    middle[c] = [0, 1, 2, 3, 4, 5, 6, 7].every((k) => onRoad(x + 0.9 * Math.cos(k * Math.PI / 4), y + 0.9 * Math.sin(k * Math.PI / 4))) ? 1 : 0;
  }
  toSign = posts.map((p) => arrows([cellAt(...p)]));
  toMiddle = arrows([...middle.keys()].filter((c) => middle[c]));
}

const follow = (map, c, k) => { while (k--) c = map[c]; return c; };
// 道なりに進んだ先の、いま見通せるいちばん遠い点
function ahead(p, map, c) {
  let far = follow(map, c, 4);
  for (let i = 0, next = far; i < 40 && sees(p.x, p.y, center(next)); i++) { far = next; next = follow(map, far, 4); }
  return center(far);
}

function newPerson() { return { x: START[0], y: START[1], way: 0, m: 0, steps: 0, next: 0, sign: 0, bumps: 0, home: false, out: false }; }

// 主役はここ：1歩。set = { wobble, sway, every, power, guide }
function walk(p, set) {
  const c = cellAt(p.x, p.y), face = ([x, y]) => { p.way = Math.atan2(y - p.y, x - p.x); };
  const looks = p.steps >= p.next;
  if (looks) {                                      // 顔を上げて、向きを直す
    if (set.guide) {
      const now = posts[p.sign], next = posts[p.sign + 1];
      if (next && (sees(p.x, p.y, next) || Math.hypot(now[0] - p.x, now[1] - p.y) < NEAR)) p.sign++;   // 次の道しるべが見えたら、そっちへ
      face(sees(p.x, p.y, posts[p.sign]) ? posts[p.sign] : ahead(p, toSign[p.sign], c));
    } else face(HOME);
    p.next = p.steps + 1 + Math.floor(Math.random() * (2 * set.every - 1));   // 次に確かめるまでの歩数も、ばらばら
  }
  p.way += (Math.random() * 2 - 1) * set.wobble * Math.PI / 180;
  const step = STEP * (1 + (Math.random() * 2 - 1) * set.sway / 100);
  const x = p.x + step * Math.cos(p.way), y = p.y + step * Math.sin(p.way);
  p.steps++;
  p.m += step;
  if (onRoad(x, y)) { p.x = x; p.y = y; }
  else {                                            // 道の端にぶつかった。まん中へよろけて、次の1歩で顔を上げる
    p.bumps++;
    face(center(follow(toMiddle, c, 4)));
    p.next = p.steps + 1;
  }
  p.home = Math.hypot(HOME[0] - p.x, HOME[1] - p.y) < NEAR;
  p.out = !p.home && p.m >= set.power;
  return looks;
}

function drawHouse(x, y) {                      // ドアの前がゴール
  noStroke();
  fill("#aeb7d0"); triangle(x + 2, y + 9, x + 2, y - 15, x + 32, y + 9);
  fill("#c3cadd"); triangle(x + 2, y - 15, x + 32, y - 15, x + 32, y + 9);
  fill("#5b688f"); triangle(x - 4, y - 14, x + 17, y - 34, x + 17, y - 14);
  fill("#7683ab"); triangle(x + 17, y - 34, x + 38, y - 14, x + 17, y - 14);
  fill(INK); rect(x + 6, y - 6, 9, 15);
}

function drawPerson(x, y, lean) {               // 足元が (x, y)
  push();
  translate(x, y);
  rotate(lean);
  stroke(INK);
  strokeWeight(2.2);
  fill("#ffffff");
  line(0, -10, -4, 0); line(0, -10, 4, 0);
  line(0, -10, 0, -20);
  line(0, -18, -7, -14); line(0, -18, 7, -21);
  circle(0, -25, 9);
  stroke(RED);
  line(-4, -27, 4, -27); line(-4, -27, -8, -22);  // 頭にネクタイ
  pop();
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

// ---- 追加の部品：ボタンの列やスライダーが多いデモ用（toolkit/stage-rows.js） ----
// stage.js のすぐ後に貼る。右側（スマホでは絵の下）に、ボタンの列、スライダー、結果の一言を上から順に積む
// スマホでは、全体がちょうど650pxになるように、絵の高さを自動で決める（least〜most の間）
const ROWS = { tall: 650, fold: 44, least: 0, most: 0, now: "", count: 0 };

// lead、detail：スマホで空けておく、結果の一言と説明の行数
function makeRows(title, note, { least, most, lead = 1, detail = 2 }) {
  STAGE.out = 0;                               // 絵は枠の外に出さない
  Object.assign(ROWS, { least, most });
  const canvas = makeStage(title, "", note, most);
  stage.el.box.dataset.rows = "";
  const style = document.createElement("style");
  style.textContent = `
.wide[data-rows]{display:flex;flex-direction:column;padding:.5em .5em 0 28em}
.wide[data-rows]>:is(.head,.push,.slide,.lead,.detail,.foot){position:static;width:auto;height:auto}
.stage[data-rows] .head{order:1;position:relative;left:0;top:0;margin-bottom:.4em}
.stage[data-rows] .push{order:3;margin:0 0 .45em;gap:.45em;align-items:center}
.tall[data-rows] .view{margin-bottom:.6em}
.stage[data-rows] .push button{height:2.75em;padding:0 1px;line-height:1.2;word-break:keep-all}
.wide[data-rows] .push button{font-size:.8125em;height:3.4em}
.stage[data-rows] .slide{order:4}.wide[data-rows] .slide input{height:2.1em}
.stage[data-rows] .lead{order:5;display:block;line-height:1.4;margin-top:.1em}
.stage[data-rows] .detail{order:6;font-size:.875em;line-height:1.45;white-space:pre-line;min-height:0}
.stage[data-rows] .foot{order:7;border:0;padding:0;font-size:.875em;line-height:1.45;color:#b3352c}
.tall[data-rows] .lead{min-height:${lead * 1.4}em}.tall[data-rows] .detail{min-height:${detail * 1.45}em}
.tall[data-rows] .foot:empty{display:none}
@media (max-width:359px){.tall[data-rows] .lead{min-height:${lead * 1.4 + 1.4}em}.tall[data-rows] .detail{min-height:${detail * 1.45 + 1.45}em}}
.stage .touch{position:absolute;z-index:3;left:0;top:0;width:${STAGE.frame / 16}em;height:100%;touch-action:pan-y}.tall .touch{width:100%}`;
  document.head.append(style);
  stage.el.push.remove();
  stage.el.slide.remove();
  return canvas;
}
// 新しいボタンの列。このあとの stageButton は、この列に入る
function stageRow(name = "") {
  const row = stage.el.push = document.createElement("div");
  row.className = "push";
  if (name) row.append(Object.assign(document.createElement("span"), { textContent: name }));
  stage.el.lead.before(row);
  return row;
}
// スライダーを1本足す（何本でもよい）
function stageLine(...all) {
  const line = stage.el.slide = document.createElement("div");
  line.className = "slide";
  stage.el.lead.before(line);
  const s = stageSlider(...all);
  s.id = line.querySelector("label").htmlFor = "s-" + ++ROWS.count;
  return s;
}
function setLine(s, value) { s.value = value; s.oninput(); }   // ボタンから、スライダーを動かす
// 絵の上だけの、さわれる板。座標は e.offsetX / stage.k
function stageTouch() {
  const board = document.createElement("div");
  board.className = "touch";
  stage.el.view.append(board);
  return board;
}
// draw の最初に呼ぶ。大きさが変わったときだけ、高さを合わせ直して true を返す
function stageChanged() {
  const size = () => [stage.frame, stage.view, stage.k, pixelDensity()].join();
  if (size() === ROWS.now) return false;
  if (!stage.wide) {
    const { box, note } = stage.el;
    const under = note.hidden || note.classList.contains("over") ? 0 : note.offsetHeight;
    const rest = box.offsetHeight - stage.view - under + ROWS.fold;
    stage.phoneView = Math.floor(constrain(ROWS.tall - rest, ROWS.least, ROWS.most));
    if (stage.phoneView !== stage.view) windowResized();
  }
  ROWS.now = size();
  return true;
}
