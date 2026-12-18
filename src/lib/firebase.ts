import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

import { ACCOUNT_FIREBASE, ACCOUNT_GOOGLE_CLIENT_ID, LIBRARY_FIREBASE } from "./firebase-projects";

/** The account project: sign-in, new uploads, subscriptions and everything else. */
export const firebaseConfig = ACCOUNT_FIREBASE;
export const GOOGLE_CLIENT_ID: string = ACCOUNT_GOOGLE_CLIENT_ID;

let _app: FirebaseApp | undefined;

export function firebaseApp(): FirebaseApp {
  if (!_app) _app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return _app;
}

/** Always use these getters — never Proxy wrappers — with doc()/collection()/ref(). */
export const getDb = (): Firestore => getFirestore(firebaseApp());

let _library: FirebaseApp | undefined;
/** The earlier project, never signed in to: activity log and the movies uploaded before the move. */
export const getLibraryDb = (): Firestore => {
  if (!_library) _library = getApps().find((a) => a.name === "library") ?? initializeApp(LIBRARY_FIREBASE, "library");
  return getFirestore(_library);
};
export const getFbAuth = (): Auth => getAuth(firebaseApp());
export const getFbStorage = (): FirebaseStorage => getStorage(firebaseApp());

export async function initAnalytics() {
  if (typeof window === "undefined") return;
  try {
    const { getAnalytics, isSupported } = await import("firebase/analytics");
    if (await isSupported()) getAnalytics(firebaseApp());
  } catch {
    /* analytics must never break rendering */
  }
}

export { ADMIN_EMAIL, ADMIN_PHONE, digitsOnly, phoneToAuthEmail } from "./admin-identity";
