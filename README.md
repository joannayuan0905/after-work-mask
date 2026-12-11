# 下班以後，把臉放在桌上

一款約 3～5 分鐘的小小互動故事。

下班回到家，你把白天那張一直微笑的臉取下來，放在桌上。
燈下，面具開口了——它累了，有點好笑，像同事版本的你。
它問你幾個很日常的小問題，沒有分數、沒有對錯，「其實我也不知道」也算數。
最後，你會得到一張寫給自己的小卡：**今晚留給自己的幾句話**。

- 線上遊玩：https://joannayuan0905.github.io/after-work-mask/
- 96×96 原生像素畫、10＋2 色調色盤、零漸層、零抗鋸齒
- 音樂與音效全部由 Web Audio 即時合成（音樂盒琶音＋低音墊），沒有音檔

## 怎麼玩

- 點一下（或按 Enter／空白鍵）開始。
- 對話時：點擊畫面、按 Enter 或空白鍵——文字還在跑就直接顯示完，顯示完就前往下一句。
- 選項：↑↓ 選擇、Enter／空白鍵確認；也可以直接用滑鼠或手指點。
- 右上角 🔊／🔇 可以開關聲音（會記住你的設定）。
- 結局小卡可以「存成圖片」（PNG），或「再玩一次」。

## 開發

```bash
npm install
npm run dev        # 本機開發
npm test           # 劇本節點圖完整性＋所有答案組合的小卡生成
npm run build      # 型別檢查＋打包到 dist/
npm run script:md  # 從 src/script.ts 重新產生 SCRIPT.md
python3 scripts/check_glyphs.py   # 檢查劇本每個字是否都在 Cubic 11 裡（需要 fonttools、brotli）
```

- `src/script.ts`：劇本（節點圖資料），全文見 [SCRIPT.md](./SCRIPT.md)
- `src/note.ts`：把回答編成小卡
- `src/sprites.ts`、`src/art.ts`：調色盤、像素精靈、三個鏡頭與調色盤階梯式暗場轉場
- `src/audio.ts`：Web Audio 音樂盒 BGM 與音效
- `src/png.ts`：用像素字型把小卡輸出成 PNG

## 致謝

- 字型：[俐方體11號 Cubic 11](https://github.com/ACh-K/Cubic-11)（ACh-K），以 SIL Open Font License 1.1 授權，
  授權全文見 [`public/fonts/Cubic_11-OFL.txt`](./public/fonts/Cubic_11-OFL.txt)。
  Cubic 11 沒有「▶」這個字，所以選項游標是另外手繪的像素三角形。
- 美術風格與精靈矩陣延續自先前的 mask-pixel-samples 像素草圖。
