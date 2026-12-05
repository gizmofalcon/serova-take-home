/* Sage's orb, drawn live: a sphere of slowly turning viridian cloud, the way voice assistants show they're there, with
   Serova's stripes as faint slices through it. A small WebGL fragment shader (no library) paints warped noise on the
   sphere's surface, lights it from the top left and darkens its rim; the outline drifts a little, like something
   alive, and the whole orb breathes at six breaths a minute (four seconds in, six out).

   - Every orb on the page shares one clock and one energy, so two orbs at the same moment look the same and the hero
     orb can hand over to a smaller one without a jump. Energy (0 to 1) quickens the cloud and the drift: the shell
     raises it while Sage is reading, answering or following, and a little when an orb is pointed at.
   - cut (0 to 1) is how deeply Serova's stripes slice the orb: faint at rest.

   It returns null where WebGL isn't available; the caller keeps the flat mark then. */
import { MARK_BOX, MARK_STRIPES } from '../components/markPaths';

export type Fluid = {
  setCut: (cut: number) => void;
  pause: () => void;
  play: () => void;
  stop: () => void;
};

export const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/** Smooth 3D gradient noise and a three-octave fbm of it, for the orbs and the sign-in's field (pages/loginField.ts). */
export const NOISE = `
vec3 hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
}

// gradient noise, smooth everywhere (quintic easing between lattice points)
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash3(i), f);
  float b = dot(hash3(i + vec3(1.0, 0.0, 0.0)), f - vec3(1.0, 0.0, 0.0));
  float c = dot(hash3(i + vec3(0.0, 1.0, 0.0)), f - vec3(0.0, 1.0, 0.0));
  float d = dot(hash3(i + vec3(1.0, 1.0, 0.0)), f - vec3(1.0, 1.0, 0.0));
  float e = dot(hash3(i + vec3(0.0, 0.0, 1.0)), f - vec3(0.0, 0.0, 1.0));
  float g = dot(hash3(i + vec3(1.0, 0.0, 1.0)), f - vec3(1.0, 0.0, 1.0));
  float h = dot(hash3(i + vec3(0.0, 1.0, 1.0)), f - vec3(0.0, 1.0, 1.0));
  float k = dot(hash3(i + vec3(1.0, 1.0, 1.0)), f - vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += amp * noise(p);
    p = p * 2.02 + vec3(1.7, 9.2, 3.1);
    amp *= 0.5;
  }
  return sum;
}
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;
uniform float uTime;
uniform float uBreath;
uniform float uEnergy;
uniform float uCut;
uniform vec2 uBands[8];
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uLight;
uniform vec3 uMist;

${NOISE}

// 1 inside one of the mark's eight stripes, 0 in the gaps between them (y runs -1 at the bottom to 1 at the top)
float stripes(float y, float aa) {
  float inside = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 band = uBands[i];
    inside = max(inside, smoothstep(band.x - aa, band.x + aa, y) * (1.0 - smoothstep(band.y - aa, band.y + aa, y)));
  }
  return inside;
}

void main() {
  vec2 p = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  float px = 2.0 / uSize.x;
  float d = length(p);

  // the outline drifts a little, and a breath swells it
  float angle = atan(p.y, p.x);
  float drift = noise(vec3(cos(angle) * 1.2, sin(angle) * 1.2, uTime * 0.3)) * (0.035 + 0.035 * uEnergy);
  float radius = 0.8 * (1.0 + 0.045 * uBreath) * (1.0 + drift);
  float alpha = 1.0 - smoothstep(radius - px, radius + px, d);
  if (alpha <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // a sphere: its surface, for cloud that wraps round it, and for light
  vec2 q = p / radius;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 n = vec3(q, z);

  // two layers of soft cloud on the surface, turning slowly at different speeds, warped by more cloud: big, blurred
  // shapes rather than detail, so it reads as something calm moving inside rather than a texture
  float t = uTime * 0.05;
  vec3 s = vec3(cos(t) * n.x + sin(t) * n.z, n.y, -sin(t) * n.x + cos(t) * n.z) * 0.85;
  vec3 warp = vec3(fbm(s + vec3(0.0, 0.0, t * 2.0)), fbm(s + vec3(5.2, 1.3, -t * 1.7)), fbm(s + vec3(2.1, 7.3, t * 1.3)));
  float near = fbm(s * 0.9 + warp * 1.2);
  vec3 r = vec3(cos(-t * 0.6) * n.x + sin(-t * 0.6) * n.z, n.y, -sin(-t * 0.6) * n.x + cos(-t * 0.6) * n.z) * 0.6;
  float far = fbm(r + vec3(9.1, 3.7, t * 0.8) + warp * 0.6);
  float f = clamp(mix(near, far, 0.4) * 1.5 + 0.56, 0.0, 1.0);

  vec3 colour = mix(uDeep, uMid, smoothstep(0.0, 0.42, f));
  colour = mix(colour, uLight, smoothstep(0.3, 0.72, f));
  colour = mix(colour, uMist, smoothstep(0.58, 1.0, f) * 0.9);

  // lit from the top left, deeper toward the rim
  float lit = clamp(dot(n, normalize(vec3(-0.45, 0.55, 0.7))), 0.0, 1.0);
  colour = mix(colour, uDeep, (1.0 - lit) * 0.22);
  colour = mix(colour, uMist, pow(lit, 3.0) * 0.16);
  colour = mix(colour, uDeep, pow(1.0 - z, 2.2) * 0.22);

  // Serova's stripes: faint slices at rest, the whole shape once it has flown into the button
  alpha *= mix(1.0, stripes(q.y, px / radius), uCut);
  gl_FragColor = vec4(colour * alpha, alpha);
}
`;

/** The mark's eight stripes as bands from -1 (bottom) to 1 (top), read from the brand's own paths. */
function bands(): Float32Array {
  const out = new Float32Array(16);
  MARK_STRIPES.slice(0, 8).forEach((d, i) => {
    const ys = (d.match(/-?[\d.]+/g) ?? []).map(Number).filter((_, k) => k % 2 === 1);
    out[i * 2] = 1 - (2 * Math.max(...ys)) / MARK_BOX;
    out[i * 2 + 1] = 1 - (2 * Math.min(...ys)) / MARK_BOX;
  });
  return out;
}

/** A token's OKLCH colour as sRGB from 0 to 1, for the shader. */
export function rgbOf(element: Element, token: string, fallback: [number, number, number]): [number, number, number] {
  const m = getComputedStyle(element).getPropertyValue(token).match(/oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)/);
  if (!m) return fallback;
  const [L, C, h] = [Number(m[1]) / 100, Number(m[2]), (Number(m[3]) * Math.PI) / 180];
  const [a, b] = [C * Math.cos(h), C * Math.sin(h)];
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ];
  return linear.map((c) => {
    const v = Math.min(1, Math.max(0, c));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  }) as [number, number, number];
}

/* The clock and energy every orb shares. Each frame, the first orb to draw moves them on; the rest read them. */
const sage = { time: 7, energy: 0, target: 0, at: 0 };

function advance(now: number) {
  if (sage.at === 0) sage.at = now;
  const dt = Math.min(0.05, (now - sage.at) / 1000);
  if (dt <= 0) return;
  sage.at = now;
  sage.energy += (sage.target - sage.energy) * (1 - Math.exp(-dt * 2.5));
  sage.time += dt * (1 + 1.6 * sage.energy);
}

/** How stirred Sage is just now, from 0 to 1, for anything else that moves with its mood (the sign-in's field). */
export const sageEnergy = () => sage.energy;

/** How stirred every orb is, from 0 (at rest) to 1 (reading): it eases there rather than jumping. */
export function setSageEnergy(target: number) {
  sage.target = target;
}

/** Six breaths a minute: 0 to 1 over four seconds, back over six, eased like a breath. */
function breathAt(seconds: number): number {
  const phase = (seconds % 10) / 10;
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  return phase < 0.4 ? ease(phase / 0.4) : 1 - ease((phase - 0.4) / 0.6);
}

export function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  if (import.meta.env.DEV) console.warn('Sage’s orb: the shader didn’t compile, so the flat mark stands in.', gl.getShaderInfoLog(shader));
  return null;
}

export function startFluid(canvas: HTMLCanvasElement, { size, still, cut }: { size: number; still: boolean; cut: number }): Fluid | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // one triangle that covers the canvas
  const triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const [uSize, uTime, uBreath, uEnergy, uCut] = ['uSize', 'uTime', 'uBreath', 'uEnergy', 'uCut'].map(at);
  gl.uniform2fv(at('uBands'), bands());
  gl.uniform3fv(at('uDeep'), rgbOf(canvas, '--orb-deep', [0.13, 0.33, 0.27]));
  gl.uniform3fv(at('uMid'), rgbOf(canvas, '--v', [0.18, 0.43, 0.35]));
  gl.uniform3fv(at('uLight'), rgbOf(canvas, '--orb-light', [0.7, 0.85, 0.79]));
  gl.uniform3fv(at('uMist'), rgbOf(canvas, '--orb-mist', [0.96, 0.97, 0.94]));
  gl.clearColor(0, 0, 0, 0);

  // sized from the orb's size rather than the layout, which may not have drawn it yet
  const fit = () => {
    const side = Math.round(size * Math.min(2, devicePixelRatio || 1));
    if (canvas.width !== side) canvas.width = canvas.height = side;
    gl.viewport(0, 0, side, side);
    gl.uniform2f(uSize, side, side);
  };

  let cutNow = cut;
  let frame = 0;
  let playing = false;

  const draw = (now: number) => {
    if (!still) advance(now);
    gl.uniform1f(uTime, sage.time);
    gl.uniform1f(uBreath, still ? 0 : breathAt(now / 1000));
    gl.uniform1f(uEnergy, sage.energy);
    gl.uniform1f(uCut, cutNow);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    draw(now);
    frame = requestAnimationFrame(loop);
  };
  const play = () => {
    if (playing || still) return;
    playing = true;
    frame = requestAnimationFrame(loop);
  };
  const pause = () => {
    playing = false;
    cancelAnimationFrame(frame);
  };
  const onResize = () => {
    fit();
    if (!playing) draw(performance.now());
  };

  fit();
  draw(performance.now());
  play();
  addEventListener('resize', onResize);

  return {
    setCut: (next) => {
      cutNow = next;
      if (!playing) draw(performance.now());
    },
    pause,
    play,
    // frees what it made, but keeps the context: React can mount the same canvas again (and does, in development)
    stop: () => {
      pause();
      removeEventListener('resize', onResize);
      gl.deleteBuffer(triangle);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}
