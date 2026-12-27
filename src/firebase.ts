import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const app = initializeApp({
  apiKey: firebaseConfig.apiKey,
  authDomain: firebaseConfig.authDomain,
  projectId: firebaseConfig.projectId,
  storageBucket: firebaseConfig.storageBucket,
  messagingSenderId: firebaseConfig.messagingSenderId,
  appId: firebaseConfig.appId,
});

export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User> {
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    const target = window.location.href.replace('://127.0.0.1', '://localhost');
    throw new Error(`Bitte öffne die App über ${target}, damit Google Sign-In funktioniert.`);
  }
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: 'get' | 'list' | 'create' | 'update' | 'delete' | 'write';
  path: string;
  uid: string | null;
}

export function formatFirestoreError(
  error: unknown,
  operationType: FirestoreErrorInfo['operationType'],
  path: string,
): string {
  const message = error instanceof Error ? error.message : String(error);
  const info: FirestoreErrorInfo = {
    error: message,
    operationType,
    path,
    uid: auth.currentUser?.uid ?? null,
  };
  console.error('[DANCE OS Firestore]', JSON.stringify(info));
  if (/permission-denied|insufficient permissions/i.test(message)) {
    return 'Keine Berechtigung für diese Aktion in dieser Organisation (Rollenprüfung durch Firestore Security Rules).';
  }
  return message;
}
