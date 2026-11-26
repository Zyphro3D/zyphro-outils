import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'zyphro-outils',
  component: 'Pane',
  requestId: 'zyphro-outils',
  props: {
    title: 'Outils',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const AGENT_DESC = [
  'Launch a new agent.',
  '- lecteur: Lit de gros fichiers et rend les passages utiles. (Tools: Read, Grep)',
  '- Explore: Read-only search agent.',
].join('\n')

test('liste les trois familles et insère au clic, sur chaque surface', async ($, on) => {
  const filled: string[] = []
  on('command.list', () => ({
    value: [
      { name: 'grill-me', description: 'Interroge le plan. Puis le reste.', source: 'user' },
      { name: 'help', description: 'Aide', source: 'builtin' },
    ],
  }))
  on('tool.list', () => ({
    value: [
      { name: 'Agent', description: AGENT_DESC, mcp: false },
      { name: 'mcp__cortex__cortex_search', description: 'Cherche dans la doc.', mcp: true },
    ],
  }))
  on('env.get', () => ({ value: '/home/t' }))
  on('fs.exists', (_, e) => ({ value: e.path === '/home/t/.claude/agents' }))
  on('fs.list', () => ({ value: [{ name: 'lecteur.md', kind: 'file', size: 100, mtimeMs: 0, isLink: false }] }))
  on('fs.read', () => ({ value: '---\nname: lecteur\ndescription: Lit de gros fichiers et rend les passages utiles.\n---\ncorps' }))
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true }
  })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /Interroge le plan\.$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Lit de gros fichiers/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Cherche dans la doc/ })).toBeDefined()
    await ui.press({ key: 'skill:grill-me' })
    await ui.press({ key: 'agent:lecteur' })
    await ui.press({ key: 'mcp:mcp__cortex__cortex_search' })
    await ui.unmount()
  }

  expect(filled.slice(0, 3)).toEqual([
    '/grill-me ',
    "Utilise l'agent lecteur pour : ",
    "Utilise l'outil mcp__cortex__cortex_search pour : ",
  ])
})
