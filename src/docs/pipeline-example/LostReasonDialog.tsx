'use client';

import { useId, useRef, useState } from 'react';
import type { FormEvent, ReactElement } from 'react';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Select,
  SelectItem,
  Textarea,
} from '../../index';
import { LOST_REASONS } from './deals';
import type { Deal } from './deals';

/**
 * The form inside the Dialog. The Dialog draws its content only while it is open, so the form
 * starts empty each time it asks.
 */
function ReasonForm({
  deal,
  onConfirm,
}: {
  deal: Deal;
  onConfirm: (reason: string, note: string) => void;
}) {
  const formId = useId();
  const reasonRef = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason === null) {
      setMissing(true);
      reasonRef.current?.focus();
      return;
    }
    onConfirm(reason, note.trim());
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>Lý do chốt thua</DialogTitle>
        <DialogDescription>{`Deal “${deal.title}” sẽ chuyển sang Chốt thua.`}</DialogDescription>
      </DialogHeader>
      {/* The buttons are in the footer, outside the form: "Chốt thua" names it with `form`. */}
      <form id={formId} className="pipeline-reason" onSubmit={submit} noValidate>
        <Field label="Lý do" error={missing ? 'Chọn một lý do' : undefined}>
          <Select
            ref={reasonRef}
            placeholder="Chọn lý do"
            value={reason}
            onValueChange={(value) => {
              setReason(value);
              setMissing(false);
            }}
          >
            {LOST_REASONS.map((one) => (
              <SelectItem key={one} value={one}>
                {one}
              </SelectItem>
            ))}
          </Select>
        </Field>
        <Field label="Ghi chú">
          <Textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </form>
      <DialogFooter>
        <DialogClose variant="secondary">Huỷ</DialogClose>
        <Button type="submit" form={formId} variant="danger">
          Chốt thua
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Asks why a deal was lost before it moves to "Chốt thua": open while `deal` is not `null`.
 * "Chốt thua" gives the reason and the note to `onConfirm`; "Huỷ", Esc or a press outside call
 * `onCancel`, and nothing moves.
 */
export function LostReasonDialog({
  deal,
  onConfirm,
  onCancel,
}: {
  deal: Deal | null;
  onConfirm: (reason: string, note: string) => void;
  onCancel: () => void;
}): ReactElement {
  return (
    <Dialog
      open={deal !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent>
        {deal === null ? null : <ReasonForm deal={deal} onConfirm={onConfirm} />}
      </DialogContent>
    </Dialog>
  );
}
