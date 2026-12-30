class Provider { static credential() { return {} } static credentialFromError() { return null } addScope() {} setCustomParameters() {} }
const off = async () => { throw new Error('demo') }
module.exports = { __esModule: true, GoogleAuthProvider: Provider, OAuthProvider: Provider, PhoneAuthProvider: Provider, EmailAuthProvider: Provider, onAuthStateChanged: () => () => {}, signOut: async () => {}, sendPasswordResetEmail: off, sendEmailVerification: off, updateProfile: off, deleteUser: off, reload: off }
