/** Windows installer on the public R2 mirror, so the download also works on independent deployments. */
export const DESKTOP_RELEASE = {
  version: "2.7.0",
  filename: "Movie max Setup.exe",
  size: 116261539,
  sourceUrl: "https://pub-12f7d967af73467f908bdcc926df41e7.r2.dev/media/admin/9c1f77f3-8b8a-43fd-ab74-b15fae638019-Movie_max_Setup_2.7.0.exe",
  url: "/api/public/desktop-installer",
} as const;

export const desktopAttachmentHeaders = () => ({
  "content-type": "application/octet-stream",
  "content-disposition": `attachment; filename="${DESKTOP_RELEASE.filename}"; filename*=UTF-8''${encodeURIComponent(DESKTOP_RELEASE.filename)}`,
  "accept-ranges": "bytes",
  "cache-control": "public, max-age=3600",
  "x-content-type-options": "nosniff",
});