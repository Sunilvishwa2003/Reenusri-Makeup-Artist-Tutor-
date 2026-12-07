"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { cleanCmsMediaReconciliation, scanCmsMediaReconciliation, type ReconciliationCandidate, type ReconciliationFormResult } from "@/lib/cms/media-reconciliation-actions";

function Candidate({ candidate }: Readonly<{ candidate: ReconciliationCandidate }>) {
  const eligible = candidate.safe && candidate.action !== "manual_review";
  return <li className="rounded-lg border border-line bg-background p-3 text-sm [overflow-wrap:anywhere]">
    <label className="flex items-start gap-3">
      <input className="mt-1 size-4 shrink-0 accent-action" disabled={!eligible} name="candidates" type="checkbox" value={candidate.key} />
      <span className="min-w-0"><span className="font-semibold text-inverse">{eligible ? "Safe cleanup available" : "Manual review required"}</span><br />
        <span className="text-muted">{candidate.path} · {candidate.provider} · {candidate.references} reference{candidate.references === 1 ? "" : "s"}</span><br />
        <span className="text-muted">State: {candidate.status}{candidate.operation_at ? ` · Recorded: ${candidate.operation_at}` : ""}{candidate.upload_id ? ` · Upload: ${candidate.upload_id}` : ""}</span><br />
        <span className="text-muted">{candidate.reason}</span></span>
    </label>
  </li>;
}

export function MediaReconciliation() {
  const [scan, submitScan, scanning] = useActionState<ReconciliationFormResult, FormData>(scanCmsMediaReconciliation, {});
  const [cleanup, submitCleanup, cleaning] = useActionState<ReconciliationFormResult, FormData>(cleanCmsMediaReconciliation, {});
  const candidates = scan.candidates ?? [];
  return <section className="mt-5 border-t border-line pt-5" aria-labelledby="media-reconciliation-heading">
    <h2 className="font-display text-2xl text-inverse" id="media-reconciliation-heading">Media reconciliation</h2>
    <p className="mt-1 text-sm text-muted">Scan is read-only. Cleanup can only run for checked items that are still unreferenced when the server re-checks them.</p>
    <form action={submitScan} className="mt-3 flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm font-medium">Grace period (hours)<input className="min-h-11 w-28 rounded-md border border-control bg-background px-3" defaultValue="24" max="336" min="1" name="grace_hours" required type="number" /></label>
      <Button disabled={scanning} size="sm" type="submit" variant="outline">{scanning ? "Scanning…" : "Run dry-run scan"}</Button>
    </form>
    {scan.error && <p className="mt-2 text-sm text-error" role="alert">{scan.error}</p>}
    {scan.candidates && <form action={submitCleanup} className="mt-4 space-y-3">
      <input name="grace_hours" type="hidden" value={scan.graceHours ?? 24} />
      {!candidates.length ? <p className="text-sm text-muted" role="status">No expired, stuck, or missing-provider records were found.</p> : <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">{candidates.map(candidate => <Candidate candidate={candidate} key={candidate.key} />)}</ul>}
      {candidates.some(candidate => candidate.safe && candidate.action !== "manual_review") && <>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input className="size-4 shrink-0 accent-action" name="confirm" required type="checkbox" /> I understand selected files will be permanently removed only after a second safety check.</label>
        <Button disabled={cleaning} size="sm" type="submit" variant="outline">{cleaning ? "Cleaning…" : "Clean selected safe items"}</Button>
      </>}
      {cleanup.error && <p className="text-sm text-error" role="alert">{cleanup.error}</p>}
      {cleanup.message && <p className="text-sm text-text" role="status">{cleanup.message}</p>}
      {cleanup.outcomes && <ul className="space-y-1 text-sm [overflow-wrap:anywhere]">{cleanup.outcomes.map(item => <li key={item.key}>{item.key}: {item.message}</li>)}</ul>}
    </form>}
  </section>;
}
