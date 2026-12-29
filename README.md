# 気になったので、作ってみた

気になったことを、p5.js の小さなデモにして確かめるシリーズのコード置き場です。

| 番号 | デモ | 中身 | 触る |
|---|---|---|---|
| #01 | [`01-gravity/`](01-gravity/) | 同じ高さから、重力 9.8 と選んだ重力で同時に飛び降りる | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2aa64-424f-797d-911c-18dc4dd33295) |
| #02 | [`02-hopping/`](02-hopping/) | 何も失わない理想のホッピングと、ばねの損失がある現実のホッピングを並べる | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2ab81-5c93-70e6-b1ef-74522db94989) |
| #03 | [`03-wall-bounce/`](03-wall-bounce/) | ブロック崩しの世界と、重力・壁の損失がある自然の世界で、同時にボールを投げる（音が出ます） | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2ab81-7284-70eb-81ab-fcf6f452785e) |
| #04 | [`04-gacha/`](04-gacha/) | 1000人が、1% のガチャを一斉に100回引く | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2ab81-87c8-7db4-a731-dea8fef6c887) |
| #05 | [`05-raindrop/`](05-raindrop/) | 空気がない世界とある世界で、同じ高さの雲から同時に雨粒を落とす | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2b599-4250-7464-b060-dbefadeab50e) |
| #06 | [`06-drunk-walk/`](06-drunk-walk/) | 1歩ごとに家を確かめる人と、たまにしか確かめない人が、同じふらつきで100m先の家へ歩く | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2c238-a913-7933-abb5-530f3644fda4) |
| #06 | [`06-drunk-formula/`](06-drunk-formula/) | 酔いと体力を決めると、100m先の家に帰りつく確率が出る（遊びで作った式） | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2c238-bf32-743c-891a-580d08233f41) |
| #06 | [`06-drunk-akabane/`](06-drunk-akabane/) | 本物の赤羽の道を、道しるべを頼りに仮想の家まで歩く | [CodePen](https://codepen.io/editor/ReiRyuSTI/pen/01a2c238-d55f-7943-ab4e-bce203686992) |

手元で動かすときは、フォルダの `index.html` をブラウザで開きます。`sketch.js` の先頭の数字を変えると、自分版になります。

## デモの管理（作者用の手順）

原本はこのリポジトリです。CodePen はそのコピーで、画面では直しません。

### 準備（clone したら 1 回）

```sh
git config core.hooksPath .githooks          # 秘密のコミットを止めるフック
git config user.email "<GitHub の noreply アドレス>"
cp .env.example .env                         # CODEPEN_API_KEY を書く
```

API キーは <https://codepen.io/settings/api> で作ります。`.env` はコミットしません。もし公開してしまったら、消すより先に同じ画面で Rotate します（古いキーはすぐ止まります）。

### 新しいデモを足す

番号は公開する順に付けます。フォルダは `01-gravity` のように 2 桁の番号から始め、Pen のタイトルは `#01 ` から始めます。以下の `<名前>` は、番号を含めたフォルダ名です。

1. `<名前>/` に `index.html` と `sketch.js` を作る（無料プランは 1 Pen 3 ファイルまで）
2. `<名前>/pen.json` を作る

   ```json
   {
     "user": "ReiRyuSTI",
     "title": "#02 タイトル",
     "description": "1 行の説明",
     "tags": ["p5js"],
     "files": ["index.html", "sketch.js"]
   }
   ```

3. 送る内容を確かめてから、送る

   ```sh
   python3 push_codepen.py <名前>          # 表示だけ
   python3 push_codepen.py <名前> --fire   # 送る（Pen は公開される）
   ```

4. `pen.json` に書き足された `id` と `version_id` もコミットする（消すと、次は別の Pen ができる）
5. 出てきた iframe を記事に貼る

### 直す

原本を直して、同じコマンドを打ちます。CodePen 側が直接直されていたら止まります。

記事を公開したあとは、Pen を更新すると記事のデモもその場で変わります。

- 不具合の修正：同じ Pen を更新する
- 動きや数字が変わる改良：新しいフォルダと新しい Pen を作る（記事を公開する前なら、同じ Pen を更新する）

## ライセンス

[MIT](LICENSE)。p5.js は CDN から読み込んでいて、このリポジトリには含みません（[p5.js のライセンス](https://github.com/processing/p5.js/blob/main/license.txt)）。

`06-drunk-akabane/` の道のデータは © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors で、[ODbL](https://opendatacommons.org/licenses/odbl/) です（MIT の対象外）。
