// Demo build: stands in for native-only packages (crash reports, purchases, sign-in…).
const anything = new Proxy(function () {}, {
  get: (_, k) => (k === 'then' || typeof k === 'symbol' ? undefined : anything),
  apply: () => anything,
  construct: () => ({}),
})
module.exports = new Proxy({}, {
  get: (_, k) => (k === '__esModule' ? true : k === 'wrap' ? (c) => c : k === 'useIAP' ? () => ({}) : anything),
})
