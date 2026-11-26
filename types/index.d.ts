export type Ouvert = string[]

declare module 'claude-code' {
  interface PluginState {
    'zyphro-outils': { query: Shaped<string>; open: Shaped<Ouvert> }
  }
}
