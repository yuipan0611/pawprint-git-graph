import { createHash } from 'node:crypto'
import type { OrcaWorkerApi } from 'orca/worker'
import type { GitTarget } from '../editor/protocol'
import '../editor/protocol'
import { gitControls, isCommitHash, MAX_LIMIT, readCommit, readHistory, remoteAction, requireGitWorktree } from './git'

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
    return { id: row.id, path: row.path, key, name: row.project && row.project !== name ? `${row.project} / ${name}` : name }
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

  orca.panels.handle('git.workspace', async (_input, request) => {
    const workspace = await resolveWorkspace()
    if (!workspace) return { workspace: null }
    await requireGitWorktree(workspace.path, request.signal)
    return { workspace: { key: workspace.key, name: workspace.name } }
  })

  orca.panels.handle('git.controls', async (input, request) =>
    gitControls((await repository(input?.workspaceKey, request.signal)).path, request.signal))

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
