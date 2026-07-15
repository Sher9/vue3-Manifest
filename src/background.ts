// Manifest V3 后台服务进程（service worker，ES module）。
// 负责：安装时注册右键菜单；点击菜单时打开计算器弹窗。

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'fin-open',
    title: '打开金融高精度计算器',
    contexts: ['all'],
  })
  chrome.contextMenus.create({
    id: 'fin-selection',
    title: '用选中数字计算',
    contexts: ['selection'],
  })
})

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === 'fin-selection' && info.selectionText) {
    chrome.storage.local.set({ finSelected: info.selectionText })
  }
  if (info.menuItemId === 'fin-open' || info.menuItemId === 'fin-selection') {
    if (chrome.action && typeof chrome.action.openPopup === 'function') {
      void chrome.action.openPopup()
    }
  }
})
