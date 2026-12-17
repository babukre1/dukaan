// Sentry's config extends Expo's default and adds debug IDs, so production
// stack traces can be matched to uploaded source maps.
const { getSentryExpoConfig } = require('@sentry/react-native/metro')
const { withUniwindConfig } = require('uniwind/metro')

const config = getSentryExpoConfig(__dirname)

module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  dtsFile: './src/uniwind-types.d.ts',
})
