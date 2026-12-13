// Reads Git in the selected workspace. Remote actions use argument arrays and its own upstream.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import type { GitCommit, GitCommitDetail, GitFileChange, GitControls, GitTarget, RemoteAction, ActionStatus } from '../editor/protocol'

const FORMAT = '%H%x00%P%x00%an%x00%at%x00%s'
export const MAX_LIMIT = 500
const DETAIL_PAGE_BYTES = 160_000
const BODY_PAGE = 24_000
const TIMEOUT_MS = 10_000
const repositoryEnvironment = [
  'GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_NAMESPACE', 'GIT_REPLACE_REF_BASE', 'GIT_GRAFT_FILE',
  'GIT_SHALLOW_FILE', 'GIT_QUARANTINE_PATH', 'GIT_CONFIG', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_PARAMETERS'
]

function historyChanged(): Error {
  return Object.assign(new Error('Git history changed. Reload before loading earlier commits.'), { code: 'conflict' })
}

async function historySnapshot(repoPath: string, signal: AbortSignal | undefined, revisions: string[]) {
  const read = (args: string[]) => runGit(repoPath, args, signal, 'Git could not read this repository.')
  const [refs, head, symbolic] = await Promise.all([
    read(['for-each-ref', '--sort=refname', '--format=%(refname)%09%(objectname)%09%(*objectname)%09%(symref)', 'refs/heads', 'refs/remotes', 'refs/tags', 'refs/replace']),
    read(['rev-parse', '--verify', 'HEAD']).then(value => value.trim(), () => ''),
    read(['symbolic-ref', '-q', 'HEAD']).then(value => value.trim(), () => '')
  ])
  const version = createHash('sha256').update(JSON.stringify([refs, head, symbolic, revisions])).digest('hex')
  return { refs, head, version }
}

function logArgs(skip: number, limit: number, revisions: string[]): string[] {
  return [
    '-c', 'log.showSignature=false',
    '-c', 'core.quotePath=false',
    'log', ...revisions, '-z', '--topo-order', '--no-decorate', '--no-color',
    `--format=${FORMAT}`, `--skip=${skip}`, `--max-count=${limit + 1}`
  ]
}

function refsByHash(rows: string, head: string): Map<string, string[]> {
  const refs = new Map<string, string[]>()
  if (head) refs.set(head, ['HEAD'])
  for (const row of rows.split('\n')) {
    const [ref, hash, peeled, symbolic] = row.split('\t')
    if (!hash || symbolic || ref.startsWith('refs/replace/')) continue
    const target = peeled || hash
    const names = refs.get(target) ?? []
    names.push(ref)
    refs.set(target, names)
  }
  return refs
}

function parseLog(output: string, refs: Map<string, string[]>): GitCommit[] {
  const commits: GitCommit[] = []
  const fields = output.split('\0')
  for (let index = 0; index + 4 < fields.length; index += 5) {
    const [hash, parents, author, time, subject] = fields.slice(index, index + 5)
    if (!isCommitHash(hash)) continue
    commits.push({ hash, parents: parents ? parents.split(' ') : [], refs: refs.get(hash) ?? [], author, time: Number(time) || 0, subject })
  }
  return commits
}

/** A full commit hash: SHA-1 or SHA-256. */
export function isCommitHash(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value)
}

/** `git diff-tree -z --name-status` output → changes. Renames and copies carry the old path. */
export function parseNameStatus(output: string): GitFileChange[] {
  const parts = output.split('\0')
  const files: GitFileChange[] = []
  for (let i = 0; i < parts.length; i++) {
    const token = parts[i]
    if (!/^[ACDMRTUX][0-9]*$/.test(token)) continue
    const status = token[0] as GitFileChange['status']
    if (status === 'R' || status === 'C') {
      const from = parts[i + 1]
      const path = parts[i + 2]
      if (from === undefined || path === undefined) break
      files.push({ status, path, from })
      i += 2
    } else {
      const path = parts[i + 1]
      if (path === undefined) break
      files.push({ status, path })
      i += 1
    }
  }
  return files
}

function runGit(repoPath: string, args: string[], signal: AbortSignal | undefined, failure: string, timeout = TIMEOUT_MS): Promise<string> {
  const env: Record<string, string | undefined> = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }
  for (const name of repositoryEnvironment) delete env[name]
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      args,
      {
        cwd: repoPath,
        signal,
        timeout,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
        env
      },
      (error, stdout, stderr) => {
        if (error) {
          const missing = (error as { code?: unknown }).code === 'ENOENT'
          const message = missing ? 'Git is not installed or not on PATH.' : failure
          const diverged = /not possible to fast-forward|non-fast-forward|\[rejected\].*fetch first/i.test(stderr + '\n' + stdout)
          reject(Object.assign(new Error(message), { code: missing ? 'unavailable' : 'action_failed', diverged }))
          return
        }
        resolve(String(stdout))
      }
    )
  })
}

export async function requireGitWorktree(path: string, signal?: AbortSignal): Promise<void> {
  try {
    const location = await runGit(path, ['rev-parse', '--is-inside-work-tree', '--show-prefix'], signal, 'Git repository unavailable.')
    if (location.replace(/\r\n/g, '\n') === 'true\n\n') return
  } catch (error) {
    if ((error as { code?: string }).code === 'unavailable' || signal?.aborted) throw error
  }
  // A plain folder inside someone else's checkout must never inherit that checkout's writes.
  throw Object.assign(new Error('The workspace is not a Git worktree root.'), { code: 'not_git' })
}

export async function requireCommit(path: string, hash: string, signal?: AbortSignal): Promise<void> {
  const resolved = await runGit(path, ['rev-parse', '--verify', '--end-of-options', `${hash}^{commit}`], signal, 'Git could not find that commit.')
  if (resolved.trim() !== hash) throw Object.assign(new Error('The selected object is not a commit.'), { code: 'invalid_params' })
}

export async function currentBranch(path: string, signal?: AbortSignal): Promise<string> {
  return (await runGit(path, ['symbolic-ref', '--quiet', 'HEAD'], signal, 'Git could not find the worktree branch.')).trim()
}

export async function readHistory(
  repoPath: string,
  options: { skip: number; limit: number; version?: string; scope?: string; signal?: AbortSignal }
): Promise<{ commits: GitCommit[]; hasMore: boolean; version: string }> {
  const { skip, limit, version, signal } = options
  const revisions = options.scope === undefined ? ['--branches'] : await scopedRevisions(repoPath, options.scope, signal)
  const before = await historySnapshot(repoPath, signal, revisions)
  if (version !== undefined && before.version !== version) throw historyChanged()
  const history = revisions.length
    ? await runGit(repoPath, [...logArgs(skip, limit, revisions), '--'], signal, 'Git could not read this repository.')
    : ''
  const after = await historySnapshot(repoPath, signal, revisions)
  if (after.version !== before.version) throw historyChanged()
  const commits = parseLog(history, refsByHash(before.refs, before.head))
  return { commits: commits.slice(0, limit), hasMore: commits.length > limit, version: before.version }
}

/**
 * One commit's message body and the files it changed. A merge is compared with its first parent,
 * the line it was merged into; the first commit is compared with an empty tree.
 */
export async function readCommit(
  repoPath: string,
  hash: string,
  options: { bodyOffset?: number; fileOffset?: number; signal?: AbortSignal } = {}
): Promise<GitCommitDetail> {
  if (!isCommitHash(hash)) throw Object.assign(new Error('hash must be a full commit hash'), { code: 'invalid_params' })
  const failure = 'Git could not read that commit.'
  const head = await runGit(
    repoPath,
    ['-c', 'log.showSignature=false', 'log', '-1', '--no-color', '--format=%P%x00%B', hash, '--'],
    options.signal,
    failure
  )
  const split = head.indexOf('\0')
  const parents = (split < 0 ? head : head.slice(0, split)).trim().split(' ').filter(Boolean)
  const body = split < 0 ? '' : head.slice(split + 1).replace(/\n$/, '')
  const diff = await runGit(
    repoPath,
    parents.length
      ? ['-c', 'core.quotePath=false', 'diff-tree', '-r', '-z', '-M', '--no-color', '--name-status', parents[0], hash]
      : ['-c', 'core.quotePath=false', 'diff-tree', '-r', '-z', '-M', '--no-color', '--name-status', '--no-commit-id', '--root', hash],
    options.signal,
    failure
  )
  const files = parseNameStatus(diff)
  const filePage: GitFileChange[] = []
  let size = 0
  for (let index = options.fileOffset ?? 0; index < files.length; index++) {
    size += JSON.stringify(files[index]).length * 4
    if (size > DETAIL_PAGE_BYTES && filePage.length) break
    filePage.push(files[index])
  }
  const start = options.bodyOffset ?? 0
  let end = start + BODY_PAGE
  const previous = body.charCodeAt(end - 1)
  if (previous >= 0xd800 && previous <= 0xdbff) end++
  return { hash, body: body.slice(start, end), bodyLength: body.length, files: filePage, filesTotal: files.length }
}

// The renderer supplies only a registered project ID and a selected ref. Resolve both the
// actual repository and the current upstream on this host before executing any operation.
export async function gitControls(path: string, signal?: AbortSignal): Promise<GitControls> {
  const read = (args: string[]) => runGit(path, args, signal, 'Could not read Git references.')
  const [rows, head, headHash] = await Promise.all([
    read(['for-each-ref', '--format=%(refname)%09%(upstream:remotename)%09%(upstream:remoteref)%09%(symref)%09%(upstream)', 'refs/heads', 'refs/remotes', 'refs/tags']),
    read(['symbolic-ref', '-q', 'HEAD']).then(s => s.trim(), () => ''),
    read(['rev-parse', '--verify', 'HEAD']).then(s => s.trim(), () => '')
  ])
  const refs = rows.trimEnd().split('\n').filter(Boolean).map(line => line.split('\t'))
  const current = refs.find(([ref]) => ref === head)
  return { refs: refs.filter(row => !row[3]).map(row => row[0]), head, headHash, ...(current?.[4] ? { upstream: current[4] } : {}),
    target: { branch: head, remote: current?.[1] || '', mergeRef: current?.[2] || '' } }
}

async function scopedRevisions(path: string, scope: string, signal?: AbortSignal): Promise<string[]> {
  const { refs, headHash } = await gitControls(path, signal)
  if (scope === 'all') return ['--branches', '--remotes', '--tags', ...(headHash ? [headHash] : [])]
  if (scope === 'current') return headHash ? [headHash] : []
  if (scope === 'auto') {
    if (!headHash) return []
    const upstream = await runGit(path, ['rev-parse', '--verify', '@{upstream}'], signal, '').catch(() => '')
    return [headHash, ...(upstream ? [upstream.trim()] : [])]
  }
  if (refs.includes(scope)) return [scope]
  throw Object.assign(new Error('The selected branch is unavailable.'), { code: 'invalid_params' })
}

const activeRepositories = new Set<string>()

export async function remoteAction(
  path: string, action: RemoteAction, expected: GitTarget, expectedHead: string,
  stillFocused: () => Promise<boolean>, signal?: AbortSignal
): Promise<ActionStatus> {
  if (activeRepositories.has(path)) return 'busy'
  activeRepositories.add(path)
  const git = (args: string[]) => runGit(path, args, signal, 'Git operation failed.', 55000)
  try {
    if (action === 'fetch') {
      if (!(await git(['remote'])).trim()) return 'noRemote'
      if (!(await stillFocused())) return 'moved'
      await git(['-c', 'fetch.prune=false', 'fetch', '--all', '--no-prune', '--no-recurse-submodules'])
      return 'done'
    }
    const { target, headHash, upstream } = await gitControls(path, signal)
    if (headHash !== expectedHead || target.branch !== expected.branch ||
        target.remote !== expected.remote || target.mergeRef !== expected.mergeRef) return 'moved'
    if (!headHash || !target.remote || target.remote === '.' || !target.mergeRef.startsWith('refs/heads/')) return 'noUpstream'
    if (action === 'pull') {
      if (await git(['status', '--porcelain', '--untracked-files=normal', '--ignore-submodules=none'])) return 'dirty'
      if (!(await stillFocused())) return 'moved'
      await git(['pull', '--ff-only', '--no-rebase', '--no-autostash', '--no-recurse-submodules', '--', target.remote, target.mergeRef])
      return (await git(['rev-parse', 'HEAD'])).trim() === headHash ? 'unchanged' : 'done'
    }
    // Ask Git which remote and tracking ref it would push this branch to. An explicit
    // refspec alone would bypass push.default=simple and fork/review destinations.
    const destination = await git(['for-each-ref', '--format=%(push:remotename)%09%(push)%09%(push:remoteref)', target.branch])
    const [pushRemote, pushTrackingRef, pushRef] = destination.trimEnd().split('\t')
    if (!upstream || pushRemote !== target.remote || pushTrackingRef !== upstream || (pushRef && pushRef !== target.mergeRef)) {
      return 'pushMismatch'
    }
    // Pin the approved destination and tip and restrict the write to this one branch.
    if (!(await stillFocused())) return 'moved'
    const result = await git(['-c', `remote.${target.remote}.mirror=false`, 'push', '--porcelain', '--no-force', '--no-follow-tags', '--recurse-submodules=no', '--', target.remote, headHash + ':' + target.mergeRef])
    return result.split('\n').some(line => line.startsWith('=\t')) ? 'unchanged' : 'done'
  } catch (error) {
    if ((error as { diverged?: boolean }).diverged) return 'diverged'
    // Raw Git errors may contain a credential-bearing remote URL or a private local path.
    return 'failed'
  } finally {
    activeRepositories.delete(path)
  }
}
