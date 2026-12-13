import './protocol'
import type { GitCommit, GitCommitDetail, GitFileChange, GitControls, GitWorkspace, WorkspaceActionStatus } from './protocol'
import { gitCopy, type Tool } from './git-copy'
import { panelCopy } from './panel-copy'
import { commitRefs, refGroups, refBadge, attachRefHelp } from './git-refs'
import { createGitToolbar } from './git-toolbar'
import * as GG from './gitgraph'

export type GitPanel = {
  readonly element: HTMLElement
  show(): void
}

const PAGE = 50
/** From this many columns the graph drops the grain and pencil wobble and draws smaller dots. */
export const DENSE_COLUMNS = 6

const PAW_FILL = 'M-11 9C-15 5-16-6-10.5-11.5C-6-16 6-16 10.5-11.5C16-6 15 5 11 9L11 16L-11 16Z'
const PAW_LINE = 'M-11 9C-15 5-16-6-10.5-11.5C-6-16 6-16 10.5-11.5C16-6 15 5 11 9'
const PADS =
  '<ellipse cx="-8" cy="-5.5" rx="2.3" ry="2.9"/><ellipse cx="-3" cy="-9.6" rx="2.4" ry="3"/>' +
  '<ellipse cx="3" cy="-9.6" rx="2.4" ry="3"/><ellipse cx="8" cy="-5.5" rx="2.3" ry="2.9"/>' +
  '<path d="M0 -2.6C3.6 -2.6 6.4 1 6.2 3.6C6 6.4 2.6 6 0 6C-2.6 6 -6 6.4 -6.2 3.6C-6.4 1 -3.6 -2.6 0 -2.6Z"/>'

const DEFS =
  '<defs>' +
  '<filter id="pbg-pencil" x="-10%" y="-10%" width="120%" height="120%">' +
  '<feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="4" result="n"/>' +
  '<feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G"/></filter>' +
  '<filter id="pbg-grain" x="0" y="0" width="100%" height="100%">' +
  '<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="9" result="n"/>' +
  '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.16  0 0 0 0 0.12  0.9 0 0 0 -0.42" result="specks"/>' +
  '<feComposite in="specks" in2="SourceGraphic" operator="in" result="grain"/>' +
  '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="grain"/></feMerge></filter>' +
  '</defs>'

/**
 * The graph's SVG content: links, arms with their coats and markings, commit dots and paws.
 * `path` highlights one path and dims the rest; `row` marks one commit. A dense graph is drawn
 * flat: no grain, no pencil wobble, smaller dots. Coats and markings stay the same.
 */
export function graphMarkup(graph: GG.GitLayout, options: {
  path?: number; row?: number; dense?: boolean; copy?: ReturnType<typeof panelCopy>
} = {}): string {
  const { path: selectedPath, row: selectedRow, dense = false } = options
  const copy = options.copy ?? panelCopy()
  const dim = (pathIndex: number) => (selectedPath !== undefined && selectedPath !== pathIndex ? ' dim' : '')
  const grain = dense ? '' : ' filter="url(#pbg-grain)"'
  const pencil = dense ? '' : ' filter="url(#pbg-pencil)"'

  const parts: string[] = [DEFS, '<g class="links">']
  for (const link of graph.links) {
    const lit = selectedPath === undefined || link.paths.includes(selectedPath)
    parts.push(`<path class="link${lit ? '' : ' dim'}" d="${GG.linkPath(link, graph)}"/>`)
  }
  parts.push('</g><g class="arms">')
  for (const path of graph.paths) {
    const coat = GG.COATS[path.coat]
    const { top, bottom } = GG.armSpan(path, graph)
    const x = GG.colX(path.col) - GG.ARM_W / 2
    const rect = `x="${x}" y="${top}" width="${GG.ARM_W}" height="${bottom - top}" rx="${GG.ARM_W / 2}"`
    parts.push(`<g class="arm${dim(path.index)}" data-path="${path.index}" data-coat="${coat.id}" data-key="${escapeAttr(path.key)}">`)
    parts.push(`<clipPath id="pbg-clip-${path.index}"><rect ${rect}/></clipPath>`)
    parts.push(`<g clip-path="url(#pbg-clip-${path.index})"${grain}><rect ${rect} fill="${coat.base}"/>`)
    if (coat.id === 'tuxedo') {
      parts.push(`<ellipse cx="${GG.colX(path.col)}" cy="${top + 14}" rx="${GG.ARM_W * 0.8}" ry="20" fill="${coat.marks[0]}"/>`)
    }
    for (const { segment, top: segmentTop } of GG.armSegments(path, graph)) {
      for (const mark of GG.segmentMarks(path.coat, path.key, segment)) {
        const cx = round(GG.colX(path.col) + mark.x)
        const cy = round(segmentTop + mark.y)
        const turn = mark.angle ? ` transform="rotate(${mark.angle} ${cx} ${cy})"` : ''
        parts.push(
          mark.kind === 'stripe'
            ? `<rect data-seg="${segment}" x="${round(cx - mark.w / 2)}" y="${round(cy - mark.h / 2)}" width="${round(mark.w)}" height="${round(mark.h)}" rx="${round(mark.h / 2)}" fill="${mark.color}"${turn}/>`
            : `<ellipse data-seg="${segment}" cx="${cx}" cy="${cy}" rx="${round(mark.w / 2)}" ry="${round(mark.h / 2)}" fill="${mark.color}"${turn}/>`
        )
      }
    }
    parts.push(`</g><rect class="line"${pencil} ${rect}/></g>`)
  }
  parts.push('</g><g class="dots">')
  graph.cells.forEach((cell, row) => {
    const on = row === selectedRow ? ' on' : ''
    parts.push(`<circle class="dot${dim(cell.path)}${on}" data-row="${row}" cx="${GG.colX(cell.col)}" cy="${GG.rowY(row)}" r="${on ? 6 : dense ? 3.6 : 4.6}"/>`)
  })
  parts.push('</g><g class="paws">')
  for (const path of graph.paths) {
    const coat = GG.COATS[path.coat]
    const on = selectedPath === path.index
    parts.push(
      `<g class="paw${dim(path.index)}${on ? ' on' : ''}" data-path="${path.index}" transform="translate(${GG.colX(path.col)} ${GG.pawY(path.rows[0])})">` +
        `<path d="${PAW_FILL}" fill="${coat.paw}"${grain}/>` +
        `<path class="line" d="${PAW_LINE}"${pencil}/>` +
        `<g fill="${coat.pads}">${PADS}</g>` +
        (on ? '<circle class="ring" r="18.5"/>' : '') +
        `<title>${escapeText(path.name ?? copy.merged)} · ${escapeText(copy.coats[path.coat])}</title></g>`
    )
  }
  parts.push('</g>')
  return parts.join('')
}

export function createGitPanel(host: typeof orca): GitPanel {
  let started = false
  let workspace: GitWorkspace | null = null
  let workspaceEpoch = 0
  let observedId: string | undefined
  let reads = new AbortController()
  let commits: GitCommit[] = []
  let hasMore = false
  let version: string | undefined
  let needsReload = false
  let loading: 'workspace' | 'history' | 'more' | null = 'workspace'
  let problem: string | undefined
  /** The highlighted path's key. */
  let selected: string | undefined
  /** The picked commit's hash; without one the card shows the highlighted path's latest commit. */
  let picked: string | undefined
  let layout: GG.GitLayout | undefined
  /** Scroll the shown commit into view on the next render: set when the user picks something. */
  let reveal = false
  let request = 0
  const anchors = new Map<string, string>()
  const coats = new Map<string, number>()
  /** Commit details by project and hash, read once each. */
  const details = new Map<string, GitCommitDetail | 'loading' | 'failed'>()

  const element = el('section', 'gitpanel')
  const plugin = host.plugin
  const copy = gitCopy(host.locale)
  const labels = panelCopy(host.locale)
  const dateFormat = new Intl.DateTimeFormat(host.locale, { dateStyle: 'medium', timeStyle: 'short' })
  element.setAttribute('aria-label', labels.history)
  let scope = 'auto'
  let controls: GitControls | undefined
  let working = false
  let feedback = ''
  const toolbar = createGitToolbar(copy, perform)
  const header = el('header')
  const workspaceName = el('div', 'git-workspace')
  const targetLine = el('div', 'git-target')
  const resultLine = el('div', 'git-result')
  resultLine.setAttribute('role', 'status')
  header.append(workspaceName, targetLine)
  let branchHash: string | undefined
  const branchForm = el('form', 'git-create-branch')
  branchForm.hidden = true
  const branchLabel = el('label')
  branchLabel.textContent = labels.worktreeName[0]
  const branchBase = el('div', 'git-card-meta')
  const branchName = el('input')
  branchName.id = 'git-worktree-name'
  branchName.required = true
  branchName.maxLength = 100
  branchName.autocomplete = 'off'
  branchLabel.htmlFor = branchName.id
  const nameHelp = note(labels.worktreeName[1])
  nameHelp.id = 'git-worktree-name-help'
  branchName.setAttribute('aria-describedby', nameHelp.id)
  const formActions = el('div', 'git-branch-actions')
  const confirm = el('button', 'btn')
  confirm.type = 'submit'
  confirm.textContent = labels.confirmCreate[0]
  controlHelp(confirm, labels.confirmCreate)
  const cancel = actionButton(labels.cancelCreate[0], labels.cancelCreate, () => closeBranchForm(true), 'git-branch-action')
  formActions.append(confirm, cancel.wrap)
  branchForm.append(branchBase, branchLabel, branchName, nameHelp, formActions)
  element.append(header, toolbar.bar, resultLine, branchForm)
  const dismissRefHelp = attachRefHelp(element)

  branchForm.addEventListener('submit', event => {
    event.preventDefault()
    const hash = branchHash
    const name = branchName.value.trim()
    if (!hash) return
    if (!name) {
      feedback = resultLine.textContent = labels.branchNameInvalid
      branchName.focus()
      return
    }
    void workspaceAction('create', workspaceKey =>
      plugin.request('git.createBranch', { workspaceKey, hash, name }, { timeoutMs: 120000 }))
  })
  branchName.addEventListener('input', () => {
    feedback = resultLine.textContent = ''
  })
  branchForm.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !working) {
      event.preventDefault()
      closeBranchForm(true)
    }
  })

  function closeBranchForm(restoreFocus = false) {
    branchHash = undefined
    branchForm.hidden = true
    branchForm.reset()
    if (restoreFocus) element.querySelector<HTMLElement>('[data-focus-key="create-branch"]')?.focus()
  }

  async function workspaceAction(kind: 'create' | 'open', action: (workspaceKey: string) => Promise<{ status: WorkspaceActionStatus }>) {
    if (!workspace || loading || working) return
    const epoch = workspaceEpoch
    working = true
    feedback = copy.working
    render()
    try {
      const { status } = await action(workspace.key)
      if (epoch !== workspaceEpoch) return
      if (status === 'nameTaken') feedback = labels.branchNameTaken
      else if (status === 'gone') feedback = labels.workspaceGone
      else if (kind === 'create') {
        closeBranchForm()
        feedback = labels.branchCreated
        await loadHistory('refresh')
      } else feedback = labels.workspaceOpened
    } catch (error) {
      if (epoch !== workspaceEpoch) return
      const code = (error as { code?: string }).code
      if (code === 'workspace_changed') feedback = labels.workspaceChanged
      else if (code === 'rate_limited') feedback = copy.status.busy
      else if (code === 'capability_denied' || code === 'consent_required') feedback = labels.workspaceActionConsent
      else feedback = labels.workspaceActionError
    } finally {
      if (epoch === workspaceEpoch) {
        working = false
        render()
        if (kind === 'create' && !branchForm.hidden) branchName.focus({ preventScroll: true })
      }
    }
  }

  async function perform(tool: Tool, value?: string) {
    if (working || loading) return
    if (tool === 'refresh') {
      feedback = ''
      return workspace ? loadHistory('refresh') : loadWorkspace()
    }
    if (tool === 'branches') {
      scope = value ?? 'auto'
      feedback = ''
      return loadHistory('reset')
    }
    if (tool === 'locate') {
      if (!controls?.headHash) return
      const epoch = workspaceEpoch
      if (!commits.some(commit => commit.hash === controls?.headHash)) {
        scope = 'current'
        await loadHistory('reset')
      }
      if (epoch !== workspaceEpoch) return
      const row = commits.findIndex(commit => commit.hash === controls?.headHash)
      if (layout && row >= 0) {
        picked = commits[row].hash
        selected = layout.paths[layout.cells[row].path]?.key
        reveal = true
        render()
      }
      return
    }
    if (!workspace || !controls) return
    const epoch = workspaceEpoch
    working = true
    feedback = copy.tools[tool][0] + ' · ' + copy.working
    render()
    try {
      const result = await plugin.request('git.action', {
        workspaceKey: workspace.key, action: tool, target: controls.target, headHash: controls.headHash
      }, { timeoutMs: 75000 })
      if (epoch !== workspaceEpoch) return
      feedback = result.status === 'done' ? copy.done[tool] : copy.status[result.status]
    } catch (error) {
      if (epoch !== workspaceEpoch) return
      feedback = (error as { code?: string }).code === 'workspace_changed' ? labels.workspaceChanged : copy.status.failed
    }
    try { await loadHistory('refresh') }
    finally {
      if (epoch === workspaceEpoch) {
        working = false
        render()
      }
    }
  }

  function explain(error: unknown): string {
    const code = (error as { code?: string }).code
    if (code === 'unavailable') return labels.unavailable
    if (code === 'capability_denied' || code === 'consent_required') return labels.consent
    if (code === 'conflict') return labels.conflict
    if (code === 'not_git') return labels.notGit
    if (code === 'remote_workspace') return labels.remote
    if (code === 'workspace_missing') return labels.workspaceMissing
    if (code === 'workspace_changed') return labels.workspaceChanged
    return labels.historyError
  }

  async function loadWorkspace() {
    const epoch = ++workspaceEpoch
    ++request
    reads.abort()
    reads = new AbortController()
    workspace = null
    closeBranchForm()
    scope = 'auto'
    controls = undefined
    working = false
    feedback = ''
    commits = []
    layout = undefined
    selected = undefined
    picked = undefined
    details.clear()
    problem = undefined
    reveal = false
    element.querySelector('.git-scroll')?.remove()
    loading = 'workspace'
    render()
    try {
      const result = await plugin.request('git.workspace', undefined, { timeoutMs: 15000, signal: reads.signal })
      if (epoch !== workspaceEpoch) return
      workspace = result.workspace
    } catch (error) {
      if (epoch !== workspaceEpoch) return
      problem = explain(error)
    }
    loading = null
    if (workspace) await loadHistory('reset')
    else render()
  }

  async function loadHistory(mode: 'reset' | 'more' | 'refresh') {
    const id = workspace?.key
    if (!id) return
    const signal = reads.signal
    const token = ++request
    loading = mode === 'more' ? 'more' : 'history'
    if (mode === 'reset') {
      commits = []
      hasMore = false
      version = undefined
      needsReload = false
      problem = undefined
      layout = undefined
      selected = undefined
      picked = undefined
    }
    render()
    const target = mode === 'refresh' ? Math.max(PAGE, commits.length) : PAGE
    const offset = mode === 'more' ? commits.length : 0
    const loaded: GitCommit[] = []
    let nextVersion = mode === 'more' ? version : undefined
    let more = false
    try {
      if (mode !== 'more') {
        const fresh = await plugin.request('git.controls', { workspaceKey: id }, { timeoutMs: 15000, signal })
        if (token !== request) return
        controls = fresh
        if (!['auto', 'all', 'current'].includes(scope) && !controls.refs.includes(scope)) scope = 'auto'
      }
      do {
        const result = await plugin.request(
          'git.history',
          {
            workspaceKey: id, scope,
            skip: offset + loaded.length,
            limit: Math.min(500, target - loaded.length),
            ...(nextVersion === undefined ? {} : { version: nextVersion })
          },
          { timeoutMs: 25000, signal }
        )
        if (token !== request) return
        loaded.push(...result.commits)
        nextVersion = result.version
        more = result.hasMore
      } while (mode === 'refresh' && more && loaded.length < target)

      commits = mode === 'more' ? [...commits, ...loaded] : loaded
      hasMore = more
      version = nextVersion
      needsReload = false
      problem = undefined
      if (!anchors.has(id) && commits.length) anchors.set(id, commits[0].hash)
      layout = GG.layoutGraph(commits, { repo: id, coats, anchor: anchors.get(id) })
      if (selected && !layout.paths.some((path) => path.key === selected)) selected = undefined
      if (picked && !commits.some((commit) => commit.hash === picked)) picked = undefined
    } catch (error) {
      if (token !== request) return
      if ((error as { code?: string }).code === 'conflict') needsReload = true
      if ((error as { code?: string }).code === 'workspace_changed') controls = undefined
      problem = explain(error)
    } finally {
      if (token === request) loading = null
    }
    render()
  }

  // ---- rendering ------------------------------------------------------------------------------
  function render() {
    dismissRefHelp()
    const active = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.focusKey : undefined
    const scroll = element.querySelector('.git-scroll')
    const cardTop = element.querySelector('.git-card')?.scrollTop ?? 0
    const scrollTop = scroll?.scrollTop ?? 0
    const scrollLeft = scroll?.scrollLeft ?? 0
    workspaceName.textContent = workspace?.name ?? ''
    element.querySelector('.git-scroll')?.remove()
    element.querySelector('.git-card')?.remove()
    toolbar.update(controls, scope, loading !== null || working)
    const target = controls?.target
    const local = target?.branch.replace(/^refs\/heads\//, '') || controls?.headHash.slice(0, 8) || ''
    const tracking = target?.remote && target?.mergeRef ? ' → ' + target.remote + '/' + target.mergeRef.replace(/^refs\/heads\//, '') : ''
    targetLine.textContent = local + tracking
    targetLine.title = local ? copy.ready + ' · ' + local + tracking : ''
    resultLine.textContent = feedback
    branchName.disabled = working
    confirm.disabled = working || loading !== null
    cancel.control.disabled = working
    const body = el('div', 'git-scroll')
    element.append(body)
    if (layout && commits.length) {
      body.append(renderGraph(layout))
      if (hasMore) {
        const { wrap: more, control } = actionButton(loading === 'more' ? labels.loading : labels.more[0], labels.more, () => void loadHistory('more'), 'git-more')
        control.disabled = loading !== null || working || needsReload
        control.dataset.focusKey = 'more'
        body.append(more)
      }
    } else {
      const status = el('div', 'git-status')
      status.textContent =
        problem ??
        (loading ? labels.loading : !workspace ? labels.noWorkspace : layout ? labels.empty : '')
      status.setAttribute('role', 'status')
      body.append(status)
    }
    if (problem && layout) {
      const status = el('div', 'git-status git-problem')
      status.textContent = problem
      body.prepend(status)
    }
    const card = renderCard()
    if (card) {
      element.append(card)
      card.scrollTop = cardTop
    }
    body.scrollTop = scrollTop
    body.scrollLeft = scrollLeft
    if (reveal) {
      reveal = false
      revealShown(body)
    }
    if (active) {
      const next = element.querySelector<HTMLElement>(`[data-focus-key="${active}"]`)
      if (next instanceof HTMLButtonElement && !next.disabled) next.focus({ preventScroll: true })
      else element.querySelector<HTMLElement>('[data-git-tool="refresh"]:enabled')?.focus({ preventScroll: true })
    }
    if (card) loadDetail()
  }

  function renderGraph(graph: GG.GitLayout): HTMLElement {
    const rows = graph.commits.length
    const graphWidth = GG.LEFT + graph.columns * GG.COL_W + 4
    const labelsRight = Math.max(...graph.commits.map((_, row) => GG.labelX(graph, row)))
    const height = GG.rowY(rows - 1) + GG.ROW_H
    const selectedPath = graph.paths.find((path) => path.key === selected)
    const shown = shownCommit()
    const pickedRow = picked && shown ? shown.row : undefined
    const dim = (pathIndex: number) => (selectedPath && selectedPath.index !== pathIndex ? ' dim' : '')
    const dense = graph.columns >= DENSE_COLUMNS

    const canvas = el('div', 'git-canvas')
    // Wide enough for the arms and a short label; labels use whatever width the panel has.
    canvas.style.width = `max(${labelsRight + 140}px, 100%)`
    canvas.style.height = `${height}px`
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.classList.add('git-graph')
    svg.setAttribute('width', String(graphWidth))
    svg.setAttribute('height', String(height))
    svg.setAttribute('viewBox', `0 0 ${graphWidth} ${height}`)
    svg.classList.toggle('dense', dense)
    svg.setAttribute('aria-hidden', 'true')
    svg.innerHTML = graphMarkup(graph, { path: selectedPath?.index, row: pickedRow, dense, copy: labels })
    svg.addEventListener('click', (event) => {
      const dot = (event.target as Element).closest('[data-row]')
      if (dot) {
        pick(Number(dot.getAttribute('data-row')))
        return
      }
      const hit = (event.target as Element).closest('[data-path]')
      if (!hit) return
      const path = graph.paths.find((candidate) => candidate.index === Number(hit.getAttribute('data-path')))
      if (path) select(path.key)
    })
    canvas.append(svg)

    const tips = new Map(graph.paths.map((path) => [path.rows[0], path]))
    graph.commits.forEach((commit, row) => {
      const line = el('div', `git-row${dim(graph.cells[row].path)}${row === pickedRow ? ' on' : ''}`)
      line.dataset.row = String(row)
      line.style.left = `${GG.labelX(graph, row)}px`
      line.style.top = `${GG.rowY(row) - 11}px`
      const subject = commit.subject || labels.noMessage
      const { wrap: text, control } = actionButton(subject, [subject, labels.openCommit[1]], () => pick(row), 'git-commit')
      control.classList.add('t')
      control.dataset.focusKey = commit.hash
      control.setAttribute('aria-pressed', String(row === pickedRow))
      const summary = el('div', 'git-summary')
      const author = el('span', 'git-author')
      author.textContent = commit.author
      summary.append(text, author)
      line.append(summary)
      if (commit.refs.includes('HEAD')) line.classList.add('current')
      const groups = refGroups(commitRefs(commit, controls))
      if (groups.length) {
        const badges = el('div', 'git-badges')
        const tip = tips.get(row)
        const choose = () => tip ? select(tip.key) : pick(row)
        groups.forEach((group, index) => {
          const badge = refBadge(group, copy.refs, index === 0, choose)
          badge.dataset.focusKey = commit.hash + '-' + index
          badges.append(badge)
        })
        line.append(badges)
      }
      canvas.append(line)
    })
    return canvas
  }

  /** The commit the card shows: the picked one, or the highlighted path's latest. */
  function shownCommit(): { commit: GitCommit; row: number; path: GG.GitPath } | undefined {
    const path = layout?.paths.find((candidate) => candidate.key === selected)
    if (!layout || !path) return undefined
    const pickedRow = picked ? layout.commits.findIndex((commit) => commit.hash === picked) : -1
    const row = pickedRow >= 0 && layout.cells[pickedRow].path === path.index ? pickedRow : path.rows[0]
    return { commit: layout.commits[row], row, path }
  }

  function renderCard(): HTMLElement | undefined {
    const shown = shownCommit()
    if (!shown || !workspace) return undefined
    const { commit, row, path } = shown
    const coat = GG.COATS[path.coat]
    const card = el('div', 'git-card')
    card.setAttribute('aria-label', labels.details)
    const head = el('div', 'git-card-head')
    const swatch = el('span', 'git-coat')
    swatch.style.background = coat.base
    swatch.title = labels.coats[path.coat]
    const name = el('strong')
    name.textContent = path.name ?? labels.merged
    const clear = actionButton('×', labels.clear, () => {
      element.querySelector<HTMLElement>(`[data-focus-key="${commit.hash}"]`)?.focus({ preventScroll: true })
      select(undefined)
    }, 'git-clear')
    clear.control.dataset.focusKey = 'clear'
    head.append(swatch, name, clear.wrap)
    const label = el('div', 'git-card-label')
    label.textContent = row === path.rows[0] ? labels.latest : labels.commit
    if (commit.parents.length > 1) label.textContent += ' · ' + labels.merge
    const subject = el('div', 'git-card-subject')
    const detail = details.get(commit.hash)
    const rawMessage = typeof detail === 'object' ? detail.body : ''
    const firstLine = rawMessage.indexOf('\n')
    const simpleSubject = rawMessage.slice(0, firstLine < 0 ? undefined : firstLine) === commit.subject
    subject.textContent = !rawMessage || simpleSubject ? commit.subject || labels.noMessage : rawMessage
    const meta = el('div', 'git-card-meta')
    const date = new Date(commit.time * 1000)
    meta.textContent = `${commit.hash.slice(0, 7)} · ${commit.author} · ${dateFormat.format(date)}`
    meta.title = commit.hash
    card.append(head, label, subject, meta)

    const marks = commitRefs(commit, controls)
    if (marks.length) {
      const refs = el('div', 'git-card-refs')
      for (const mark of marks) refs.append(refBadge([mark], copy.refs, true))
      card.append(refs)
    }

    const actions = controls?.workspaceActions
    if (actions) {
      const actionRow = el('div', 'git-branch-actions')
      const create = actionButton(labels.createBranch[0], labels.createBranch, () => {
        if (branchHash === commit.hash) {
          branchName.focus()
          return
        }
        branchHash = commit.hash
        branchBase.textContent = `${labels.branchBase} · ${commit.hash.slice(0, 8)} · ${commit.subject || labels.noMessage}`
        branchBase.title = commit.hash
        feedback = resultLine.textContent = ''
        branchForm.reset()
        branchForm.hidden = false
        branchName.focus()
      }, 'git-branch-action')
      create.control.dataset.focusKey = 'create-branch'
      create.control.disabled = working || loading !== null
      actionRow.append(create.wrap)
      const branches = commit.refs
        .filter(ref => ref.startsWith('refs/heads/'))
        .map(ref => ref.slice('refs/heads/'.length))
        .filter(branch => actions.openBranches.includes(branch))
      for (const [index, branch] of [...new Set(branches)].entries()) {
        const text = `${labels.openWorkspace[0]} · ${branch}`
        const open = actionButton(text, [text, labels.openWorkspace[1]], () => void workspaceAction('open', workspaceKey =>
          plugin.request('git.openWorkspace', { workspaceKey, branch }, { timeoutMs: 15000 })), 'git-branch-action')
        open.control.dataset.focusKey = `open-workspace-${index}`
        open.control.disabled = working || loading !== null
        actionRow.append(open.wrap)
      }
      card.append(actionRow)
    }

    if (detail === undefined || detail === 'loading') {
      card.append(note(labels.detailLoading))
    } else if (detail === 'failed') {
      card.append(note(labels.detailError))
    } else {
      const remainder = simpleSubject && firstLine >= 0 ? rawMessage.slice(firstLine + 1).replace(/^\n/, '') : ''
      if (remainder) {
        const body = el('div', 'git-card-body')
        body.textContent = remainder
        card.append(body)
      }
      const files = el('div', 'git-card-label')
      files.textContent = labels.files(detail.filesTotal)
      card.append(files)
      if (commit.parents.length > 1) card.append(note(labels.firstParent))
      if (detail.files.length) {
        const list = el('ul', 'git-files')
        for (const file of detail.files) list.append(fileRow(file, labels.fileStatus))
        card.append(list)
      }
    }
    return card
  }

  /** Keeps the picked commit (and the paw above a path's latest commit) visible above the card. */
  function revealShown(body: HTMLElement) {
    const shown = shownCommit()
    if (!shown) return
    const top = (shown.row === shown.path.rows[0] ? GG.pawY(shown.row) - 20 : GG.rowY(shown.row) - GG.ROW_H / 2) - 8
    const bottom = GG.rowY(shown.row) + GG.ROW_H / 2 + 8
    if (top < body.scrollTop) body.scrollTop = Math.max(0, top)
    else if (bottom > body.scrollTop + body.clientHeight) body.scrollTop = bottom - body.clientHeight
  }

  /** Reads the shown commit's details once, then draws them if it is still shown. */
  async function loadDetail() {
    const shown = shownCommit()
    if (!shown || !workspace) return
    const hash = shown.commit.hash
    if (details.has(hash)) return
    const workspaceKey = workspace.key
    const signal = reads.signal
    details.set(hash, 'loading')
    try {
      const aggregate: GitCommitDetail = { hash, body: '', bodyLength: 0, files: [], filesTotal: 0 }
      do {
        const page = await plugin.request('git.commit', {
          workspaceKey, hash, bodyOffset: aggregate.body.length, fileOffset: aggregate.files.length
        }, { timeoutMs: 25000, signal })
        if (signal.aborted) return
        aggregate.body += page.body
        aggregate.files.push(...page.files)
        aggregate.bodyLength = page.bodyLength
        aggregate.filesTotal = page.filesTotal
      } while (aggregate.body.length < aggregate.bodyLength || aggregate.files.length < aggregate.filesTotal)
      details.set(hash, aggregate)
    } catch {
      if (signal.aborted) return
      details.set(hash, 'failed')
    }
    if (shownCommit()?.commit.hash !== hash) return
    reveal = true
    render()
  }

  function select(key: string | undefined) {
    if (!working) closeBranchForm()
    selected = key === selected && !picked ? undefined : key
    picked = undefined
    reveal = true
    render()
  }

  /** Picks the commit on a row; picking it again clears the highlight. */
  function pick(row: number) {
    const commit = layout?.commits[row]
    if (!layout || !commit) return
    const pathIndex = layout.cells[row].path
    const path = layout.paths.find((candidate) => candidate.index === pathIndex)
    if (!path) return
    if (!working) closeBranchForm()
    if (picked === commit.hash || (!picked && shownCommit()?.row === row)) {
      selected = undefined
      picked = undefined
    } else {
      selected = path.key
      picked = commit.hash
    }
    reveal = true
    render()
  }

  return {
    element,
    show() {
      if (started) return
      started = true
      void loadWorkspace()
      host.on('workspace.changed', ({ context }) => {
        // Frames may receive a context with its ID omitted. Resolve it through the worker.
        if (context?.workspaceId && context.workspaceId === observedId) return
        observedId = context?.workspaceId
        void loadWorkspace()
      })
    }
  }
}

function fileRow(file: GitFileChange, statuses: Record<GitFileChange['status'], string>): HTMLLIElement {
  const item = el('li')
  item.dataset.status = file.status
  const status = el('span', 'git-file-status')
  status.textContent = file.status
  status.title = statuses[file.status]
  status.setAttribute('aria-label', statuses[file.status])
  const nameText = el('span', 'git-file-name')
  nameText.textContent = file.from ? `${file.from} → ${file.path}` : file.path
  item.append(status, nameText)
  return item
}

function note(text: string): HTMLElement {
  const node = el('div', 'git-card-note')
  node.textContent = text
  return node
}

function actionButton(text: string, help: [string, string], run: () => void, className: string) {
  const wrap = el('span', className)
  const control = el('button', 'btn')
  control.type = 'button'
  control.textContent = text
  control.setAttribute('aria-label', help[0])
  controlHelp(control, help)
  control.addEventListener('click', run)
  wrap.append(control)
  return { wrap, control }
}

function controlHelp(control: HTMLElement, help: [string, string]) {
  control.dataset.refNames = help[1]
  control.dataset.refLabel = help[0]
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  return node
}

function escapeAttr(value: string): string {
  return value.replace(/[&"<>\u0000]/g, (char) => `&#${char.charCodeAt(0) || 65533};`)
}

function escapeText(value: string): string {
  return value.replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`)
}
