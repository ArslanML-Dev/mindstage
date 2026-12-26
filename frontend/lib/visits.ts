/**
 * Counts page visits in PostHog (EU), and nothing else. No PostHog script is loaded, so there is no recording, no clicks, no typed
 * text and no cookie. A visit is one random number kept in memory until the tab closes: it can't be tied to a person or to a next visit.
 * Class codes are cut out of the address. Anyone whose browser asks not to be tracked isn't counted.
 */
export const POSTHOG_HOST = "https://eu.i.posthog.com";
const TOKEN = "phc_vvKYAQdo5yygWYNp39a84QG3R2XJFw4R6pnc3WbvojAH"; // public by design: it can only add events
let visit = "";

export const plainPath = (path: string) => path.replace(/^\/(board|teach|class)\/(?!overview(?:\/|$))[^/]+/, "/$1/CODE");

export function countVisit(path: string) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (process.env.NODE_ENV !== "production" || location.hostname === "localhost" || nav.webdriver || nav.globalPrivacyControl || nav.doNotTrack === "1") return;
  visit ||= crypto.randomUUID();
  const page = plainPath(path);
  void fetch(`${POSTHOG_HOST}/i/v0/e/`, {
    method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: TOKEN, event: "$pageview", distinct_id: visit, properties: {
      app: "mindstage", $current_url: `${location.origin}${page}`, $host: location.host, $pathname: page,
      $process_person_profile: false, $geoip_disable: true, $ip: "0.0.0.0" } }),
  }).catch(() => { /* blocked or offline: not counted */ });
}
