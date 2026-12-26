/** Works out a slider's formula, such as "20*(1-Math.exp(-x/30))". A small reader instead of `new Function`, so the page never has to
 *  allow running text as code (see the Content-Security-Policy in next.config.ts). Null for anything it doesn't know. */
const TOKEN = /\s*(Math\.(?:sin|cos|tan|sqrt|pow|PI|abs|log|exp)|x|\d+(?:\.\d+)?|\*\*|[+\-*/(),])/y;

export function evalFormula(formula: string, x: number): number | null {
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  const text = formula.trimEnd();
  while (TOKEN.lastIndex < text.length) {
    const m = TOKEN.exec(text);
    if (!m) return null;
    tokens.push(m[1]);
  }
  let at = 0;
  const take = (t: string) => { if (tokens[at] !== t) throw new Error("formula"); at++; };
  const sum = (): number => { let v = product(); while (tokens[at] === "+" || tokens[at] === "-") v = tokens[at++] === "+" ? v + product() : v - product(); return v; };
  const product = (): number => { let v = signed(); while (tokens[at] === "*" || tokens[at] === "/") v = tokens[at++] === "*" ? v * signed() : v / signed(); return v; };
  const signed = (): number => (tokens[at] === "-" ? (at++, -signed()) : tokens[at] === "+" ? (at++, signed()) : power());
  const power = (): number => { const base = one(); return tokens[at] === "**" ? (at++, base ** signed()) : base; };
  function one(): number {
    const t = tokens[at++];
    if (t === undefined) throw new Error("formula");
    if (t === "(") { const v = sum(); take(")"); return v; }
    if (t === "x") return x;
    if (t === "Math.PI") return Math.PI;
    if (t.startsWith("Math.")) {
      take("(");
      const args = [sum()];
      while (tokens[at] === ",") { at++; args.push(sum()); }
      take(")");
      return (Math[t.slice(5) as "pow"] as (...n: number[]) => number)(...args);
    }
    if (/^\d/.test(t)) return Number(t);
    throw new Error("formula");
  }
  try {
    const v = sum();
    return at === tokens.length && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}
