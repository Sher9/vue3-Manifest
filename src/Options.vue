<script setup lang="ts">
import { onMounted } from 'vue'
import { settings, initSettings, resetSettings, applyTheme } from './store/settings'

onMounted(async () => {
  await initSettings()
  applyTheme()
})

function reset() {
  resetSettings()
}
</script>

<template>
  <div class="opt">
    <h1>设置 · 金融高精度计算器</h1>
    <p class="sub">基于 Vue3 + Vite + TypeScript 构建的 Manifest V3 插件</p>

    <section>
      <h2>显示</h2>
      <label class="row">
        <span>结果显示小数位（−1 = 保留完整精度）</span>
        <input type="number" v-model.number="settings.precision" style="width: 90px" />
      </label>
      <label class="row">
        <span>千位分隔符</span>
        <input type="checkbox" v-model="settings.grouping" />
      </label>
      <label class="row">
        <span>主题</span>
        <select v-model="settings.theme">
          <option value="auto">跟随系统</option>
          <option value="light">浅色</option>
          <option value="dark">深色</option>
        </select>
      </label>
    </section>

    <section>
      <h2>计算</h2>
      <label class="row">
        <span>打开时默认标签页</span>
        <select v-model="settings.defaultTab">
          <option value="basic">基础</option>
          <option value="financial">金融</option>
          <option value="stats">统计</option>
        </select>
      </label>
      <label class="row">
        <span>三角函数角度制</span>
        <select v-model="settings.angle">
          <option value="rad">弧度 (rad)</option>
          <option value="deg">角度 (deg)</option>
        </select>
      </label>
      <label class="row">
        <span>保存历史记录</span>
        <input type="checkbox" v-model="settings.saveHistory" />
      </label>
    </section>

    <div class="footer">
      <button class="reset" @click="reset">恢复默认设置</button>
    </div>
  </div>
</template>

<style scoped>
.opt {
  max-width: 720px;
  margin: 0 auto;
  padding: 24px;
}
h1 {
  font-size: 22px;
  margin: 0 0 4px;
}
.sub {
  color: var(--text-dim);
  margin: 0 0 20px;
  font-size: 13px;
}
section {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px 18px;
  margin-bottom: 16px;
}
h2 {
  font-size: 15px;
  margin: 0 0 12px;
  color: var(--accent);
}
.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px dashed var(--border);
  font-size: 14px;
}
.row:last-child {
  border-bottom: none;
}
.footer {
  display: flex;
  justify-content: flex-end;
}
.reset {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: transparent;
  padding: 8px 18px;
  font-weight: 600;
}
</style>
