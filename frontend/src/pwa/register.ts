// ── Service Worker 注册与发布版本协作 ──
let swRegistration: ServiceWorkerRegistration | null = null
let releaseVersion = ''

function readReleaseVersion(): string {
  const meta = document.querySelector('meta[name="app-release"]')
  return meta?.getAttribute('content') ?? ''
}

/** 告知 service worker 本页面加载的是哪一份发布版本，离线时按同一份取资源。 */
function announce(worker: ServiceWorker | null) {
  if (!worker || !releaseVersion) return
  worker.postMessage({ type: 'CLIENT_VERSION', version: releaseVersion })
}

export async function registerSW(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false
  }
  releaseVersion = readReleaseVersion()
  if (!releaseVersion) {
    // 开发环境没有发布标记，不注册 service worker
    return false
  }

  try {
    swRegistration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    console.log('Service Worker 已注册:', swRegistration.scope, releaseVersion)
    // 立即告知本页所属版本；等 ready 后再告知一次，覆盖首次安装尚未激活的情况。
    announce(swRegistration.active || swRegistration.waiting || swRegistration.installing)
    navigator.serviceWorker.ready.then((ready) => {
      announce(ready.active)
      // 重新注册后可能已有更新版本接管，页面仍需固定在自己加载的那份发布。
      setTimeout(() => announce(ready.active), 500)
    })
    return true
  } catch (err) {
    console.error('Service Worker 注册失败:', err)
    return false
  }
}

export async function unregisterSW(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    if (registration) {
      await registration.unregister()
      console.log('Service Worker 已注销')
      return true
    }
    return false
  } catch {
    return false
  }
}

export function getSWRegistration(): ServiceWorkerRegistration | null {
  return swRegistration
}

// ── 缓存管理 ──
export async function clearAllCaches(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration()
  const worker = registration?.active
  if (worker) {
    worker.postMessage('CLEAR_CACHES')
    return
  }
  if (!('caches' in window)) return
  const keys = await caches.keys()
  await Promise.all(keys.map((key) => caches.delete(key)))
  console.log('所有缓存已清理')
}
