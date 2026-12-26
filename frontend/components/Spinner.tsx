/** On its own, so a page that only needs this doesn't load the 3D library that GenerateProgress draws with. */
export default function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-hidden />;
}
