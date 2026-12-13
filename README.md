# Pawprint GitGraph

![Pawprint GitGraph exploring branches and merge details in the Orca sidebar](assets/merge-demo.webp)

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Pawprint GitGraph draws the selected Orca workspace’s Git history as cat paws with rounded branches. It runs in the right sidebar and works with a local Git repository, including a linked Git worktree.

## Demo

Pick a cat paw to highlight its branch. Then select “Merge the illustration notes” to read the commit message and see the two files it added.

![Pawprint GitGraph showing an example merge and its changed files](docs/research/pawprint-gitgraph/branch-and-merge-demo.gif)

Recorded with the plugin panel in Chromium using the public Field Notes example and a simulated Orca host.

## Install

1. Use Orca 1.4.306 or later with Git available on the computer running Orca.
2. In Orca, open **Settings → Plugins** and search the **Orca Community Plugins** marketplace for **Pawprint GitGraph**. Choose the entry by `yuipan0611`. If the listing is still being indexed, use **Install from Git URL** and paste the [v0.1.1 release URL](https://github.com/yuipan0611/pawprint-git-graph/releases/tag/v0.1.1).
3. Review the approval prompt. The plugin uses an isolated panel and a trusted Node.js worker. Orca grants the worker `workspace:read` to identify the active workspace. The worker runs Git with your account’s access. Approve the prompt if you trust the publisher and these permissions.

CLI installation is also available. Orca prints an approval command with a fingerprint for the selected version.

If you installed v0.1.0, install the new ID below. Orca treats it as a separate plugin. You can disable the old entry to keep a single paw icon in the sidebar.

```sh
orca plugin install yuipan0611.pawprint-git-graph
# Install from GitHub until the marketplace listing appears
orca plugin install yuipan0611/pawprint-git-graph@v0.1.1
```

## Open and use

1. Select a local Git workspace in Orca. Open **Pawprint GitGraph** using the paw icon in the right sidebar, or run `orca plugin open yuipan0611.pawprint-git-graph --panel gitgraph`.
2. **Branches** changes the history in view. **Auto** follows the current branch and its upstream, **All branches** includes local branches, remote-tracking branches and tags, and you can select a specific reference. **Locate current commit** scrolls to your checkout.
3. Pick a commit to see its message and changed paths. A merge shows changes relative to its first parent. Pick a paw to highlight its branch. **Load earlier commits** adds the next page below the newest commits.
4. **Fetch** updates records from the configured remotes. **Pull** updates the checked-out branch only by fast-forward and requires a clean worktree. **Push** updates only the tracked remote branch when it matches Git’s configured push destination. **Refresh graph** rereads local Git history. Hover or use Tab to read any toolbar action’s help.

The panel uses Orca’s UI language and shows authors, refs, commit messages and file names as Git reports them.

### Workspace actions in development builds

Select a commit and choose **Create branch from this commit**. Enter a workspace name and Orca opens a new worktree at that commit. The current worktree keeps its uncommitted changes. When a local branch at the selected commit is already checked out in another workspace of the same project, choose **Open workspace** next to its name.

These actions use Orca's `workspace:create` and `workspace:write` permissions. Orca names the new branch using the workspace name and the project settings.

## Light mode and cat-paw designs

![Pawprint GitGraph in light mode with a branch merge selected and its two changed files visible](docs/research/pawprint-gitgraph/light-mode.webp)

The light-mode preview shows the same Field Notes merge example as the dark demo above, using the plugin panel and a simulated Orca host in Chromium.

### Early coat and branch studies

The original palette uses ginger tabby, gray tabby, black, white, tuxedo, and calico coats to distinguish branches. The lower half shows how coats can be reused on branches further apart.

![Original palette study showing six named cat-paw coats and an eight-branch Git graph](docs/design/pawprint-gitgraph/cat-paw-coat-study.webp)

![Early comparison of straight and gently curved cat-paw branches](docs/design/pawprint-gitgraph/branch-shape-study.webp)

[Six-coat rendering review on white, paper, and dark backgrounds](docs/design/pawprint-gitgraph/coat-review.webp) · [Original Pawprint Board design archive](https://github.com/yuipan0611/pawprint-board/tree/af4090fc6366b6b911e72847d95b7da1c031020a/docs/design/pawprint-board)

[Source and license](NOTICE.md) · [Verification](docs/research/pawprint-gitgraph/README.md) · [Report an issue](https://github.com/yuipan0611/pawprint-git-graph/issues)
