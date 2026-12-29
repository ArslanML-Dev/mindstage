/** Called once each morning by Vercel (vercel.json), so the free API server is up before the first class. After that it keeps itself awake. */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const ok = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/api/health`, { cache: "no-store", signal: AbortSignal.timeout(55_000) }).then((r) => r.ok, () => false);
  return Response.json({ awake: ok }, { status: ok ? 200 : 503 });
}
