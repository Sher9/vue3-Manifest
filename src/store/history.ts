import { reactive, watch } from 'vue'

export interface HistoryItem {
  expr: string
  result: string
  tab: string
  time: number
}

const KEY = 'fin-calc-history'
const MAX = 200

interface Backend {
  get(key: string): Promise<Record<string, unknown>>
  set(obj: Record<string, unknown>): Promise<void>
}

function makeBackend(): Backend {
  const hasChrome = typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local
  if (hasChrome) {
    return {
      get: (key) =>
        new Promise((res) =>
          chrome.storage.local.get(key, (v) => res(v as Record<string, unknown>)),
        ),
      set: (obj) => new Promise((res) => chrome.storage.local.set(obj, () => res())),
    }
  }
  return {
    get: (key) => {
      const raw = localStorage.getItem(key)
      return Promise.resolve({ [key]: raw ? JSON.parse(raw) : [] })
    },
    set: (obj) => {
      const key = Object.keys(obj)[0]
      localStorage.setItem(key, JSON.stringify(obj[key]))
      return Promise.resolve()
    },
  }
}

const backend = makeBackend()

export const history = reactive<HistoryItem[]>([])
let loaded = false

export async function initHistory(): Promise<void> {
  const data = await backend.get(KEY)
  const stored = (data[KEY] as HistoryItem[]) || []
  history.splice(0, history.length, ...stored.slice(0, MAX))
  loaded = true
}

export function addHistory(item: HistoryItem): void {
  if (!loaded) return
  history.unshift(item)
  if (history.length > MAX) history.length = MAX
}

export function clearHistory(): void {
  history.splice(0, history.length)
}

watch(
  history,
  () => {
    if (!loaded) return
    void backend.set({ [KEY]: [...history] })
  },
  { deep: true },
)
