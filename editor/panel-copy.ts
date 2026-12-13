import { graphLocale, type Locale } from './git-copy'
import type { GitFileChange } from './protocol'

type Help = [name: string, description: string]
type Labels = {
  history: string; loading: string; noWorkspace: string; workspaceMissing: string
  workspaceChanged: string; notGit: string; remote: string; empty: string; unavailable: string
  consent: string; historyError: string; conflict: string; noMessage: string
  details: string; detailLoading: string; detailError: string; latest: string; commit: string
  merge: string; merged: string; firstParent: string
  more: Help; clear: Help; openCommit: Help
  createBranch: Help; openWorkspace: Help; worktreeName: Help; confirmCreate: Help; cancelCreate: Help
  branchBase: string; branchCreated: string; workspaceOpened: string; branchNameTaken: string
  branchNameInvalid: string; workspaceGone: string; workspaceActionConsent: string; workspaceActionError: string
  files: (count: number) => string
  fileStatus: Record<GitFileChange['status'], string>
  coats: [string, string, string, string, string, string]
}

const labels: Record<Locale, Labels> = {
  en: {
    history: 'Git history', loading: 'Reading Git history…', noWorkspace: 'Select a Git workspace in Orca.',
    workspaceMissing: 'Orca could not find the selected workspace. Select it again, then refresh.',
    workspaceChanged: 'The active workspace changed. Check the workspace and try again.',
    notGit: 'This workspace is not a Git repository. Open a repository root in Orca.',
    remote: 'This workspace runs on another host. Open a workspace on this computer.',
    empty: 'There are no commits in this view yet.', unavailable: 'Git is unavailable. Install Git or check that Orca can run it.',
    consent: 'Pawprint GitGraph needs permission to read your workspaces.',
    historyError: 'Could not read Git history. Check the repository and refresh.',
    conflict: 'Git history changed. Refresh the graph before loading more commits.',
    noMessage: '(no message)', details: 'Commit details', detailLoading: 'Reading commit…',
    detailError: 'Could not read the commit message or changed files.', latest: 'Latest commit',
    commit: 'Commit', merge: 'merge', merged: 'Merged branch', firstParent: 'Changes are relative to the first parent of the merge.',
    more: ['Load earlier commits', 'Show the next page of older commits.'],
    clear: ['Clear selection', 'Close the commit details and clear the branch highlight.'],
    openCommit: ['Open commit details', 'Toggle the full commit message and changed files.'],
    createBranch: ['Create branch from this commit', 'Create and open a new Orca worktree at this commit.'],
    openWorkspace: ['Open workspace', 'Open the Orca worktree already checked out on this branch.'],
    worktreeName: ['Workspace name', 'Orca uses this name and the project settings to name the branch.'],
    confirmCreate: ['Create branch', 'Create the new worktree from the commit shown above.'],
    cancelCreate: ['Cancel', 'Close the form.'],
    branchBase: 'Start from commit', branchCreated: 'Branch and workspace created.', workspaceOpened: 'Workspace opened.',
    branchNameTaken: 'That workspace name is already in use in this project.',
    branchNameInvalid: 'Enter a workspace name.',
    workspaceGone: 'This branch’s workspace has changed or been removed. Refresh and try again.',
    workspaceActionConsent: 'Approve the workspace permissions in Orca Settings → Plugins.',
    workspaceActionError: 'Orca could not complete the action. Check the workspace list before trying again.',
    files: count => `${count} changed ${count === 1 ? 'file' : 'files'}`,
    fileStatus: { A: 'Added', C: 'Copied', D: 'Deleted', M: 'Modified', R: 'Renamed', T: 'Type changed', U: 'Unmerged', X: 'Changed' },
    coats: ['Ginger tabby', 'Gray tabby', 'Black', 'White', 'Tuxedo', 'Calico']
  },
  'zh-Hant': {
    history: 'Git 提交紀錄', loading: '正在讀取 Git 紀錄…', noWorkspace: '請在 Orca 選取一個 Git 工作區。',
    workspaceMissing: 'Orca 找不到選取的工作區。請再選取一次，然後重新整理。',
    workspaceChanged: '目前的工作區已切換。請確認工作區後再試。',
    notGit: '這個工作區不是 Git 儲存庫。請在 Orca 開啟儲存庫的根目錄。',
    remote: '這個工作區在另一台主機上。請開啟這台電腦上的工作區。',
    empty: '這個檢視還沒有提交紀錄。', unavailable: '無法執行 Git。請安裝 Git，或確認 Orca 可以執行 Git。',
    consent: 'Pawprint GitGraph 需要讀取工作區的權限。',
    historyError: '無法讀取 Git 紀錄。請檢查儲存庫後重新整理。',
    conflict: 'Git 紀錄已變動。請先重新整理圖表，再載入較早的提交。',
    noMessage: '（沒有提交訊息）', details: '提交詳情', detailLoading: '正在讀取提交…',
    detailError: '無法讀取這筆提交的訊息或檔案變更。', latest: '最新提交',
    commit: '提交', merge: '合併', merged: '已合併的分支', firstParent: '檔案變更以合併提交的第一個父提交為比較基準。',
    more: ['載入較早的提交', '顯示下一頁較早的提交紀錄。'],
    clear: ['取消選取', '關閉提交詳情並取消標示分支。'],
    openCommit: ['開啟提交詳情', '展開或收起完整的提交訊息與變更檔案。'],
    createBranch: ['從這筆提交建立分支', '以這筆提交為起點，建立並開啟新的 Orca 工作樹。'],
    openWorkspace: ['開啟工作區', '開啟已取出這個分支的 Orca 工作樹。'],
    worktreeName: ['工作區名稱', 'Orca 依這個名稱和專案設定產生分支名稱。'],
    confirmCreate: ['建立分支', '從上方顯示的提交建立新工作樹。'],
    cancelCreate: ['取消', '關閉表單。'],
    branchBase: '起始提交', branchCreated: '已建立分支和工作區。', workspaceOpened: '已開啟工作區。',
    branchNameTaken: '這個專案已有同名的工作區。',
    branchNameInvalid: '請輸入工作區名稱。',
    workspaceGone: '這個分支的工作區已變更或移除。請重新整理後再試。',
    workspaceActionConsent: '請到 Orca 的「設定 → 外掛」核准工作區權限。',
    workspaceActionError: 'Orca 未能完成操作。請先查看工作區清單，再試一次。',
    files: count => `${count} 個變更檔案`,
    fileStatus: { A: '新增', C: '複製', D: '刪除', M: '修改', R: '重新命名', T: '類型變更', U: '未合併', X: '變更' },
    coats: ['橘虎斑', '灰虎斑', '黑貓', '白貓', '賓士貓', '三花貓']
  },
  'zh-Hans': {
    history: 'Git 提交记录', loading: '正在读取 Git 记录…', noWorkspace: '请在 Orca 中选择一个 Git 工作区。',
    workspaceMissing: 'Orca 找不到选中的工作区。请重新选择后刷新。',
    workspaceChanged: '当前工作区已切换。请确认工作区后重试。',
    notGit: '此工作区不是 Git 仓库。请在 Orca 中打开仓库根目录。',
    remote: '此工作区运行在另一台主机上。请打开本机的工作区。',
    empty: '此视图中还没有提交记录。', unavailable: '无法运行 Git。请安装 Git，或确认 Orca 可以运行 Git。',
    consent: 'Pawprint GitGraph 需要读取工作区的权限。',
    historyError: '无法读取 Git 记录。请检查仓库后刷新。',
    conflict: 'Git 记录已更改。请先刷新图表，再加载更早的提交。',
    noMessage: '（无提交说明）', details: '提交详情', detailLoading: '正在读取提交…',
    detailError: '无法读取此提交的说明或文件更改。', latest: '最新提交',
    commit: '提交', merge: '合并', merged: '已合并的分支', firstParent: '文件更改以合并提交的第一个父提交为比较基准。',
    more: ['加载更早的提交', '显示下一页更早的提交记录。'],
    clear: ['取消选择', '关闭提交详情并取消分支高亮。'],
    openCommit: ['打开提交详情', '展开或收起完整的提交说明与更改文件。'],
    createBranch: ['从此提交创建分支', '以此提交为起点，创建并打开新的 Orca 工作树。'],
    openWorkspace: ['打开工作区', '打开已经检出此分支的 Orca 工作树。'],
    worktreeName: ['工作区名称', 'Orca 根据这个名称和项目设置生成分支名称。'],
    confirmCreate: ['创建分支', '从上方显示的提交创建新工作树。'],
    cancelCreate: ['取消', '关闭表单。'],
    branchBase: '起始提交', branchCreated: '已创建分支和工作区。', workspaceOpened: '已打开工作区。',
    branchNameTaken: '此项目已有同名的工作区。',
    branchNameInvalid: '请输入工作区名称。',
    workspaceGone: '此分支的工作区已变更或移除。请刷新后重试。',
    workspaceActionConsent: '请在 Orca 的“设置 → 插件”中批准工作区权限。',
    workspaceActionError: 'Orca 未能完成操作。请先查看工作区列表，再试一次。',
    files: count => `${count} 个更改的文件`,
    fileStatus: { A: '新增', C: '复制', D: '删除', M: '修改', R: '重命名', T: '类型更改', U: '未合并', X: '更改' },
    coats: ['橘虎斑', '灰虎斑', '黑猫', '白猫', '奶牛猫', '三花猫']
  },
  ja: {
    history: 'Git 履歴', loading: 'Git 履歴を読み込み中…', noWorkspace: 'Orca で Git ワークスペースを選択してください。',
    workspaceMissing: 'Orca で選択したワークスペースが見つかりません。選び直して更新してください。',
    workspaceChanged: 'ワークスペースが切り替わりました。選択を確認してやり直してください。',
    notGit: 'このワークスペースは Git リポジトリではありません。Orca でリポジトリのルートを開いてください。',
    remote: 'このワークスペースは別のホストで動作しています。このコンピューター上のワークスペースを開いてください。',
    empty: 'この表示範囲にはコミットがまだありません。', unavailable: 'Git を実行できません。Git をインストールするか、Orca から実行できるか確認してください。',
    consent: 'Pawprint GitGraph にはワークスペースの読み取り権限が必要です。',
    historyError: 'Git 履歴を読み込めませんでした。リポジトリを確認して更新してください。',
    conflict: 'Git 履歴が更新されました。グラフを更新してから古いコミットを読み込んでください。',
    noMessage: '（メッセージなし）', details: 'コミットの詳細', detailLoading: 'コミットを読み込み中…',
    detailError: 'コミットメッセージか変更ファイルを読み込めませんでした。', latest: '最新コミット',
    commit: 'コミット', merge: 'マージ', merged: 'マージ済みブランチ', firstParent: 'マージコミットの最初の親との差分を表示しています。',
    more: ['古いコミットを読み込む', '次のページにある古いコミットを表示します。'],
    clear: ['選択を解除', 'コミットの詳細を閉じ、ブランチの強調表示を解除します。'],
    openCommit: ['コミットの詳細を開く', 'コミットメッセージの全文と変更ファイルの表示を切り替えます。'],
    createBranch: ['このコミットからブランチを作成', 'このコミットを起点に Orca のワークツリーを作成して開きます。'],
    openWorkspace: ['ワークスペースを開く', 'このブランチをチェックアウト済みの Orca ワークツリーを開きます。'],
    worktreeName: ['ワークスペース名', 'この名前とプロジェクトの設定に基づいて Orca がブランチ名を決めます。'],
    confirmCreate: ['ブランチを作成', '上に表示されたコミットから新しいワークツリーを作成します。'],
    cancelCreate: ['キャンセル', 'フォームを閉じます。'],
    branchBase: '起点のコミット', branchCreated: 'ブランチとワークスペースを作成しました。', workspaceOpened: 'ワークスペースを開きました。',
    branchNameTaken: 'このプロジェクトには同名のワークスペースがあります。',
    branchNameInvalid: 'ワークスペース名を入力してください。',
    workspaceGone: 'このブランチのワークスペースが変更または削除されました。更新してからやり直してください。',
    workspaceActionConsent: 'Orca の「設定 → プラグイン」でワークスペースの権限を承認してください。',
    workspaceActionError: 'Orca で操作を完了できませんでした。ワークスペース一覧を確認してからやり直してください。',
    files: count => `${count} 件の変更ファイル`,
    fileStatus: { A: '追加', C: 'コピー', D: '削除', M: '変更', R: '名前変更', T: '種類の変更', U: '未マージ', X: '変更' },
    coats: ['茶トラ', 'サバトラ', '黒猫', '白猫', 'ハチワレ', '三毛猫']
  }
}

export function panelCopy(tag = 'en'): Labels {
  return labels[graphLocale(tag)]
}
