<script setup lang="ts">
import { ref, onMounted } from 'vue'
import BasicCalc from './BasicCalc.vue'
import FinancialCalc from './FinancialCalc.vue'
import StatsCalc from './StatsCalc.vue'
import HistoryPanel from './HistoryPanel.vue'
import { settings, initSettings } from '../store/settings'
import { initHistory } from '../store/history'
import { pendingExpr } from '../store/ui'
import type { CalcTab } from '../store/settings'

const activeTab = ref<CalcTab>(settings.defaultTab)
const showHistory = ref(false)

onMounted(async () => {
  await initSettings()
  await initHistory()
  activeTab.value = settings.defaultTab
})

function toggleTheme() {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark'
}

function useHistory(item: { expr: string }) {
  pendingExpr.value = item.expr
  activeTab.value = 'basic'
  showHistory.value = false
}
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">🧮 金融高精度计算器</div>
      <div class="actions">
        <button class="icon" :title="settings.theme === 'dark' ? '切换浅色' : '切换深色'" @click="toggleTheme">
          {{ settings.theme === 'dark' ? '☀️' : '🌙' }}
        </button>
        <button class="icon" title="历史记录" @click="showHistory = !showHistory">🕘</button>
      </div>
    </header>

    <nav class="tabs">
      <button :class="{ active: activeTab === 'basic' }" @click="activeTab = 'basic'">基础</button>
      <button :class="{ active: activeTab === 'financial' }" @click="activeTab = 'financial'">金融</button>
      <button :class="{ active: activeTab === 'stats' }" @click="activeTab = 'stats'">统计</button>
    </nav>

    <main class="content">
      <BasicCalc v-if="activeTab === 'basic'" />
      <FinancialCalc v-else-if="activeTab === 'financial'" />
      <StatsCalc v-else />
    </main>

    <div v-if="showHistory" class="drawer-mask" @click="showHistory = false"></div>
    <aside v-if="showHistory" class="drawer">
      <HistoryPanel @use="useHistory" />
    </aside>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  min-height: 540px;
  background: var(--bg);
  position: relative;
}
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: var(--accent);
  color: #fff;
}
.brand {
  font-weight: 700;
  font-size: 15px;
}
.actions {
  display: flex;
  gap: 6px;
}
.icon {
  background: rgba(255, 255, 255, 0.15);
  border-color: transparent;
  color: #fff;
  font-size: 15px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}
.icon:hover {
  background: rgba(255, 255, 255, 0.28);
}
.tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px 0;
  background: var(--bg);
}
.tabs button {
  flex: 1;
  padding: 8px 0;
  font-weight: 600;
  background: var(--panel-2);
  border-color: transparent;
  color: var(--text-dim);
}
.tabs button.active {
  background: var(--accent);
  color: #fff;
}
.content {
  padding: 12px;
  flex: 1;
}
.drawer-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.25);
  z-index: 20;
}
.drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 300px;
  max-width: 86%;
  background: var(--panel);
  border-left: 1px solid var(--border);
  box-shadow: var(--shadow);
  padding: 14px;
  z-index: 21;
}
</style>
