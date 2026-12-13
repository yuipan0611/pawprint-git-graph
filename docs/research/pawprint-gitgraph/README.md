# Pawprint GitGraph 0.1.0 驗收紀錄

驗收使用 Orca 1.4.306 與本機 Git。桌面範例在暫存目錄，由 [Field Notes 建立腳本](../../../test/create-demo.sh) 產生，包含合併、標籤、50 筆以上的歷史和本機 bare 遠端。

## 驗證器與自動測試

- `orca plugin validate .` 和 `orca plugin check .` 通過。外掛宣告一個隔離面板、受信任的 Node.js 工作程序和 `workspace:read`。外掛套件直接提供 TypeScript 和靜態資產。
- `orca plugin types .` 產生主機型別後，`npx --yes --package typescript tsc -p .` 通過。
- `orca plugin test .` 的 19 項測試通過，涵蓋分岔與合併路徑、跨頁圖表穩定性、標籤及分支原名、連結工作樹、合併檔案差異、長提交訊息、工作區切換及 Git 遠端操作。
- 英文、臺灣繁中、簡中及日文另以 DOM fixture 驗證工具列文案、焦點提示、提交詳情、原始 Git 資料、推送拒絕和延遲動作回應。這四種語系的 fixture 使用模擬 Orca 主機。

## Orca 桌面

- 在臺灣繁中介面的 Orca 開啟獨立開發套件。開啟合併提交後，確認完整訊息、第一個父提交說明、兩個變更檔案和參照徽章。按「載入較早的提交」後，讀到範例的第一筆提交。
- 在 Field Notes 與 Empty Graph 間切換。Orca 聚焦的工作區與 Git 圖表同步，空儲存庫顯示無提交提示。
- 在 Field Notes 按 Fetch、Pull、Push 後，用 Git 比對本機 HEAD、遠端追蹤參照和 bare 遠端的分支。擷取只更新追蹤參照，快轉拉取和正常推送都更新指定分支。另實測髒工作樹、歷史分歧和不符的推送目的地均被拒絕。
- Pawprint Board 0.2.0 仍在同一個 Orca 執行。GitGraph 面板使用自己的 worker 和工作區讀取 API。
- 300 px 寬時工具列可以使用。較長的提交和參照名稱以省略號顯示，可透過提示或提交詳情查看。

[桌面提交詳情](desktop.webp) · [桌面窄面板](narrow.webp) · [市集封面](../../../assets/cover.webp) · [市集畫廊圖](../../../assets/desktop.webp)
