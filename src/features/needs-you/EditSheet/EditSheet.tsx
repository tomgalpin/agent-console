import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button/Button';
import type { ConfirmationGate, Draft } from '../../../state/types';
import './EditSheet.css';

interface EditSheetProps {
  gate: ConfirmationGate;
  onSave: (draft: Draft) => void;
  onClose: () => void;
}

/**
 * Editing happens in a focused sheet (D-007). A native modal <dialog> traps focus,
 * closes on Esc and makes the page behind it inert. Saving never sends: it asks the
 * agent for the next revision, which needs approving again.
 */
export function EditSheet({ gate, onSave, onClose }: EditSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const [subject, setSubject] = useState(String(gate.draft.subject ?? ''));
  const [body, setBody] = useState(String(gate.draft.body ?? ''));
  const changed = subject !== (gate.draft.subject ?? '') || body !== (gate.draft.body ?? '');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // After showModal, which moves focus to the first button (the close button).
    // React's autoFocus runs earlier, so it would be overridden; found by the e2e test.
    messageRef.current?.focus();
    return () => dialog?.close();
  }, []);

  // The browser fires `close` a moment after the dialog closes. In development,
  // StrictMode closes and reopens the dialog on mount, so that late event arrives
  // while it is open again: ignore it, or the sheet shuts as soon as it opens.
  function closed() {
    if (!ref.current?.open) onClose();
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (changed) onSave({ subject, body });
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby={titleId} onClose={closed} onCancel={onClose}>
      <form className="sheet__form" onSubmit={save}>
        <div className="sheet__head">
          <div className="sheet__titles">
            <h2 id={titleId} className="sheet__title">
              Edit the email
            </h2>
            <span className="sheet__meta">
              To {gate.target} · revision {gate.revision} → {gate.revision + 1}
            </span>
          </div>
          <button type="button" className="sheet__close" aria-label="Close without saving" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="sheet__body">
          <label className="sheet__field">
            Subject
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label className="sheet__field">
            Message
            <textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} ref={messageRef} />
          </label>
          <p className="sheet__note">
            Saving doesn’t send anything. Drafting prepares revision {gate.revision + 1}, and you approve it again.
          </p>
        </div>
        <div className="sheet__foot">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="inverse" disabled={!changed}>
            Save changes
          </Button>
        </div>
      </form>
    </dialog>
  );
}
