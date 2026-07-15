import { reactive, watch } from 'vue'
import { setAngleMode } from '../lib/calcEngine'

export type ThemeMode = 'light' | 'dark' | 'auto'
export type CalcTab = 'basic' | 'financial' | 'stats'
export type AngleMode = 'rad' | 'deg'

export interface Settings {
  /** 结果显示小数位；-1 表示保留完整精度。 */
  precision: number
  /** 是否使用千位分隔符。 */
  grouping: boolean
  theme: ThemeMode
  defaultTab: CalcTab
  angle: AngleMode
  saveHistory: boolean
}

const defaults: Settings = {
  precision: 12,
  grouping: true,
  theme: 'auto',
  defaultTab: 'basic',
  angle: 'rad',
  saveHistory: true,
}

const KEY = 'fin-calc-settings'

interface Backend {
  get(key: string): Promise<Record<string, unknown>>
  set(obj: Record<string, unknown>): Promise<void>
}

function makeBackend(): Backend {
  const hasChrome =
    typeof chrome !== 'undefined' &&
    !!chrome.storage &&
    !!chrome.storage.sync
  if (hasChrome) {
    return {
      get: (key) =>
        new Promise((res) => chrome.storage.sync.get(key, (v) => res(v as Record<string, unknown>))),
      set: (obj) =>
        new Promise((res) => chrome.storage.sync.set(obj, () => res())),
    }
  }
  // 回退：普通浏览器 / 开发环境使用 localStorage
  return {
    get: (key) => {
      const raw = localStorage.getItem(key)
      const obj = raw ? JSON.parse(raw) : {}
      return Promise.resolve({ [key]: obj })
    },
    set: (obj) => {
      const key = Object.keys(obj)[0]
      localStorage.setItem(key, JSON.stringify(obj[key]))
      return Promise.resolve()
    },
  }
}

const backend = makeBackend()

export const settings = reactive<Settings>({ ...defaults })

let loaded = false

export async function initSettings(): Promise<void> {
  const data = await backend.get(KEY)
  const stored = (data[KEY] as Partial<Settings>) || {}
  Object.assign(settings, defaults, stored)
  loaded = true
  applyTheme()
  setAngleMode(settings.angle)
}

export function persistSettings(): void {
  if (!loaded) return
  void backend.set({ [KEY]: { ...settings } })
}

watch(settings, () => {
  persistSettings()
  applyTheme()
  setAngleMode(settings.angle)
}, { deep: true })

export function applyTheme(): void {
  const dark =
    settings.theme === 'dark' ||
    (settings.theme === 'auto' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

export function resetSettings(): void {
  Object.assign(settings, defaults)
}
