// Sentry's config extends Expo's default and adds debug IDs, so production
// stack traces can be matched to uploaded source maps.
const { getSentryExpoConfig } = require('@sentry/react-native/metro')
const { withUniwindConfig } = require('uniwind/metro')

// npm keeps expo-router in mobile/node_modules (the admin and mobile apps pin
// different react-dom versions, so the mobile tree cannot be hoisted), but the
// Expo CLI's typed-routes generator is hoisted to the repository root and needs
// to require expo-router. Without this, `expo start` fails with "Cannot find
// module 'expo-router/internal/testing'". Metro loads this file before it
// generates route types.
const path = require('node:path')
const Module = require('node:module')
const mobileModules = path.join(__dirname, 'node_modules')
const nodePath = (process.env.NODE_PATH ?? '').split(path.delimiter).filter(Boolean)
if (!nodePath.includes(mobileModules)) {
  process.env.NODE_PATH = [mobileModules, ...nodePath].join(path.delimiter)
  Module._initPaths()
}

const config = getSentryExpoConfig(__dirname)

module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  dtsFile: './src/uniwind-types.d.ts',
})
