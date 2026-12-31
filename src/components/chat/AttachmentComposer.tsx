import { useEffect } from "react";
import { Loader2, Send, Square, Trash2 } from "lucide-react";
import { useVoiceRecorder, voiceIssueText } from "@/hooks/useVoiceRecorder";
import { MAX_VOICE_SECONDS, type ChatMedia } from "@/lib/chatMedia";

interface AttachmentComposerProps {
  /** Photo to confirm; without it, a voice message is recorded. */
  photo?: ChatMedia;
  onSend: (media: ChatMedia) => void;
  onClose: () => void;
}

const ROUND = "w-12 h-12 shrink-0 flex items-center justify-center rounded-full";
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Takes the place of the text box: check the photo or the recording, then send or discard it. */
export function AttachmentComposer({ photo, onSend, onClose }: AttachmentComposerProps) {
  return photo ? (
    <div className="flex items-center gap-3">
      <DiscardButton onClick={onClose} />
      <img src={photo.url} alt="Your photo" className="h-24 flex-1 min-w-0 object-contain rounded-xl" />
      <SendButton label="Send photo" onClick={() => onSend(photo)} />
    </div>
  ) : (
    <VoiceComposer onSend={onSend} onClose={onClose} />
  );
}

function VoiceComposer({ onSend, onClose }: Omit<AttachmentComposerProps, "photo">) {
  const { state, elapsed, issue, recording, start, stop } = useVoiceRecorder(MAX_VOICE_SECONDS);

  useEffect(() => {
    void start();
    // Record as soon as the member taps the microphone; the hook releases it on close.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = () => {
    if (!recording) return;
    const { blob, mime, ext, seconds } = recording;
    // The hook revokes its own link when this closes: the message needs another.
    onSend({ type: "audio", blob, mime, ext, seconds, url: URL.createObjectURL(blob) });
  };

  if (issue) {
    const text = voiceIssueText(issue);
    return (
      <div className="flex items-center gap-3" role="alert">
        <div className="flex-1 min-w-0 text-sm">
          <p className="font-semibold text-foreground">{text.title}</p>
          <p className="text-muted-foreground">{text.detail}</p>
        </div>
        <button onClick={onClose} className="px-4 py-2 rounded-full bg-muted text-sm font-semibold text-foreground">Close</button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <DiscardButton onClick={onClose} />
      <div className="flex-1 min-w-0 flex items-center justify-center gap-2 text-sm text-foreground">
        {recording ? (
          <audio controls src={recording.url} className="w-full h-11" aria-label="Your recording" />
        ) : state === "recording" ? (
          <>
            <span className="w-2.5 h-2.5 rounded-full bg-destructive animate-pulse" />
            Recording {clock(elapsed)} / {clock(MAX_VOICE_SECONDS)}
          </>
        ) : (
          <><Loader2 className="w-4 h-4 animate-spin" /> {state === "processing" ? "Preparing…" : "Starting the microphone…"}</>
        )}
      </div>
      {recording ? (
        <SendButton label="Send voice message" onClick={send} />
      ) : (
        <button onClick={stop} disabled={state !== "recording"} className={`${ROUND} bg-destructive text-destructive-foreground disabled:opacity-40`} aria-label="Stop recording">
          <Square className="w-5 h-5 fill-current" />
        </button>
      )}
    </div>
  );
}

function DiscardButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className={`${ROUND} bg-muted text-foreground`} aria-label="Discard">
      <Trash2 className="w-5 h-5" />
    </button>
  );
}

function SendButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`${ROUND} bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-lg shadow-primary/30`} aria-label={label}>
      <Send className="w-5 h-5" />
    </button>
  );
}
