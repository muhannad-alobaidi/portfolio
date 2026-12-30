// The app is written for phones, where a style may be a list. Plain web elements
// only take one object, so lists that reach one are merged here.
const isList = (s) => Array.isArray(s) || (s && typeof s === 'object' && '0' in s)
const flatten = (s) => {
  if (!isList(s)) return s
  const out = {}
  for (const [k, v] of Object.entries(s)) Object.assign(out, /^\d+$/.test(k) ? flatten(v) : { [k]: v })
  return out
}
const fix = (type, props) =>
  typeof type === 'string' && props && isList(props.style) ? { ...props, style: flatten(props.style) } : props

const React = require('react')
if (!React.__demoStyles) {
  React.__demoStyles = true
  const create = React.createElement
  React.createElement = (type, props, ...children) => create(type, fix(type, props), ...children)
  const clone = React.cloneElement
  React.cloneElement = (el, props, ...children) => clone(el, fix(el?.type, props), ...children)
  for (const runtime of [require('react/jsx-runtime'), require('react/jsx-dev-runtime')]) {
    for (const name of ['jsx', 'jsxs', 'jsxDEV']) {
      const original = runtime[name]
      if (original) runtime[name] = (type, props, ...rest) => original(type, fix(type, props), ...rest)
    }
  }
}

// On a phone, later siblings paint on top. On the web a plain <svg> falls behind a
// positioned one (the blurred glass under the back arrow), unless it is positioned too.
const css = document.createElement('style')
css.textContent = 'svg{position:relative}::-webkit-scrollbar{display:none}*{scrollbar-width:none;-webkit-tap-highlight-color:transparent}html,body{overscroll-behavior:none}'
document.head.appendChild(css)
