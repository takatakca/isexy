/** Photos and voice messages in chat (private bucket, migration 0019). */
import { supabase } from "@/integrations/supabase/client";

export const CHAT_MEDIA_BUCKET = "isexy-chat-media";
export const MAX_VOICE_SECONDS = 60;
const MAX_SIDE = 1600;
const LINK_SECONDS = 3600;

export type ChatMediaType = "image" | "audio";

/** Message text stored with the file: inbox preview, notifications, older app versions. */
export const MEDIA_LABEL: Record<ChatMediaType, string> = { image: "📷 Photo", audio: "🎤 Voice message" };

export interface ChatMedia {
  type: ChatMediaType;
  blob: Blob;
  /** Object URL of `blob`; whoever drops the media revokes it. */
  url: string;
  mime: string;
  ext: string;
  seconds?: number;
}

/** Resized JPEG. Re-encoding also removes the location and other details phones store in photos. */
export async function prepareChatImage(file: File): Promise<ChatMedia> {
  const source = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = source;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no_canvas");
    ctx.fillStyle = "#fff"; // transparent PNGs would turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    if (!blob) throw new Error("no_blob");
    return { type: "image", blob, url: URL.createObjectURL(blob), mime: "image/jpeg", ext: "jpg" };
  } finally {
    URL.revokeObjectURL(source);
  }
}

const links = new Map<string, { url: string; until: number }>();

/** Temporary link to a file of a conversation the member is in; null when refused or offline. */
export async function chatMediaUrl(path: string): Promise<string | null> {
  const known = links.get(path);
  if (known && known.until > Date.now()) return known.url;
  const { data, error } = await supabase.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(path, LINK_SECONDS);
  if (error || !data) return null;
  links.set(path, { url: data.signedUrl, until: Date.now() + (LINK_SECONDS - 300) * 1000 });
  return data.signedUrl;
}
