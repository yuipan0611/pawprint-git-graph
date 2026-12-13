import { createHash } from 'node:crypto'
import type { OrcaWorkerApi } from 'orca/worker'
import type { GitTarget } from '../editor/protocol'
import '../editor/protocol'
import {
  currentBranch, gitControls, isCommitHash, MAX_LIMIT, readCommit, readHistory, remoteAction, requireCommit, requireGitWorktree
} from './git'

function failure(code: string, message: string): Error {
  return Object.assign(new Error(message), { code })
}

function wholeNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw failure('invalid_params', 'Invalid Git page.')
  }
  return value
}

function validTarget(value: unknown): value is GitTarget {
  if (typeof value !== 'object' || !value) return false
  const { branch, remote, mergeRef } = value as Partial<GitTarget>
  return typeof branch === 'string' && typeof remote === 'string' && typeof mergeRef === 'string'
}

export default function activate(orca: OrcaWorkerApi) {
  const context = () => orca.host.call('workspace.readContext')
  const creating = new Set<string>()

  async function resolveWorkspace(expected?: string) {
    const active = await context()
    if (!active?.workspaceId) {
      if (expected !== undefined) throw failure('workspace_changed', 'The focused workspace changed.')
      return null
    }
    const { workspaces } = await orca.host.call('workspace.list')
    const row = workspaces.find(workspace => workspace.id === active.workspaceId)
    if ((await context())?.workspaceId !== active.workspaceId) {
      throw failure('workspace_changed', 'The focused workspace changed.')
    }
    if (!row) throw failure('workspace_missing', 'Orca could not resolve the focused workspace.')
    if (row.hostId !== 'local' && !(row.kind === 'folder' && row.hostId === null)) {
      throw failure('remote_workspace', 'GitGraph runs in a local workspace.')
    }
    const key = createHash('sha256').update(JSON.stringify([row.id, row.path])).digest('hex')
    if (expected !== undefined && key !== expected) {
      throw failure('workspace_changed', 'The focused workspace changed.')
    }
    const name = active.displayName || row.name
    return {
      id: row.id, path: row.path, key,
      name: row.project && row.project !== name ? `${row.project} / ${name}` : name,
      projectId: row.kind === 'worktree' ? row.projectId : null,
      workspaces
    }
  }

  async function repository(key: unknown, signal?: AbortSignal) {
    if (typeof key !== 'string' || !/^[0-9a-f]{64}$/.test(key)) {
      throw failure('invalid_params', 'A workspace key is required.')
    }
    const workspace = await resolveWorkspace(key)
    if (!workspace) throw failure('workspace_changed', 'The focused workspace changed.')
    await requireGitWorktree(workspace.path, signal)
    return workspace
  }

  type Workspace = NonNullable<Awaited<ReturnType<typeof resolveWorkspace>>>

  function projectWorktrees(workspace: Workspace) {
    return workspace.workspaces.filter(row =>
      row.kind === 'worktree' && row.hostId === 'local' && row.projectId === workspace.projectId
    )
  }

  function openableBranches(workspace: Workspace) {
    const byBranch = new Map<string, Workspace['workspaces'][number] | null>()
    for (const row of projectWorktrees(workspace)) {
      if (row.branch) byBranch.set(row.branch, byBranch.has(row.branch) ? null : row)
    }
    return new Map([...byBranch].filter(([, row]) => row && row.id !== workspace.id))
  }

  async function requireFocus(id: string, signal: AbortSignal) {
    if ((await context())?.workspaceId !== id) throw failure('workspace_changed', 'The focused workspace changed.')
    signal.throwIfAborted()
  }

  orca.panels.handle('git.workspace', async (_input, request) => {
    const workspace = await resolveWorkspace()
    if (!workspace) return { workspace: null }
    await requireGitWorktree(workspace.path, request.signal)
    return { workspace: { key: workspace.key, name: workspace.name } }
  })

  orca.panels.handle('git.controls', async (input, request) => {
    const workspace = await repository(input?.workspaceKey, request.signal)
    const controls = await gitControls(workspace.path, request.signal)
    return workspace.projectId
      ? { ...controls, workspaceActions: { openBranches: [...openableBranches(workspace).keys()] } }
      : controls
  })

  orca.panels.handle('git.createBranch', async (input, request) => {
    const { hash, name } = input ?? {}
    const workspaceName = typeof name === 'string' ? name.trim() : ''
    if (!isCommitHash(hash) || !workspaceName || workspaceName.length > 100 || /[\x00-\x1f\x7f]/.test(workspaceName)) {
      throw failure('invalid_params', 'A full commit hash and a valid workspace name are required.')
    }
    const { signal } = request
    const workspace = await repository(input.workspaceKey, signal)
    const { id, path, projectId } = workspace
    if (!projectId) throw failure('workspace_missing', 'This workspace is not part of an Orca Git project.')
    if (projectWorktrees(workspace).some(row => row.name === workspaceName)) return { status: 'nameTaken' as const }
    if (creating.has(projectId)) throw failure('rate_limited', 'A workspace is already being created for this project.')
    creating.add(projectId)
    try {
      await requireCommit(path, hash, signal)
      await requireFocus(id, signal)
      const { workspaceId } = await orca.host.call('workspace.create', {
        projectId, hostId: 'local', name: workspaceName, baseBranch: hash, setup: 'skip', open: true
      }, { signal })
      return { status: 'done' as const, workspaceId }
    } finally {
      creating.delete(projectId)
    }
  })

  orca.panels.handle('git.openWorkspace', async (input, request) => {
    const { branch } = input ?? {}
    if (typeof branch !== 'string' || !branch) throw failure('invalid_params', 'A local branch is required.')
    const { signal } = request
    const workspace = await repository(input.workspaceKey, signal)
    const target = workspace.projectId && openableBranches(workspace).get(branch)
    if (!target || await currentBranch(target.path, signal).catch(() => '') !== `refs/heads/${branch}`) {
      return { status: 'gone' as const }
    }
    await requireFocus(workspace.id, signal)
    await orca.host.call('workspace.open', { workspaceId: target.id }, { signal })
    return { status: 'done' as const }
  })

  orca.panels.handle('git.action', async (input, request) => {
    const { action, target, headHash } = input ?? {}
    if (!['fetch', 'pull', 'push'].includes(action) || !validTarget(target) ||
        (headHash !== '' && !isCommitHash(headHash))) {
      throw failure('invalid_params', 'Invalid Git action.')
    }
    const { id, path } = await repository(input.workspaceKey, request.signal)
    const stillFocused = async () => (await context())?.workspaceId === id && !request.signal.aborted
    return { status: await remoteAction(path, action, target, headHash, stillFocused, request.signal) }
  })

  orca.panels.handle('git.history', async (input, request) => {
    const skip = wholeNumber(input?.skip, 0, 1_000_000, 0)
    const limit = wholeNumber(input?.limit, 1, MAX_LIMIT, 50)
    const version = input?.version
    if ((skip || version !== undefined) && (typeof version !== 'string' || !/^[0-9a-f]{64}$/.test(version))) {
      throw failure('invalid_params', 'A history version is required to load earlier commits.')
    }
    const { path } = await repository(input?.workspaceKey, request.signal)
    return readHistory(path, { skip, limit, version, scope: input?.scope ?? 'auto', signal: request.signal })
  })

  orca.panels.handle('git.commit', async (input, request) => {
    if (!isCommitHash(input?.hash)) throw failure('invalid_params', 'A full commit hash is required.')
    const bodyOffset = wholeNumber(input.bodyOffset, 0, 16 * 1024 * 1024, 0)
    const fileOffset = wholeNumber(input.fileOffset, 0, 16 * 1024 * 1024, 0)
    const { path } = await repository(input.workspaceKey, request.signal)
    return readCommit(path, input.hash, { bodyOffset, fileOffset, signal: request.signal })
  })
}
