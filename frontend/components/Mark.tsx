/** The logo: an M that is an open book, with a flame where its pages meet. The same drawing is in `app/icon.svg`. */
export default function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path fill="var(--sign)" d="M6 30C26 29 42 36 50 55C58 36 74 29 94 30V94H78V68C78 59 73.5 53 67 50C63 59 57.5 71 50 83C42.5 71 37 59 33 50C26.5 53 22 59 22 68V94H6Z" />
      <path className="flame" fill="var(--flame)" d="M51 2C52 13 63.5 19 63.5 30.5C63.5 37 58 40 50 44C42 40 36.5 37 36.5 30.5C36.5 20 47.5 15 51 2Z" />
    </svg>
  );
}
