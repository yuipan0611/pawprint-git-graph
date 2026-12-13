# Pawprint GitGraph

![Pawprint GitGraph 在 Orca 側欄顯示分支和合併提交明細](assets/merge-demo.webp)

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Pawprint GitGraph 在 Orca 右側欄，以貓掌和圓角分岔呈現選取工作區的 Git 提交紀錄。支援本機 Git 儲存庫及透過 Git 建立的連結工作樹。

## 操作示範

點貓掌標示分支，再選取「Merge the illustration notes」，查看合併提交的完整訊息和新增的兩個檔案。

![Pawprint GitGraph 的範例合併紀錄與變更檔案](docs/research/pawprint-gitgraph/branch-and-merge-demo.gif)

在 Chromium 用外掛面板、公開的 Field Notes 範例和模擬 Orca 主機錄製。

## 安裝

1. 使用 Orca 1.4.306 或以上版本，並確認執行 Orca 的電腦已安裝 Git。
2. 在 Orca 開啟「設定 → 外掛」，於 Orca 社群外掛市集搜尋 **Pawprint GitGraph**，選擇 `yuipan0611` 發布的項目。如果市集仍在索引，請選「從 Git URL 安裝」，貼上 [v0.1.1 發布網址](https://github.com/yuipan0611/pawprint-git-graph/releases/tag/v0.1.1)。
3. 查看 Orca 的授權內容。外掛使用隔離面板及受信任的 Node.js 工作程序。Orca 的 `workspace:read` 權限用來辨識目前工作區，Git 則以你的帳號權限執行。確認信任發布者及所列權限後再核准。

你也可以使用 CLI 安裝。Orca 會列出綁定該版本指紋的核准指令。

如果曾安裝 v0.1.0，請依下方指令安裝新 ID。Orca 會將新版視為另一個外掛，可停用舊項目，讓側欄只留一個貓掌圖示。

```sh
orca plugin install yuipan0611.pawprint-git-graph
# 市集仍在索引時可從 GitHub 安裝
orca plugin install yuipan0611/pawprint-git-graph@v0.1.1
```

## 開啟與操作

1. 在 Orca 選取本機 Git 工作區，按右側欄的貓掌圖示開啟 **Pawprint GitGraph**。你也可執行 `orca plugin open yuipan0611.pawprint-git-graph --panel gitgraph`。
2. 用「分支」切換顯示範圍。「自動」顯示目前分支和追蹤的上游。「所有分支」涵蓋本機分支、遠端追蹤分支及標籤，也能選取單一參照。「定位目前的提交」會捲動到目前所在的提交。
3. 點選提交，便可查看訊息和變更檔案。合併提交會以第一個父提交為比較基準。點選貓掌可標示分支。用「載入較早的提交」在最新紀錄下方接續下一頁。
4. 「Fetch・擷取」更新已設定的遠端紀錄。「Pull・拉取」只允許快轉，工作樹乾淨時才會更新目前的分支和檔案。「Push・推送」會比對 Git 設定的推送目的地，符合上游才會推送，且只更新該分支。「重新整理圖表」會重讀已有的 Git 紀錄。游標停留在工具列按鈕，或用 Tab 聚焦，即可查看說明。

面板會跟隨 Orca 的介面語言，並依 Git 原文顯示作者、參照、提交訊息及檔名。

### 開發版的工作區操作

選取提交，按 **從這筆提交建立分支**，再輸入工作區名稱。Orca 會從這筆提交建立並開啟新工作樹，目前工作樹的未提交變更會留在原處。如果同專案的另一個工作區已取出該提交上的本機分支，按該分支名稱旁的 **開啟工作區** 即可前往。

這兩項操作使用 Orca 的 `workspace:create` 和 `workspace:write` 權限。Orca 依工作區名稱和專案設定產生新分支名稱。

## 淺色模式與貓掌設計

![Pawprint GitGraph 淺色模式，顯示合併提交和兩個變更檔案](docs/research/pawprint-gitgraph/light-mode.webp)

淺色圖與上方深色示範使用同一筆 Field Notes 合併提交，由外掛面板搭配模擬 Orca 主機在 Chromium 擷取。

### 早期花色與分支設計

原稿用橘虎斑、灰虎斑、黑貓、白貓、賓士和三花六款貓掌區分分支。圖的下半部示範如何在相隔較遠的分支重用花色。

![六種貓掌花色原稿與八條分支的 Git 圖例](docs/design/pawprint-gitgraph/cat-paw-coat-study.webp)

![貓掌分支的直線與柔和曲線早期比較圖](docs/design/pawprint-gitgraph/branch-shape-study.webp)

[六種花色在白色、暖紙色和深色背景的繪製對照](docs/design/pawprint-gitgraph/coat-review.webp) · [Pawprint Board 原始設計資料](https://github.com/yuipan0611/pawprint-board/tree/af4090fc6366b6b911e72847d95b7da1c031020a/docs/design/pawprint-board)

[來源與授權](NOTICE.md) · [驗收紀錄](docs/research/pawprint-gitgraph/README.md) · [回報問題](https://github.com/yuipan0611/pawprint-git-graph/issues)
