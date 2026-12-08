# 声域チェッカー Implementation Plan

**Goal:** ブラウザで歌声を録音し、音域・合うキー・おすすめ曲を表示する。
**Architecture:** `range.js`(DOM非依存の純粋関数、ブラウザとNode両対応)を `index.html` が読み込む。音程検出はYIN。
**Tech Stack:** HTML/JS, Web Audio API, Node `node:test`(テストのみ)
**Spec:** docs/superpowers/specs/2026-12-08-vocal-range-design.md

## Review Focus
- 無音・雑音のみ → 結果を出さず「声が検出できませんでした」
- マイク拒否/非対応 → エラーメッセージ表示
- 不正な音名入力(例 "hiZ") → 入力エラー、計算しない
- 最低音>最高音の入力 → 入れ替えて扱う
- 検出サンプルが少なすぎる(<20) → 結果を出さない

### Task 1: range.js(純粋関数)+ テスト
Files: tools/vocal-range/range.js, tools/vocal-range/range.test.js
Produces:
- `yin(buf: Float32Array, sampleRate: number): number|null`(Hz)
- `rms(buf): number`
- `freqToMidi(f): number` / `midiToName(m): string`("C4") / `midiToKaraoke(m): string`("mid2C")
- `parseNote(s: string): number|null`("A4","hiA","mid1C" を受け付け)
- `analyzeRange(midis: number[]): {low,high,comfortLow,comfortHigh}|null`(2/98%・10/90%点、20未満はnull)
- `bestKeyShift(songLow,songHigh,comfortLow,comfortHigh): {shift:number, over:number}`(-12..12、はみ出し量最小、同点は|shift|最小)
Tests: 440Hz正弦波→yin≈440、midiToKaraoke(69)="hiA"、(60)="mid2C"、(48)="mid1C"、parseNote往復、analyzeRange外れ値除去、bestKeyShift既知例。
Run: `node --test tools/vocal-range/` → PASS

### Task 2: index.html(UI)
録音ボタン、現在音程、結果バー、キー計算、曲登録(localStorage)、内蔵参考曲リスト。
Verify: Playwright + Chromium の偽マイク(正弦波スイープのwav)で録音→結果表示を確認。
