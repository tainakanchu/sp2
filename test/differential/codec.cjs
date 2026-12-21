// Encodes values to JSON-safe form and back, keeping undefined, -0, NaN,
// Infinity, holes, Date, RegExp, own "__proto__" keys and key order.
// Returns undefined from encode for values it cannot represent (functions,
// class instances, symbols).
const SKIP = Symbol("skip");
function enc(v, seen = new Set()) {
  if (v === undefined) return { $: "u" };
  if (typeof v === "number") {
    if (Object.is(v, -0)) return { $: "-0" };
    if (!Number.isFinite(v)) return { $: "n", v: String(v) };
    return v;
  }
  if (v === null || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v !== "object") throw SKIP;
  if (seen.has(v)) throw SKIP;
  seen.add(v);
  try {
    if (v instanceof Date) return { $: "d", v: v.getTime() };
    if (v instanceof RegExp) return { $: "r", s: v.source, f: v.flags };
    if (Array.isArray(v)) {
      if (Object.getPrototypeOf(v) !== Array.prototype) throw SKIP;
      const items = [];
      for (let i = 0; i < v.length; i++)
        items.push(i in v ? enc(v[i], seen) : { $: "h" });
      return { $: "a", v: items };
    }
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) throw SKIP;
    if (Object.getOwnPropertySymbols(v).length) throw SKIP;
    return {
      $: "o",
      np: proto === null,
      v: Object.keys(v).map((k) => [k, enc(v[k], seen)]),
    };
  } finally {
    seen.delete(v);
  }
}
function encode(v) {
  try {
    return enc(v);
  } catch (e) {
    if (e === SKIP) return undefined;
    throw e;
  }
}
function decode(x) {
  if (x === null || typeof x !== "object") return x;
  switch (x.$) {
    case "u":
      return undefined;
    case "-0":
      return -0;
    case "n":
      return Number(x.v);
    case "d":
      return new Date(x.v);
    case "r":
      return new RegExp(x.s, x.f);
    case "h":
      throw new Error("hole outside array");
    case "a": {
      const a = new Array(x.v.length);
      x.v.forEach((e, i) => {
        if (!(e && e.$ === "h")) a[i] = decode(e);
      });
      return a;
    }
    case "o": {
      const o = x.np ? Object.create(null) : {};
      for (const [k, e] of x.v)
        Object.defineProperty(o, k, {
          value: decode(e),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      return o;
    }
  }
  throw new Error("bad tag " + x.$);
}
module.exports = { encode, decode };
