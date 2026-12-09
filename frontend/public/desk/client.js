export const $ = (id) => document.getElementById(id);
export function notify(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}
export async function api(path, data) {
  const response = await fetch(
    path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      typeof body.detail === "string"
        ? body.detail
        : `请求失败（${response.status}）`,
    );
  }
  return response.json();
}
export function action(element, event, fn) {
  let busy = false;
  element.addEventListener(event, async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    element.setAttribute("aria-busy", "true");
    try {
      await fn();
    } catch (err) {
      notify(err.message, true);
    } finally {
      busy = false;
      element.removeAttribute("aria-busy");
    }
  });
}
export function list(items, render, empty) {
  const nodes = items.map((item) => {
    const article = document.createElement("article");
    render(article, item);
    return article;
  });
  $("items").replaceChildren(...(nodes.length ? nodes : [empty]));
}

// ── 本机日志：读给工作台核对、写回工作台标为已纳入 ──
const NOTEBOOK_DB = "field-notebook-v1";

function openNotebook() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NOTEBOOK_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("observations"))
        request.result.createObjectStore("observations", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readNotebook(db) {
  return new Promise((resolve, reject) => {
    const request = db
      .transaction("observations")
      .objectStore("observations")
      .getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readLocalLogs() {
  try {
    return (await readNotebook(await openNotebook())).sort((a, b) =>
      String(b.created).localeCompare(String(a.created)),
    );
  } catch {
    return [];
  }
}

export async function markLogIncluded(id, site) {
  try {
    const db = await openNotebook();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("observations", "readwrite");
      const store = tx.objectStore("observations");
      const request = store.get(id);
      request.onsuccess = () => {
        const row = request.result;
        if (row) store.put({ ...row, included: site });
      };
      request.onerror = () => reject(request.error);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error("本机日志不可用"));
    });
  } catch {
    // 工作台核对仍然成立；标记失败不影响下一次导出的完整性
  }
}
