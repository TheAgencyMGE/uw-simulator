/** Which quality a computer starts on, and when to move to another one while playing. The player's own choice in the settings always wins. */
export type Tier = 'low' | 'medium' | 'high';
export const VIEW: Record<Tier, number> = { low: 560, medium: 900, high: 1300 };
const ORDER: Tier[] = ['low', 'medium', 'high'];
const NONE = /swiftshader|llvmpipe|software|basic render/i;
const WEAK = /mali|adreno|powervr|\bhd graphics\b|geforce ([89]\d{3}|gts? ?\d|[2-9]\d\dm?\b)|radeon hd|quadro k|mesa intel\(r\) hd/i;
const STRONG = /\brtx\b|gtx (10[678]0|16[56]0)|radeon(\(tm\))? (rx )?(5[5-9]|6[4-9]|7[6-9]|9\d)\d\d\b|radeon pro w|arc(\(tm\))? [ab][57]\d\d|apple m\d+ (pro|max|ultra)/i;
/** The name of the graphics chip, or nothing where the browser hides it. */
export function chip(gl: WebGLRenderingContext | WebGL2RenderingContext): string { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''); } catch { return ''; } }
export function guess(name: string, cores = 4, gb = 8): Tier { if (NONE.test(name) || cores <= 2 || gb <= 2) return 'low'; if (STRONG.test(name)) return cores >= 6 && gb >= 8 ? 'high' : 'medium'; return WEAK.test(name) ? 'low' : 'medium'; }
/** Moves one step at a time and slowly. Resolution gives way first: a step down needs the lowest resolution and 8 seconds in a row under 30 frames, a step up 40 seconds with time to spare. A step up that had to be taken back is not tried again. */
export class Governor {
  private bad = 0; private good = 0; private top = 2; private rose = false; private rest = 0;
  /** ms: smoothed frame time; cpu: the script's part of it; ratio: share of full resolution in use. Returns the quality to change to, if any. */
  step(now: Tier, ms: number, cpu: number, ratio: number, dt: number): Tier | null {
    if (this.rest > 0) { this.rest -= dt; return null; }
    const i = ORDER.indexOf(now); this.bad = ms > 34 && ratio <= .66 ? this.bad + dt : Math.max(0, this.bad - dt * 2); this.good = ms < 17.4 && cpu < 7 && ratio >= 1 ? this.good + dt : 0;
    if (this.bad > 8 && i > 0) { if (this.rose) this.top = i - 1; this.reset(); this.rose = false; return ORDER[i - 1]; }
    if (this.good > 40 && i < this.top) { this.reset(); this.rose = true; return ORDER[i + 1]; }
    return null;
  }
  /** After a change or a loading screen, the next seconds say nothing about speed. */
  reset(rest = 6) { this.bad = this.good = 0; this.rest = rest; }
}
