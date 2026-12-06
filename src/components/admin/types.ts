/** Shared types for dashboard forms (safe to import from client and server code). */
export type FormState = { ok?: string; error?: string; at?: number };

/** A media item as shown by pickers and grids. */
export type MediaItem = { id: string; url: string; alt: string; aiGenerated: boolean; width?: number | null; height?: number | null };

export type ServerAction = (state: FormState, fd: FormData) => Promise<FormState>;
export type PlainAction = (fd: FormData) => Promise<void>;
