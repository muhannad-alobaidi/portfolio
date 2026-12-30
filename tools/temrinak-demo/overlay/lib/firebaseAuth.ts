// Demo build: one invented guest is always signed in. No accounts, no network.
export const SOCIAL_AUTH_EXPO_GO = 'social/expo-go-unsupported'
const guest: any = { uid: 'demo', email: 'demo@example.com', emailVerified: true, getIdToken: async () => 'demo' }
const unavailable = async (..._: any[]): Promise<any> => ({ success: false, error: 'demo' })
export const signInWithEmail = unavailable
export const signUpWithEmail = unavailable
export const signInWithGoogle = unavailable
export const signInWithPhone = unavailable
export const confirmPhoneSignIn = unavailable
export const signInWithApple = unavailable
export const signOutUser = unavailable
export const onAuthStateChange = (callback: (user: any) => void) => {
  const t = setTimeout(() => callback(guest), 30)
  return () => clearTimeout(t)
}
