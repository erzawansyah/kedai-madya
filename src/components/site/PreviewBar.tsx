import { Eye } from "lucide-react";

/** Sticky notice shown to signed-in admins while a changeset is overlaid on the public site. */
export function PreviewBar({ changesetId }: { changesetId: string }) {
  return (
    <div className="preview-bar" style={{ viewTransitionName: "site-preview" }} role="region" aria-label="Mode pratinjau">
      <span>
        <Eye aria-hidden="true" />
        Mode pratinjau: perubahan belum tayang
      </span>
      <span className="preview-acts">
        <a href={`/admin/perubahan/${encodeURIComponent(changesetId)}`}>Kembali ke dashboard</a>
        <a href="/api/preview?exit=1">Keluar pratinjau</a>
      </span>
    </div>
  );
}
