const key = 'rkive-tab';
let root: Promise<string> | undefined;

function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

// Duplicating a tab can copy sessionStorage. Only the first live document
// may reuse its cookie path; a reload releases the lock on pagehide.
function claim(id: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    navigator.locks.request(`rkive:${id}`, { ifAvailable: true }, lock => {
      resolve(!!lock);
      if (lock) return new Promise<void>(release => {
        window.addEventListener('pagehide', () => release(), { once: true });
      });
    }).catch(reject);
  });
}

async function initialize() {
  let id = sessionStorage.getItem(key);
  if (!id || !/^[0-9a-f]{32}$/.test(id)) id = newId();
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  // Without Web Locks, only a reload can safely reuse a copied ID.
  const available = navigator.locks ? await claim(id) : navigation?.type === 'reload';
  if (!available) {
    sessionStorage.removeItem('authState');
    sessionStorage.removeItem('rkive-status-start');
    id = newId();
    if (navigator.locks) await claim(id);
  }
  sessionStorage.setItem(key, id);
  return `${process.env.NEXT_PUBLIC_HOST || ''}/api/tabs/${id}`;
}

export function tabApiRoot() {
  return root ??= initialize();
}
