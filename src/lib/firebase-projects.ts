/**
 * The site runs on two Firebase projects (web configs are public by design).
 *  - ACCOUNT: sign-in, every new upload, subscriptions, settings and all other data.
 *  - LIBRARY: the earlier project. Read-only source of the movies uploaded
 *    before the move, and the place the activity log is kept.
 */
export const ACCOUNT_FIREBASE = {
  apiKey: "AIzaSyDVu1ryClgUQ-Jiu3pmGUpg6IGk9n7PnZE",
  authDomain: "movie-max-2027.firebaseapp.com",
  databaseURL: "https://movie-max-2027-default-rtdb.firebaseio.com",
  projectId: "movie-max-2027",
  storageBucket: "movie-max-2027.firebasestorage.app",
  messagingSenderId: "864214961799",
  appId: "1:864214961799:web:68d3909683cfa5defa3222",
  measurementId: "G-5DLRH3P8DR",
};

export const LIBRARY_FIREBASE = {
  apiKey: "AIzaSyBTSFk7GSITIHQ9WxSdi1BoVvcr4FXuZe0",
  authDomain: "luo-film-2026.firebaseapp.com",
  projectId: "luo-film-2026",
  storageBucket: "luo-film-2026.firebasestorage.app",
  messagingSenderId: "119968590647",
  appId: "1:119968590647:web:a0fa449f73d06f285888b2",
};

/** OAuth web client of the account project, used by Google One Tap and the Google button. */
export const ACCOUNT_GOOGLE_CLIENT_ID =
  "864214961799-dkaqn2muvtn5lc8mt5rjdofvk1cser77.apps.googleusercontent.com";

const documents = (projectId: string) => `projects/${projectId}/databases/(default)/documents`;
export const ACCOUNT_DOCS = documents(ACCOUNT_FIREBASE.projectId);
export const ACCOUNT_REST = `https://firestore.googleapis.com/v1/${ACCOUNT_DOCS}`;
export const ACCOUNT_KEY = ACCOUNT_FIREBASE.apiKey;
export const LIBRARY_REST = `https://firestore.googleapis.com/v1/${documents(LIBRARY_FIREBASE.projectId)}`;
export const LIBRARY_KEY = LIBRARY_FIREBASE.apiKey;

/** Uploaded movies: shown from both projects, written only to the account project. */
export type MovieCollection = "media" | "episodes";
export const isMovieCollection = (name: string): name is MovieCollection => name === "media" || name === "episodes";

/** Kept in the earlier project. */
export const isLibraryOnlyCollection = (name: string) => name === "luo_activities";

type AnyRow = Record<string, unknown>;
/**
 * One list out of both projects. A row in the account project replaces the
 * earlier row with the same id, and a row marked `_removed` hides it: the
 * earlier project is never written to, so edits and deletes live here.
 */
export function mergeLibraryRows<T extends AnyRow>(current: T[], earlier: T[]): T[] {
  const seen = new Set(current.map((row) => String(row["id"])));
  return [...current, ...earlier.filter((row) => !seen.has(String(row["id"])))].filter((row) => row["_removed"] !== true);
}
