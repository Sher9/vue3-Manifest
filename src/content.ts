// 内容脚本：在任意页面右下角注入悬浮按钮，点击后加载计算器面板（iframe -> panel.html）。
// 注意：本文件保持零依赖、零 import，以兼容 Manifest V3 的经典内容脚本加载方式。

;(() => {
  const w = window as unknown as { __finCalcFab?: boolean }
  if (w.__finCalcFab) return
  w.__finCalcFab = true

  const fab = document.createElement('div')
  fab.textContent = '🧮'
  fab.title = '金融高精度计算器'
  Object.assign(fab.style, {
    position: 'fixed',
    right: '20px',
    bottom: '20px',
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    background: '#1f4e9e',
    color: '#fff',
    fontSize: '22px',
    lineHeight: '48px',
    textAlign: 'center',
    boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
    cursor: 'pointer',
    zIndex: '2147483646',
    userSelect: 'none',
  })

  let panel: HTMLIFrameElement | null = null

  fab.addEventListener('click', () => {
    if (panel) {
      panel.remove()
      panel = null
      return
    }
    panel = document.createElement('iframe')
    panel.src = chrome.runtime.getURL('panel.html')
    Object.assign(panel.style, {
      position: 'fixed',
      right: '20px',
      bottom: '76px',
      width: '392px',
      height: '600px',
      maxHeight: '90vh',
      border: '1px solid rgba(0,0,0,0.15)',
      borderRadius: '14px',
      boxShadow: '0 10px 40px rgba(0,0,0,0.35)',
      zIndex: '2147483647',
      background: '#fff',
    })
    document.body.appendChild(panel)
  })

  document.body.appendChild(fab)
})()
