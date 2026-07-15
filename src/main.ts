import { createApp } from 'vue'
import AppShell from './components/AppShell.vue'
import './styles/global.css'
import { applyTheme } from './store/settings'

applyTheme()
createApp(AppShell).mount('#app')
