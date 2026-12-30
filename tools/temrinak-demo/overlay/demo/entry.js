// The page may be opened as /temrinak/index.html; the router needs a clean path.
if (location.pathname.endsWith('/index.html'))
  history.replaceState(null, '', location.pathname.slice(0, -'index.html'.length) + location.search)
require('./web-styles')
// Missing on the web, and the app compares it with a boolean to pick a direction.
require('react-native').I18nManager.isRTL = false
require('expo-router/entry')
