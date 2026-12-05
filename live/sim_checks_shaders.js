// live/sim_checks_shaders.js — selfCheck's parts for the shaders' sources: math the GLSL spec leaves to the driver. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, fs = require('fs'), path = require('path');
  const SOURCES = fs.readdirSync(__dirname).filter((f) => /\.js$/.test(f) && !/^sim_checks/.test(f));
  const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
  // the arguments of each call of `name` in a source, split at the call's own commas
  function callsOf(src, name) {
    const out = [], re = new RegExp('\\b' + name + '\\(', 'g');
    for (let m; (m = re.exec(src));) {
      const args = [], line = src.slice(0, m.index).split('\n').length; let depth = 0, from = re.lastIndex, i = from;
      for (; i < src.length; i++) { const ch = src[i];
        if (ch === '(') depth++;
        else if (ch === ')') { if (!depth) break; depth--; }
        else if (ch === ',' && !depth) { args.push(src.slice(from, i).trim()); from = i + 1; } }
      args.push(src.slice(from, i).trim()); out.push({ args, line });
    }
    return out;
  }
  // an edge as k·X + c of one name X, or null when it is anything else
  function linearEdge(e) {
    const m = /^(?:([\d.]+)\s*\*\s*)?([A-Za-z_][\w.]*)(?:\s*\*\s*([\d.]+))?(?:\s*([+-])\s*([\d.]+))?$/.exec(e);
    if (!m || /^[\d.]+$/.test(m[2])) return null;
    return { x: m[2], k: +(m[1] || 1) * +(m[3] || 1), c: m[4] ? (m[4] === '-' ? -1 : 1) * +m[5] : 0 };
  }
  // smoothstep with edge0 >= edge1 is undefined: two edges of one quantity that never rise (edge0 at or over edge1 for any X >= 0)
  // meet at X = 0, where a driver may answer 1 for the whole span (the slam's cracks drew a dark slab past each branch's tip)
  function fallingEdgesCheck(out) {
    for (const f of SOURCES) for (const { args, line } of callsOf(read(f), 'smoothstep')) {
      const a = linearEdge(args[0] || ''), b = linearEdge(args[1] || '');
      if (a && b && a.x === b.x && a.k >= b.k && a.c >= b.c) out.push(`shaders: ${f}:${line} smoothstep(${args[0]}, ${args[1]}, …) has edges that never rise`);
    }
  }
  // one NaN or overflowed texel of the half-float frame, blurred by the bloom, is a black square on the screen: the bright pass drops them
  function bloomGuardCheck(out) {
    const lib = read('lib.js'), at = lib.indexOf('const BRIGHT'), body = at < 0 ? '' : lib.slice(at, lib.indexOf('`;', at));
    if (!/isnan\(/.test(body) || !/isinf\(/.test(body)) out.push('shaders: the bloom\'s bright pass lets NaN or infinite texels into the blur');
  }
  SIMX.checks.add('fallingEdgesCheck', fallingEdgesCheck);
  SIMX.checks.add('bloomGuardCheck', bloomGuardCheck);
})(typeof window !== 'undefined' ? window : globalThis);
