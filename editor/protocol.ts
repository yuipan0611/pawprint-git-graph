export type GitWorkspace = { key: string; name: string }

export type GitCommit = {
  hash: string
  parents: string[]
  refs: string[]
  subject: string
  author: string
  time: number
}

export type GitFileChange = {
  status: 'A' | 'C' | 'D' | 'M' | 'R' | 'T' | 'U' | 'X'
  path: string
  from?: string
}

export type GitCommitDetail = {
  hash: string
  body: string
  bodyLength: number
  files: GitFileChange[]
  filesTotal: number
}

export type WorkspaceActionStatus = 'done' | 'nameTaken' | 'gone'

export type RemoteAction = 'fetch' | 'pull' | 'push'
export type GitTarget = { branch: string; remote: string; mergeRef: string }
export type GitControls = {
  refs: string[]
  head: string
  target: GitTarget
  headHash: string
  upstream?: string
  workspaceActions?: { openBranches: string[] }
}
export type ActionStatus = 'done' | 'unchanged' | 'noRemote' | 'noUpstream' | 'pushMismatch' | 'dirty' | 'moved' | 'diverged' | 'busy' | 'failed'

declare module 'orca' {
  interface PluginRequests {
    'git.workspace': { output: { workspace: GitWorkspace | null } }
    'git.controls': { input: { workspaceKey: string }; output: GitControls }
    'git.action': {
      input: { workspaceKey: string; action: RemoteAction; target: GitTarget; headHash: string }
      output: { status: ActionStatus }
    }
    'git.createBranch': {
      input: { workspaceKey: string; hash: string; name: string }
      output: { status: 'done'; workspaceId: string } | { status: 'nameTaken' }
    }
    'git.openWorkspace': {
      input: { workspaceKey: string; branch: string }
      output: { status: 'done' | 'gone' }
    }
    'git.history': {
      input: { workspaceKey: string; skip?: number; limit?: number; version?: string; scope?: string }
      output: { commits: GitCommit[]; hasMore: boolean; version: string }
    }
    'git.commit': {
      input: { workspaceKey: string; hash: string; bodyOffset?: number; fileOffset?: number }
      output: GitCommitDetail
    }
  }
}
