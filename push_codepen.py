"""デモの原本を CodePen（2.0 の Pen）へ送る。初回は作成、2回目からは同じ Pen を更新する。

    python3 push_codepen.py 01-gravity          # 何を送るかを出すだけ
    python3 push_codepen.py 01-gravity --fire   # 実際に送る（公開される）

- 設定は <デモ>/pen.json。作成すると id と version_id がここに書き足される
- 鍵は環境変数 CODEPEN_API_KEY か、リポジトリ直下の .env（https://codepen.io/settings/api で作る）
- CodePen の画面で直接直されていたら止まる（原本が正。上書きするなら --force）
- 記事に貼る iframe も出す
- 仕様: https://blog.codepen.io/docs/api/api-v2/rest-api-v2/
"""

import argparse
import html
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = os.environ.get("CODEPEN_API_BASE", "https://api.codepen.io/v2")


def load_key():
    if os.environ.get("CODEPEN_API_KEY"):
        return os.environ["CODEPEN_API_KEY"]
    env = HERE / ".env"
    if env.is_file():
        for line in env.read_text(encoding="utf-8").splitlines():
            name, _, value = line.partition("=")
            if name.strip() == "CODEPEN_API_KEY" and value.strip():
                return value.strip().strip("\"'")
    sys.exit("NG: CODEPEN_API_KEY が無い（環境変数か、リポジトリ直下の .env に置く）")


def call(key, method, path, body=None):
    req = urllib.request.Request(
        API + path,
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={
            "Authorization": "Bearer " + key,
            "Content-Type": "application/json",
            "User-Agent": "push-codepen/1.0",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=100) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        sys.exit(f"NG: {method} {path} → {e.code} {e.read().decode(errors='replace')[:800]}")
    except OSError as e:
        sys.exit(f"NG: {method} {path} → {e}（作成中に切れたときは、CodePen に Pen ができていないか先に見る）")


def pen_of(res):
    return res.get("pen") or res


def finish_build(key, build):
    """ビルドが終わるまで待つ。Canceled は CodePen が自動修正して次のビルドへ進んだ印。"""
    for _ in range(6):
        status = build.get("status")
        if status == "Canceled" and build.get("next_id"):
            next_id = build["next_id"]
        elif status in ("Queued", "Running"):
            next_id = build["id"]
        else:
            return build
        res = call(key, "GET", f"/builds/{next_id}?wait=45")
        build = res.get("build") or res
    return build


def embed_code(conf):
    title = html.escape(conf["title"], quote=True)
    return (
        f'<iframe height="{conf.get("embed_height", 520)}" style="width: 100%;" scrolling="no" title="{title}" '
        f'src="https://codepen.io/editor/{conf["user"]}/embed/{conf["id"]}?default-tab=result" '
        'frameborder="no" loading="lazy" allowtransparency="true"></iframe>'
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("demo", help="デモのフォルダ名（例: 01-gravity）")
    ap.add_argument("--fire", action="store_true", help="実際に送る")
    ap.add_argument("--force", action="store_true", help="CodePen 側の変更を上書きする")
    a = ap.parse_args()

    folder = HERE / a.demo
    conf_path = folder / "pen.json"
    conf = json.loads(conf_path.read_text(encoding="utf-8"))
    files = [{"path": f, "content": (folder / f).read_text(encoding="utf-8")} for f in conf["files"]]
    meta = {k: conf[k] for k in ("title", "description", "tags")}

    print(("更新: " + conf["id"]) if conf.get("id") else "新規作成（Public）", "/", conf["title"])
    for f in files:
        print(f"  {f['path']}  {len(f['content'].encode())} bytes")
    if not a.fire:
        if conf.get("id"):
            print("埋め込み:", embed_code(conf))
        print("まだ送っていない。送るときは --fire を付ける")
        return

    def save(pen):
        conf["id"] = pen["id"]
        conf["version_id"] = pen["saved_version"]["id"]
        conf_path.write_text(json.dumps(conf, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    key = load_key()
    if conf.get("id"):
        path = "/pens/" + conf["id"]
        now = pen_of(call(key, "GET", path))["saved_version"]["id"]
        if now != conf.get("version_id") and not a.force:
            sys.exit("NG: CodePen 側が前回送ったあとに変わっている。中身を見てから --force で上書きする")
        res = call(key, "PUT", path + "/files", {"files": files, "expected_version_id": now, "wait": 45})
        call(key, "PATCH", path, meta)
    else:
        res = call(key, "POST", "/pens", {**meta, "access": "Public", "files": files, "wait": 45})
        pen = pen_of(res)
        if "id" not in pen:
            sys.exit("NG: 返事に id が無い（Pen はできている可能性がある）: " + json.dumps(res)[:800])
        save(pen)  # 二重に作らないよう、id はすぐ残す
        path = "/pens/" + conf["id"]

    build = finish_build(key, res.get("build") or {})
    pen = pen_of(call(key, "GET", path))  # 自動修正で版が進むことがあるので取り直す
    save(pen)
    print("ビルド:", build.get("status"))
    print("埋め込み:", embed_code(conf))
    for name, url in (pen.get("urls") or {}).items():
        print(f"{name}: {url}")
    if build.get("status") != "Success":
        for e in build.get("errors") or []:
            print("  ", e.get("path"), e.get("message"))
        sys.exit(1)


if __name__ == "__main__":
    main()
