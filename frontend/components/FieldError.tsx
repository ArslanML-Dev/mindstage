/** What is wrong with one box and how to put it right, read out with the box itself. */
export default function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  return children ? <p id={id} className="mt-2.5 flex items-start gap-2 text-bad" role="alert"><svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v5M12 16v.1" /></svg><span>{children}</span></p> : null;
}
