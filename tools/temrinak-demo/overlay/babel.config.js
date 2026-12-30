module.exports = (api) => {
  api.cache(true)
  return {
    presets: [['babel-preset-expo', { unstable_transformImportMeta: true }]],
    env: { production: { plugins: ['transform-remove-console'] } },
  }
}
