# 声域チェッカー

歌声を録音して音程だけを測り、楽に出せる音域と、曲ごとのおすすめキーを表示するページ。予約システムとは独立。

## 開き方
マイクを使うため、https のページか localhost で開く必要がある。

```bash
cd tools/vocal-range && python3 -m http.server 8000
# ブラウザで http://localhost:8000
```

スマホで使う場合は、GitHub Pages などの https で公開する。

## テスト
```bash
node --test tools/vocal-range/
```
