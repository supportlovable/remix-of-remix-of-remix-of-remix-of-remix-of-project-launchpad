import { describe, expect, it } from "vitest";
import { ACCOUNT_FIREBASE, LIBRARY_FIREBASE, isLibraryOnlyCollection, isMovieCollection, mergeLibraryRows } from "@/lib/firebase-projects";
import { firestoreFields, fromFirestoreFields } from "@/lib/firestore-rest";

describe("two Firebase projects", () => {
  it("signs in and saves on the new project, and keeps the earlier one for old movies and activity", () => {
    expect(ACCOUNT_FIREBASE.projectId).toBe("movie-max-2027");
    expect(LIBRARY_FIREBASE.projectId).toBe("luo-film-2026");
    expect(isLibraryOnlyCollection("luo_activities")).toBe(true);
    for (const name of ["luo_subscriptions", "profiles", "user_roles", "media", "episodes", "app_settings"]) {
      expect(isLibraryOnlyCollection(name)).toBe(false);
    }
    expect(isMovieCollection("media") && isMovieCollection("episodes")).toBe(true);
    expect(isMovieCollection("luo_subscriptions")).toBe(false);
  });

  it("shows movies from both projects, new uploads first", () => {
    const merged = mergeLibraryRows([{ id: "new1", title: "New upload" }], [{ id: "old1", title: "Earlier" }, { id: "old2", title: "Earlier 2" }]);
    expect(merged.map((r) => r.id)).toEqual(["new1", "old1", "old2"]);
  });

  it("lets an edit saved in the new project replace the earlier movie with the same id", () => {
    const merged = mergeLibraryRows([{ id: "old1", title: "Fixed title" }], [{ id: "old1", title: "Typo" }, { id: "old2", title: "Other" }]);
    expect(merged).toEqual([{ id: "old1", title: "Fixed title" }, { id: "old2", title: "Other" }]);
  });

  it("hides an earlier movie once it is deleted, without touching the earlier project", () => {
    const merged = mergeLibraryRows([{ id: "old1", title: "Gone", _removed: true }], [{ id: "old1", title: "Gone" }, { id: "old2", title: "Stays" }]);
    expect(merged.map((r) => r.id)).toEqual(["old2"]);
  });

  it("keeps every nested value when a record is written and read back", () => {
    const row = { title: "Kampala Nights", year: 2025, rating: 7.5, published: true, tags: ["VJ Junior", 3], meta: { a: null, b: { c: "x" } } };
    expect(fromFirestoreFields(firestoreFields(row) as Parameters<typeof fromFirestoreFields>[0])).toEqual(row);
  });
});
