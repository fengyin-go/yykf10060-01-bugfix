/** 现场观察入口（/desk/）保存在本机的日志。工作台只读取，用来纳入采集点位核对。 */

export type LocalObservation = {
  id: string
  site: string
  note: string
  created: string
  point: { lat: number; lon: number; accuracy: number } | null
  /** 已纳入后写入的点位记录编号，用来避免重复登记 */
  included?: string
}

const DB_NAME = 'field-notebook-v1'
const STORE = 'observations'

function openNotebook(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('本机日志不可用'))
  })
}

export async function listLocalObservations(): Promise<LocalObservation[]> {
  if (typeof window === 'undefined' || !window.indexedDB) return []
  try {
    const db = await openNotebook()
    const rows = await new Promise<LocalObservation[]>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).getAll()
      request.onsuccess = () => resolve(request.result as LocalObservation[])
      request.onerror = () => reject(request.error)
    })
    return rows.sort((a, b) => String(b.created).localeCompare(String(a.created)))
  } catch {
    return []
  }
}

export async function getLocalObservation(id: string): Promise<LocalObservation | null> {
  try {
    const db = await openNotebook()
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(id)
      request.onsuccess = () => resolve((request.result as LocalObservation) || null)
      request.onerror = () => reject(request.error)
    })
  } catch {
    return null
  }
}

export async function markObservationIncluded(id: string, siteId: string): Promise<void> {
  const db = await openNotebook()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const request = store.get(id)
    request.onsuccess = () => {
      const row = request.result as LocalObservation | undefined
      if (row) store.put({ ...row, included: siteId })
    }
    request.onerror = () => reject(request.error)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error || new Error('本机日志不可用'))
  })
}

/** 两个标签页同时纳入同一份日志时用锁串行化，第二次进来会看到已纳入。 */
export async function withObservationLock<T>(id: string, run: () => Promise<T>): Promise<T> {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks
  if (locks) return locks.request(`local-observation:${id}`, run)
  return run()
}
