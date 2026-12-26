"use client";

/** The last resort, when even the header can't be drawn. It can't count on the site's styles. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "Verdana, sans-serif", maxWidth: 560, margin: "15vh auto", padding: 20, lineHeight: 1.6 }}>
        <h1>MindStage stopped working</h1>
        <p>Your classes and answers are safe.</p>
        <button type="button" onClick={reset} style={{ font: "inherit", padding: "12px 22px", borderRadius: 14, border: 0, background: "#c4145c", color: "#fff" }}>Try again</button>
      </body>
    </html>
  );
}
