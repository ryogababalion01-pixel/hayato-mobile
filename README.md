# AIハヤト スマホ版

ブラウザで動くハヤト。iPhoneのSafariで開き、「共有 → ホーム画面に追加」でアプリのように使える。

- マイクを押して話す／文字で話しかける → ハヤトが声と文字で答える
- 頭脳は今は brain.js（時刻・計算・あいさつだけ）
- `relay/worker.js` は、あとでClaude APIにつなぐための中継サーバー（Cloudflare Workers用）。動かしたら `app.js` の `RELAY_URL` にURLを入れる
