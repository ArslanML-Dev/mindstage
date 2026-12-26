/** Next.js draws this again for every page, which is what lets each one fade in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
