# Pawprint GitGraph

![Orca のサイドバーにブランチとマージコミットを表示する Pawprint GitGraph](assets/merge-demo.webp)

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Pawprint GitGraph は、Orca で選択したワークスペースの Git 履歴を、猫の肉球と丸みのある分岐で右サイドバーに表示します。このコンピューター上の Git リポジトリや、Git で作成したリンク付きワークツリーで使えます。

## デモ

肉球をクリックしてブランチを強調表示し、「Merge the illustration notes」を選ぶと、マージコミットのメッセージと追加された 2 つのファイルを確認できます。

![マージコミットの詳細と変更ファイルを表示した Pawprint GitGraph](docs/research/pawprint-gitgraph/branch-and-merge-demo.gif)

公開の Field Notes サンプルと模擬 Orca ホストを使い、Chromium 上でプラグインパネルを録画しています。

## インストール

1. Orca 1.4.306 以降を使用し、Orca を実行しているコンピューターから Git を利用できる状態にします。
2. Orca の「設定 → プラグイン」で、Orca Community Plugins から **Pawprint GitGraph** を検索し、`yuipan0611` が公開しているものを選びます。一覧への反映を待っている間は、「Git URL からインストール」に [v0.1.1 のリリース URL](https://github.com/yuipan0611/pawprint-git-graph/releases/tag/v0.1.1) を貼り付けてください。
3. Orca が表示する権限を確認します。このプラグインは分離されたパネルと信頼済みの Node.js ワーカーを使います。`workspace:read` は現在のワークスペースの特定に必要です。Git は自分のアカウントの権限で実行されます。公開者と表示された権限を確認し、信頼できる場合に承認してください。

CLI からもインストールできます。Orca は選択したバージョンのフィンガープリントと承認コマンドを表示します。

v0.1.0 をインストール済みの場合は、以下のコマンドで新しい ID をインストールしてください。Orca は別のプラグインとして扱います。古い項目を無効にすると、サイドバーの肉球アイコンを 1 つにできます。

```sh
orca plugin install yuipan0611.pawprint-git-graph
# 一覧への反映を待っている間は GitHub からインストール
orca plugin install yuipan0611/pawprint-git-graph@v0.1.1
```

## 開き方と使い方

1. Orca でローカルの Git ワークスペースを選び、右サイドバーの肉球アイコンから **Pawprint GitGraph** を開きます。`orca plugin open yuipan0611.pawprint-git-graph --panel gitgraph` でも開けます。
2. 「ブランチ」で表示範囲を変えます。「自動」は現在のブランチと上流を表示します。「すべてのブランチ」にはローカルブランチ、リモート追跡ブランチ、タグが含まれます。参照を個別に選ぶこともできます。「現在のコミットを表示」でチェックアウト中のコミットに移動します。
3. コミットを選ぶとメッセージと変更ファイルが表示されます。マージコミットの変更は最初の親を基準にします。肉球を選ぶとブランチが強調されます。「古いコミットを読み込む」で次のページを下に追加します。
4. **Fetch（フェッチ）** は登録済みのリモートから履歴を取得します。**Pull（プル）** は作業ツリーに変更がない場合に、早送りで更新します。**Push（プッシュ）** は Git のプッシュ先が追跡先と一致する場合に、そのブランチだけを更新します。「グラフを更新」は手元の Git 履歴を読み直します。ツールバーにマウスポインターを合わせるか、Tab でフォーカスすると説明を読めます。

表示言語は Orca に従います。著者名、参照、コミットメッセージ、ファイル名は Git の内容を表示します。

### 開発版でのワークスペース操作

コミットを選び、**このコミットからブランチを作成** を押してワークスペース名を入力します。Orca はこのコミットから新しいワークツリーを作成して開きます。現在のワークツリーの未コミットの変更はそのまま残ります。同じプロジェクトの別のワークスペースでそのコミットのローカルブランチがチェックアウト済みの場合は、ブランチ名の横にある **ワークスペースを開く** を押します。

この操作には Orca の `workspace:create` と `workspace:write` の権限が必要です。Orca はワークスペース名とプロジェクト設定に基づいて新しいブランチ名を決めます。

## ライトモードと肉球のデザイン

![ライトモードの Pawprint GitGraph。マージコミットと変更された 2 つのファイルを表示](docs/research/pawprint-gitgraph/light-mode.webp)

上のダークモードのデモと同じ Field Notes のマージを、模擬 Orca ホストとプラグインパネルを使って Chromium で撮影しました。

### 初期の毛柄とブランチのデザイン

初期案では、茶トラ、サバトラ、黒猫、白猫、ハチワレ、三毛の 6 種類の毛柄でブランチを区別しています。図の下半分は、離れたブランチで同じ毛柄を使う例です。

![6 種類の肉球の毛柄の原案と 8 本のブランチを描いた Git グラフ](docs/design/pawprint-gitgraph/cat-paw-coat-study.webp)

![まっすぐなブランチとゆるい曲線のブランチを比較した初期案](docs/design/pawprint-gitgraph/branch-shape-study.webp)

[白、紙色、ダークの背景で描いた 6 種類の毛柄の比較](docs/design/pawprint-gitgraph/coat-review.webp) · [Pawprint Board の元のデザイン資料](https://github.com/yuipan0611/pawprint-board/tree/af4090fc6366b6b911e72847d95b7da1c031020a/docs/design/pawprint-board)

[ソースとライセンス](NOTICE.md) · [検証記録](docs/research/pawprint-gitgraph/README.md) · [問題を報告](https://github.com/yuipan0611/pawprint-git-graph/issues)
