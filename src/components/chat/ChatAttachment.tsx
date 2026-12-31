import { useCallback, useEffect, useState } from "react";
import { EyeOff, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { chatMediaUrl, type ChatMediaType } from "@/lib/chatMedia";

interface ChatAttachmentProps {
  type: ChatMediaType;
  path?: string | null;
  /** File still on this device (message being sent). */
  localUrl?: string;
  mine: boolean;
  senderName: string;
}

/** Photo or voice message in a bubble. A received photo stays blurred until the member taps it. */
export function ChatAttachment({ type, path, localUrl, mine, senderName }: ChatAttachmentProps) {
  const [url, setUrl] = useState<string | null>(localUrl ?? null);
  const [failed, setFailed] = useState(false);
  const [revealed, setRevealed] = useState(mine);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    if (localUrl || !path) return;
    setFailed(false);
    const link = await chatMediaUrl(path);
    if (link) setUrl(link);
    else setFailed(true);
  }, [localUrl, path]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) {
    return (
      <button onClick={() => void load()} className="flex items-center gap-2 py-2 text-sm underline">
        <RefreshCw className="w-4 h-4" /> {type === "image" ? "Photo" : "Voice message"} didn't load. Try again
      </button>
    );
  }

  if (type === "audio") {
    return url
      ? <audio controls preload="metadata" src={url} onError={() => setFailed(true)} className="w-56 max-w-full h-11 my-1" aria-label="Voice message" />
      : <div className="w-56 max-w-full h-11 my-1 rounded-full bg-foreground/10 animate-pulse" />;
  }

  return (
    <>
      <button
        onClick={() => (revealed ? setOpen(true) : setRevealed(true))}
        disabled={!url}
        className="relative block w-56 max-w-full aspect-square -mx-2 my-1 rounded-xl overflow-hidden bg-foreground/10"
        aria-label={revealed ? "Open photo" : `Show the photo from ${senderName}`}
      >
        {url && (
          <img
            src={url}
            alt={revealed ? `Photo from ${mine ? "you" : senderName}` : ""}
            onError={() => setFailed(true)}
            className={`w-full h-full object-cover ${revealed ? "" : "blur-2xl scale-125"}`}
          />
        )}
        {url && !revealed && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/40 text-white text-sm font-medium">
            <EyeOff className="w-6 h-6" /> Tap to view
          </span>
        )}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl p-2" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Photo</DialogTitle>
          {url && <img src={url} alt={`Photo from ${mine ? "you" : senderName}`} className="w-full max-h-[80dvh] object-contain rounded-lg" />}
        </DialogContent>
      </Dialog>
    </>
  );
}
