import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import type { ActionStatus, GitCommit, GitCommitDetail, GitControls, GitWorkspace, RemoteAction } from '../editor/protocol'
import { remoteAction } from './git'
import * as worker from './main'

function git(cwd: string, ...args: string[]): string {
  return String(execFileSync('git', [
    '-c', 'user.name=Demo Author', '-c', 'user.email=demo@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args
  ], { cwd })).trim()
}

function hasCode(code: string) {
  return (error: unknown) => (error as { code?: string }).code === code
}

function fixture() {
  const root = mkdtempSync(tmpdir() + '/pawprint-gitgraph-')
  const repo = root + '/work'
  const peer = root + '/peer'
  const bare = root + '/demo.git'
  const empty = root + '/empty'
  const plain = root + '/plain'
  for (const path of [repo, empty, plain]) mkdirSync(path)
  git(repo, 'init', '-q', '-b', 'main')
  git(empty, 'init', '-q', '-b', 'main')
  writeFileSync(repo + '/README.md', 'Example\n')
  git(repo, 'add', 'README.md')
  git(repo, 'commit', '-qm', 'Start demo')
  git(repo, 'switch', '-qc', 'story/colour')
  writeFileSync(repo + '/色票.txt', 'Coral\n')
  git(repo, 'add', '色票.txt')
  git(repo, 'commit', '-qm', 'Add 色票')
  git(repo, 'switch', '-q', 'main')
  git(repo, 'commit', '-qm', 'Write demo notes', '--allow-empty')
  git(repo, 'merge', '-q', '--no-ff', '-m', 'Merge the colour story', '-m', 'Keep the original 名稱.', 'story/colour')
  git(repo, 'tag', '-a', 'demo,1', '-m', 'Demo milestone')

  function setupRemote() {
    git(root, 'clone', '-q', '--bare', repo, bare)
    git(repo, 'remote', 'add', 'origin', bare)
    git(repo, 'fetch', '-q', 'origin')
    git(repo, 'branch', '--set-upstream-to=origin/main', 'main')
    git(root, 'clone', '-q', bare, peer)
  }

  return { root, repo, empty, plain, peer, bare, setupRemote, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

type Worktree = { id: string; path: string; name: string; branch: string; projectId: string; hostId: string }

function targetHost(repo: string, id = 'demo', peers: Worktree[] = []) {
  const row = { id, kind: 'worktree', path: repo, name: 'Demo', branch: 'main', hostId: 'local', projectId: 'demo-project' }
  return mockHost({
    results: {
      'workspace.readContext': { workspaceId: id, displayName: row.name, branch: row.branch, terminals: [] },
      'workspace.list': { workspaces: [row, ...peers.map(peer => ({ ...peer, kind: 'worktree' }))], truncated: false }
    }
  })
}

async function open(repo: string, id = 'demo') {
  const running = await mountWorker(worker, { host: targetHost(repo, id) })
  const response = await running.request('git.workspace') as { workspace: GitWorkspace }
  const workspaceKey = response.workspace.key
  const controls = () => running.request('git.controls', { workspaceKey }) as Promise<GitControls>
  const run = async (action: RemoteAction): Promise<ActionStatus> => {
    const { target, headHash } = await controls()
    const response = await running.request('git.action', { workspaceKey, target, headHash, action }) as { status: ActionStatus }
    return response.status
  }
  return { running, workspaceKey, controls, run }
}

test('reads the selected worktree, merge history in pages, original refs and first-parent changes', async () => {
  const fixtureRepo = fixture()
  try {
    const { repo, root } = fixtureRepo
    const nested = root + '/linked'
    git(repo, 'worktree', 'add', '-qb', 'review', nested)
    git(nested, 'commit', '-qm', 'Linked workspace only', '--allow-empty')
    const { running, workspaceKey } = await open(nested)
    const history = (skip: number, version?: string) => running.request('git.history', {
      workspaceKey, skip, limit: 1, version
    }) as Promise<{ commits: GitCommit[]; hasMore: boolean; version: string }>
    const newest = await history(0)
    assert.equal(newest.commits[0].subject, 'Linked workspace only')
    assert.ok(newest.commits[0].refs.includes('HEAD'))
    assert.ok(newest.hasMore)
    assert.ok(!JSON.stringify(newest).includes(root))
    const merge = (await history(1, newest.version)).commits[0]
    assert.equal(merge.parents.length, 2)
    assert.ok(merge.refs.includes('refs/tags/demo,1'))
    const detail = await running.request('git.commit', { workspaceKey, hash: merge.hash }) as GitCommitDetail
    assert.equal(detail.body.trimEnd(), 'Merge the colour story\n\nKeep the original 名稱.')
    assert.deepEqual(detail.files, [{ status: 'A', path: '色票.txt' }])
    await assert.rejects(running.request('git.commit', { workspaceKey, hash: '--all' }))
    git(nested, 'commit', '-qm', 'New tip', '--allow-empty')
    await assert.rejects(history(1, newest.version), hasCode('conflict'))
  } finally {
    fixtureRepo.cleanup()
  }
})

test('opens empty repositories and rejects a plain folder without falling back to another repo', async () => {
  const fixtureRepo = fixture()
  try {
    const { empty, plain } = fixtureRepo
    const { running, workspaceKey, controls, run } = await open(empty)
    assert.ok(!Object.hasOwn(await controls(), 'upstream'))
    const history = await running.request('git.history', { workspaceKey }) as { commits: GitCommit[] }
    assert.equal(history.commits.length, 0)
    assert.equal(await run('fetch'), 'noRemote')
    const notGit = await mountWorker(worker, { host: targetHost(plain) })
    await assert.rejects(notGit.request('git.workspace'), hasCode('not_git'))
  } finally {
    fixtureRepo.cleanup()
  }
})

test('rejects stale workspace keys for all remote actions and checks focus again before Git writes', async () => {
  const fixtureRepo = fixture()
  try {
    fixtureRepo.setupRemote()
    const { repo, empty, peer } = fixtureRepo
    git(peer, 'commit', '-qm', 'Incoming', '--allow-empty')
    git(peer, 'push', '-q', 'origin', 'main')
    const first = await open(repo)
    const second = await open(empty, 'next')
    const { target, headHash } = await first.controls()
    const previous = git(repo, 'rev-parse', 'origin/main')
    for (const action of ['fetch', 'pull', 'push'] as const) {
      await assert.rejects(second.running.request('git.action', {
        workspaceKey: first.workspaceKey, action, target, headHash
      }), hasCode('workspace_changed'))
    }
    assert.equal(await remoteAction(repo, 'fetch', target, headHash, async () => false), 'moved')
    assert.equal(git(repo, 'rev-parse', 'origin/main'), previous)
    assert.equal(git(repo, 'rev-parse', 'HEAD'), headHash)
  } finally {
    fixtureRepo.cleanup()
  }
})

test('creates a branch and worktree at the chosen commit through Orca with a dirty source worktree', async () => {
  const fixtureRepo = fixture()
  try {
    const { repo } = fixtureRepo
    const head = git(repo, 'rev-parse', 'HEAD')
    const hash = git(repo, 'rev-parse', 'HEAD^')
    const host = targetHost(repo)
    host.respond('workspace.create', { workspaceId: 'created' })
    const running = await mountWorker(worker, { host })
    const { workspace } = await running.request('git.workspace') as { workspace: GitWorkspace }
    writeFileSync(repo + '/draft.txt', 'Keep this local')
    assert.deepEqual(await running.request('git.createBranch', { workspaceKey: workspace.key, hash, name: 'Demo' }), { status: 'nameTaken' })
    await assert.rejects(running.request('git.createBranch', { workspaceKey: workspace.key, hash: '--all', name: 'Test notes' }), hasCode('invalid_params'))
    await assert.rejects(running.request('git.createBranch', { workspaceKey: workspace.key, hash: '0'.repeat(40), name: 'Test notes' }))
    assert.deepEqual(host.callsOf('workspace.create'), [])

    assert.deepEqual(await running.request('git.createBranch', { workspaceKey: workspace.key, hash, name: 'Test notes' }), { status: 'done', workspaceId: 'created' })
    assert.deepEqual(host.callsOf('workspace.create'), [{
      projectId: 'demo-project', hostId: 'local', name: 'Test notes', baseBranch: hash, setup: 'skip', open: true
    }])
    assert.equal(git(repo, 'rev-parse', 'HEAD'), head)
    assert.equal(git(repo, 'status', '--porcelain'), '?? draft.txt')
  } finally {
    fixtureRepo.cleanup()
  }
})

test('opens a matching local worktree only in the same project and rechecks its branch', async () => {
  const fixtureRepo = fixture()
  try {
    const { repo, root } = fixtureRepo
    const linked = root + '/linked'
    git(repo, 'worktree', 'add', '-q', linked, 'story/colour')
    const peer = { id: 'linked', path: linked, name: 'Colour', branch: 'story/colour', projectId: 'demo-project', hostId: 'local' }
    const host = targetHost(repo, 'demo', [
      peer,
      { ...peer, id: 'other-project', branch: 'main', projectId: 'other-project' },
      { ...peer, id: 'remote', hostId: 'ssh:other', branch: 'remote' }
    ])
    host.respond('workspace.open', { opened: true })
    const running = await mountWorker(worker, { host })
    const { workspace } = await running.request('git.workspace') as { workspace: GitWorkspace }
    const controls = await running.request('git.controls', { workspaceKey: workspace.key }) as GitControls
    assert.deepEqual(controls.workspaceActions?.openBranches, ['story/colour'])
    const open = (branch: string) => running.request('git.openWorkspace', { workspaceKey: workspace.key, branch })
    assert.deepEqual(await open('remote'), { status: 'gone' })
    assert.deepEqual(await open('main'), { status: 'gone' })
    assert.deepEqual(await open('story/colour'), { status: 'done' })
    assert.deepEqual(host.callsOf('workspace.open'), [{ workspaceId: 'linked' }])

    git(linked, 'switch', '-qc', 'new-branch')
    assert.deepEqual(await open('story/colour'), { status: 'gone' })
    assert.equal(host.callsOf('workspace.open').length, 1)
  } finally {
    fixtureRepo.cleanup()
  }
})

test('Fetch, clean fast-forward Pull and single-branch Push work against a local bare remote', async () => {
  const fixtureRepo = fixture()
  try {
    fixtureRepo.setupRemote()
    const { repo, peer, bare } = fixtureRepo
    git(peer, 'commit', '-qm', 'Incoming', '--allow-empty')
    git(peer, 'push', '-q', 'origin', 'main')
    const { run } = await open(repo)
    const original = git(repo, 'rev-parse', 'HEAD')
    assert.equal(await run('fetch'), 'done')
    assert.equal(git(repo, 'rev-parse', 'HEAD'), original)
    assert.equal(git(repo, 'rev-parse', 'origin/main'), git(peer, 'rev-parse', 'HEAD'))
    writeFileSync(repo + '/draft.txt', 'Local draft')
    assert.equal(await run('pull'), 'dirty')
    assert.equal(git(repo, 'rev-parse', 'HEAD'), original)
    rmSync(repo + '/draft.txt')
    assert.equal(await run('pull'), 'done')
    assert.equal(await run('pull'), 'unchanged')
    git(repo, 'commit', '-qm', 'Outgoing', '--allow-empty')
    assert.equal(await run('push'), 'done')
    assert.equal(git(bare, 'rev-parse', 'main'), git(repo, 'rev-parse', 'HEAD'))
    assert.equal(await run('push'), 'unchanged')

    git(peer, 'pull', '-q', '--ff-only')
    git(peer, 'commit', '-qm', 'New remote change', '--allow-empty')
    git(peer, 'push', '-q', 'origin', 'main')
    git(repo, 'commit', '-qm', 'Different local change', '--allow-empty')
    const diverged = git(repo, 'rev-parse', 'HEAD')
    assert.equal(await run('pull'), 'diverged')
    assert.equal(await run('push'), 'diverged')
    assert.equal(git(repo, 'rev-parse', 'HEAD'), diverged)
    assert.equal(git(bare, 'rev-parse', 'main'), git(peer, 'rev-parse', 'HEAD'))
  } finally {
    fixtureRepo.cleanup()
  }
})

test('Push refuses a fork, a review ref and a stale tip', async () => {
  const fixtureRepo = fixture()
  try {
    fixtureRepo.setupRemote()
    const { repo, bare, root } = fixtureRepo
    const fork = root + '/fork.git'
    git(root, 'clone', '-q', '--bare', repo, fork)
    git(repo, 'remote', 'add', 'fork', fork)
    git(repo, 'fetch', '-q', 'fork')
    git(repo, 'config', 'push.default', 'simple')
    const { running, controls, run, workspaceKey } = await open(repo)
    const { headHash, target } = await controls()
    git(repo, 'commit', '-qm', 'Only in this workspace', '--allow-empty')
    assert.deepEqual(await running.request('git.action', { workspaceKey, action: 'push', headHash, target }), { status: 'moved' })
    git(repo, 'config', 'branch.main.pushRemote', 'fork')
    assert.equal(await run('push'), 'pushMismatch')
    git(repo, 'config', '--unset', 'branch.main.pushRemote')
    git(repo, 'config', 'remote.origin.push', 'HEAD:refs/for/main')
    assert.equal(await run('push'), 'pushMismatch')
    assert.equal(git(bare, 'rev-parse', 'main'), headHash)
    assert.equal(git(fork, 'rev-parse', 'main'), headHash)
    assert.equal(git(bare, 'for-each-ref', 'refs/for'), '')
  } finally {
    fixtureRepo.cleanup()
  }
})

test('long commit messages page without dropping whitespace or splitting emoji', async () => {
  const fixtureRepo = fixture()
  try {
    const subject = 'Long message\n\n'
    const body = subject + '文'.repeat(23_999 - subject.length) + '🐾\n' + 'end  \n'
    const message = fixtureRepo.root + '/message'
    writeFileSync(message, body)
    git(fixtureRepo.repo, 'commit', '-q', '--allow-empty', '--cleanup=verbatim', '-F', message)
    const hash = git(fixtureRepo.repo, 'rev-parse', 'HEAD')
    const { running, workspaceKey } = await open(fixtureRepo.repo)
    const first = await running.request('git.commit', { workspaceKey, hash }) as GitCommitDetail
    const next = await running.request('git.commit', { workspaceKey, hash, bodyOffset: first.body.length }) as GitCommitDetail
    assert.ok(first.body.endsWith('🐾'))
    assert.equal(first.body + next.body, body)
  } finally {
    fixtureRepo.cleanup()
  }
})
