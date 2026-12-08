/**
 * Firebase Web App Configuration (Bilio v2.1.0)
 *
 * HOW TO ACTIVATE CLOUD SYNC & GOOGLE SIGN-IN:
 * 1. Open https://console.firebase.google.com/ and create a free Spark project.
 * 2. Enable Authentication -> Sign-in method -> Google.
 * 3. Create a Cloud Firestore database and paste the rules from `firestore.rules`.
 * 4. Add your GitHub Pages domain (e.g. `your-user.github.io`) under
 *    Authentication -> Settings -> Authorized domains.
 * 5. Register a Web App (</>) in Project Settings and paste the 6 values below.
 *
 * Note: Firebase Web API keys are public client identifiers (not secret keys).
 * Real data isolation is enforced server-side by `firestore.rules` (uid === auth.uid).
 * See `FIREBASE_SETUP.md` for the full step-by-step guide in Portuguese.
 */

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCHmrg_H62XttDSobUh4eQyNHQueB-1anA',
  authDomain: 'match-tracker-b2d8b.firebaseapp.com',
  projectId: 'match-tracker-b2d8b',
  storageBucket: 'match-tracker-b2d8b.firebasestorage.app',
  messagingSenderId: '342649750888',
  appId: '1:342649750888:web:537c92cd136222fdbd82dd',
  measurementId: 'G-DP0YNDFDE3'
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG &&
    typeof FIREBASE_CONFIG.apiKey === 'string' &&
    FIREBASE_CONFIG.apiKey.trim().length > 10 &&
    typeof FIREBASE_CONFIG.authDomain === 'string' &&
    FIREBASE_CONFIG.authDomain.trim().length > 3 &&
    typeof FIREBASE_CONFIG.projectId === 'string' &&
    FIREBASE_CONFIG.projectId.trim().length > 2 &&
    !FIREBASE_CONFIG.apiKey.includes('COLE_AQUI') &&
    !FIREBASE_CONFIG.apiKey.includes('YOUR_')
  );
}
