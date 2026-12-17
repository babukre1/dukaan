import * as WebBrowser from 'expo-web-browser'

// Public pages hosted with the admin portal (admin/public). App Store and
// Play Store listings link to the same addresses.
const site = 'https://dukaanadmin.abubakr.so'
export const legalUrls = {
  privacy: `${site}/privacy`,
  terms: `${site}/terms`,
  accountDeletion: `${site}/account-deletion`,
} as const

export function openLegalPage(page: keyof typeof legalUrls) {
  return WebBrowser.openBrowserAsync(legalUrls[page])
}
