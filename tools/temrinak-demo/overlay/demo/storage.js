// Demo build: storage that lasts as long as the page, so a visit leaves nothing behind.
const map = new Map([['language', new URLSearchParams(globalThis.location?.search ?? '').get('lang') ?? 'en']])
const store = {
  getItem: async (k) => map.get(k) ?? null,
  setItem: async (k, v) => void map.set(k, String(v)),
  removeItem: async (k) => void map.delete(k),
  mergeItem: async (k, v) => void map.set(k, JSON.stringify({ ...JSON.parse(map.get(k) ?? '{}'), ...JSON.parse(v) })),
  clear: async () => map.clear(),
  getAllKeys: async () => [...map.keys()],
  multiGet: async (ks) => ks.map((k) => [k, map.get(k) ?? null]),
  multiSet: async (rows) => rows.forEach(([k, v]) => map.set(k, v)),
  multiRemove: async (ks) => ks.forEach((k) => map.delete(k)),
}
module.exports = { __esModule: true, default: store, useAsyncStorage: () => store }
