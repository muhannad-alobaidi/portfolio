const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
config.resolver.unstable_enablePackageExports = true
const demo = (file) => path.join(__dirname, 'demo', file)
const SWAP = {
  'expo-notifications': demo('notifications.js'),
  '@react-native-async-storage/async-storage': demo('storage.js'),
  'firebase/auth': demo('firebase-auth.js'),
}
const INERT = /^(@sentry\/|expo-iap|react-native-compressor|@react-native-google-signin|expo-apple-authentication|react-native-health-connect|firebase\/|html2canvas|jspdf)/
config.resolver.resolveRequest = (context, name, platform) => {
  const filePath = SWAP[name] ?? (INERT.test(name) ? demo('inert.js') : null)
  return filePath ? { type: 'sourceFile', filePath } : context.resolveRequest(context, name, platform)
}
module.exports = config
