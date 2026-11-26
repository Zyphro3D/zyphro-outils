// zyphro-outils : panneau des skills, agents et outils MCP de la session.
// Lecture seule : skills et outils viennent de l'engine ($.command.list,
// $.tool.list) ; les agents, des fichiers ~/.claude/agents et .claude/agents
// (lus, jamais écrits). Aucun MCP appelé, rien sur le réseau.
// Un clic insère l'appel au curseur de la saisie, sans l'envoyer.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { FR } from './fr'

const PANE = 'zyphro-outils'
const TITLE = 'Outils'
const query = atom({ plugin: 'zyphro-outils', key: 'query' } as const, '', { shape: 'query-1' })
const open = atom({ plugin: 'zyphro-outils', key: 'open' } as const, ['skills', 'agents', 'mcp'], {
  shape: 'open-1',
})

type Item = { key: string; name: string; desc: string; insert: string; group?: string }
type Section = { id: string; title: string; items: Item[] }

// Agents fournis par Claude Code : absents des dossiers, donc listés ici.
// shortcut: liste figée à la version 2.1.332 ; les agents de plugins ne sont pas lus.
const BUILTIN_AGENTS: [string, string][] = [
  ['general-purpose', 'Agent généraliste : recherche et tâches en plusieurs étapes.'],
  ['Explore', 'Recherche en lecture seule sur beaucoup de fichiers.'],
  ['Plan', "Architecte : plan d'implémentation étape par étape."],
  ['claude-code-guide', 'Questions sur Claude Code, l’API et le SDK.'],
]

// Première phrase, coupée à 140 caractères.
const short = (text: string): string => {
  const one = (text.split(/(?<=[.!?])\s|\n/)[0] ?? '').trim()
  return one.length > 140 ? `${one.slice(0, 139)}…` : one
}

const agentItem = (name: string, desc: string): Item => ({
  key: `agent:${name}`,
  name,
  desc: short(desc),
  insert: `Utilise l'agent ${name} pour : `,
})

// Lit name/description dans l'en-tête YAML d'un fichier d'agent.
const field = (head: string, key: string): string | undefined => {
  const m = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(head)
  return m?.[1]?.trim().replace(/^(["'])(.*)\1$/, '$2')
}

const readAgents = async ($: EngineInterface): Promise<Item[]> => {
  const home = await $.env.get('HOME')
  const dirs = [home ? `${home}/.claude/agents` : undefined, '.claude/agents']
  const found = new Map<string, Item>()
  for (const dir of dirs) {
    if (!dir || !(await $.fs.exists(dir))) continue
    for (const entry of await $.fs.list(dir)) {
      if (entry.kind !== 'file' || !entry.name.endsWith('.md') || entry.size > 200_000) continue
      const text = await $.fs.read(`${dir}/${entry.name}`)
      const head = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? ''
      const name = field(head, 'name') ?? entry.name.replace(/\.md$/, '')
      found.set(name, agentItem(name, field(head, 'description') ?? ''))
    }
  }
  for (const [name, desc] of BUILTIN_AGENTS) if (!found.has(name)) found.set(name, agentItem(name, desc))
  return [...found.values()]
}

let agentsCache: Item[] | undefined

const collect = async ($: EngineInterface): Promise<Section[]> => {
  const [commands, tools] = await Promise.all([$.command.list(), $.tool.list()])
  agentsCache ??= await readAgents($)
  const asCmd = (prefix: string) => (c: { name: string; description: string }): Item => ({
    key: `${prefix}:${c.name}`,
    name: `/${c.name}`,
    desc: short(c.description),
    insert: `/${c.name} `,
  })
  const mcp: Item[] = tools
    .filter(t => t.mcp)
    .map(t => {
      const [, server = '?', tool = t.name] = /^mcp__(.+?)__(.+)$/.exec(t.name) ?? []
      return {
        key: `mcp:${t.name}`,
        name: tool,
        group: server.replace(/^claude_ai_/, '').replace(/_/g, ' '),
        desc: short(t.description),
        insert: `Utilise l'outil ${t.name} pour : `,
      }
    })
  const fr = (i: Item): Item => ({ ...i, desc: FR[i.key] ?? i.desc })
  const byName = (a: Item, b: Item) =>
    (a.group ?? '').localeCompare(b.group ?? '') || a.name.localeCompare(b.name)
  const sections: Section[] = [
    { id: 'skills', title: 'Skills', items: commands.filter(c => c.source !== 'builtin').map(asCmd('skill')).sort(byName) },
    { id: 'agents', title: 'Agents', items: [...agentsCache].sort(byName) },
    { id: 'mcp', title: 'Outils MCP', items: mcp.sort(byName) },
    { id: 'builtin', title: 'Commandes intégrées', items: commands.filter(c => c.source === 'builtin').map(asCmd('cmd')).sort(byName) },
  ]
  return sections.map(sec => ({ ...sec, items: sec.items.map(fr) }))
}

// Repère une description restée en anglais (sans traduction dans fr.ts).
const ENGLISH = /\b(the|and|of|to|for|with|your|this|from|when)\b/i

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'outils', description: 'Ouvre le panneau des skills, agents et outils MCP' })
    await $.command.register({ name: 'outils-manquants', description: 'Liste les descriptions du panneau Outils encore en anglais' })
    void $.ui.open({ id: PANE, title: TITLE })
    return next(e)
  })

  on('command.run', { command: 'outils' }, async $ => {
    agentsCache = undefined
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'Panneau Outils ouvert (liste relue).' }
  })

  on('command.run', { command: 'outils-manquants' }, async $ => {
    const left = (await collect($)).flatMap(s => s.items).filter(i => ENGLISH.test(i.desc))
    const text = left.length === 0
      ? 'Toutes les descriptions sont en français.'
      : left.map(i => `'${i.key}': ${JSON.stringify(i.desc)},`).join('\n')
    return { text }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const q = (await read($, query)).trim().toLowerCase()
    const opened = await read($, open)
    const sections = await collect($)
    const insert = (text: string) => $.prompt.fill({ text, mode: 'insert' })
    const toggle = (id: string) =>
      update($, open, list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]))

    return (
      <Box flexDirection="column" gap={1}>
        <Input
          key="filtre"
          placeholder="Filtrer (nom ou description)…"
          value={q}
          onInput={value => void update($, query, () => value)}
          onSubmit={value => void update($, query, () => value)}
        />
        {sections.map(s => {
          const items = q
            ? s.items.filter(i => `${i.name} ${i.group ?? ''} ${i.desc}`.toLowerCase().includes(q))
            : s.items
          const isOpen = q !== '' || opened.includes(s.id)
          if (q !== '' && items.length === 0) return null
          return (
            <Box flexDirection="column" key={s.id}>
              <Button plain key={`section:${s.id}`} onPress={() => void toggle(s.id)}>
                <Text bold>
                  {isOpen ? '▾' : '▸'} {s.title.toUpperCase()}
                </Text>{' '}
                <Text dimColor>{items.length}</Text>
              </Button>
              {isOpen &&
                items.map((i, n) => (
                  <Box flexDirection="column" key={i.key} paddingLeft={2}>
                    {i.group !== undefined && i.group !== items[n - 1]?.group && (
                      <Text bold color="cyan">
                        {i.group}
                      </Text>
                    )}
                    <Button plain key={i.key} onPress={() => void insert(i.insert)}>
                      <Text bold>{i.name}</Text>
                    </Button>
                    {i.desc !== '' && (
                      <Text dimColor wrap="wrap">
                        {'  '}
                        {i.desc}
                      </Text>
                    )}
                  </Box>
                ))}
            </Box>
          )
        })}
      </Box>
    )
  })
}
