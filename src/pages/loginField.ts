import { compile, NOISE, rgbOf, sageEnergy, VERTEX } from '../assistant/fluid';

/* The sign-in's background: the cloud inside Sage's orb, spread across the window in the colours of the painting it
   replaced (public/images/meadow.webp, which still shows where WebGL isn't). The same warped noise turns slowly,
   laid out loosely as that landscape was: sky blue with white wisps above, the lake's teal and the hills' greens
   through the middle, gold, orange and poppy red below, the edges between them drifting and folding. It moves with
   Sage's mood (fluid.ts), a little quicker while signing in.

   It's drawn at a third of the window's resolution and stretched, which doesn't show because it's all soft, and at
   most 30 frames a second, so a whole window of it costs little. Colours come from the --field-* tokens. */
const SCALE = 1 / 3;
const FRAME_MS = 1000 / 30;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;
uniform float uTime;
uniform vec3 uSky;
uniform vec3 uSkyLight;
uniform vec3 uCloud;
uniform vec3 uLake;
uniform vec3 uGreen;
uniform vec3 uLeaf;
uniform vec3 uGold;
uniform vec3 uOrange;
uniform vec3 uPoppy;
${NOISE}
float field(vec3 p) { return clamp(fbm(p) * 1.5 + 0.5, 0.0, 1.0); }

void main() {
  vec2 uv = gl_FragCoord.xy / uSize; // 0 to 1, up from the bottom
  vec2 p = vec2(uv.x * uSize.x / uSize.y, uv.y);
  float t = uTime * 0.035;

  // the space warped by more cloud, as in the orb, so the shapes fold rather than slide
  vec2 warp = vec2(fbm(vec3(p * 0.9, t)), fbm(vec3(p * 0.9 + vec2(5.2, 1.3), -t * 0.8)));
  float n = field(vec3(p * 1.15 + warp * 1.3, t * 0.6));
  float m = field(vec3(p * 2.1 - warp * 0.9 + vec2(3.1, 7.7), t * 0.45));

  // the landscape's order, loosely: how high a point is, bent by the cloud
  float h = uv.y + (n - 0.5) * 0.42;
  vec3 sky = mix(uSky, uSkyLight, smoothstep(0.35, 0.7, m));
  sky = mix(sky, uCloud, smoothstep(0.6, 0.85, m) * 0.9);
  vec3 middle = mix(uLake, uGreen, smoothstep(0.35, 0.65, n));
  middle = mix(middle, uLeaf, smoothstep(0.62, 0.85, m) * 0.7);
  vec3 low = mix(uGold, uOrange, smoothstep(0.35, 0.65, m));
  low = mix(low, uPoppy, smoothstep(0.68, 0.85, n) * 0.75);
  vec3 colour = mix(low, middle, smoothstep(0.28, 0.42, h));
  colour = mix(colour, sky, smoothstep(0.56, 0.7, h));
  gl_FragColor = vec4(colour, 1.0);
}
`;

/** Each colour's uniform, its token, and what to use if the token can't be read. */
const COLOURS: [string, string, [number, number, number]][] = [
  ['uSky', '--field-sky', [0.36, 0.69, 0.85]],
  ['uSkyLight', '--field-sky-light', [0.51, 0.76, 0.89]],
  ['uCloud', '--field-cloud', [0.87, 0.93, 0.95]],
  ['uLake', '--field-lake', [0.3, 0.63, 0.66]],
  ['uGreen', '--field-green', [0.11, 0.36, 0.28]],
  ['uLeaf', '--field-leaf', [0.5, 0.63, 0.2]],
  ['uGold', '--field-gold', [0.96, 0.73, 0.25]],
  ['uOrange', '--field-orange', [0.9, 0.51, 0.16]],
  ['uPoppy', '--field-poppy', [0.85, 0.32, 0.16]],
];

export type Field = { stop: () => void };

/** Starts the field on a canvas that fills the window. `still` draws it once (reduced motion). Returns null where
    WebGL isn't available, and the caller shows the painting instead. */
export function startField(canvas: HTMLCanvasElement, { still }: { still: boolean }): Field | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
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

  for (const [uniform, token, fallback] of COLOURS) gl.uniform3fv(gl.getUniformLocation(program, uniform), rgbOf(canvas, token, fallback));
  const uSize = gl.getUniformLocation(program, 'uSize');
  const uTime = gl.getUniformLocation(program, 'uTime');

  const fit = () => {
    const width = Math.max(1, Math.round(canvas.clientWidth * SCALE));
    const height = Math.max(1, Math.round(canvas.clientHeight * SCALE));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uSize, width, height);
  };

  let time = 4;
  let last = 0;
  let frame = 0;
  const draw = () => {
    gl.uniform1f(uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (last && now - last < FRAME_MS) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    time += dt * (1 + 1.4 * sageEnergy());
    draw();
  };
  const onResize = () => {
    fit();
    draw();
  };

  fit();
  draw();
  if (!still) frame = requestAnimationFrame(loop);
  addEventListener('resize', onResize);

  return {
    // frees what it made, but keeps the context: React can mount the same canvas again (and does, in development)
    stop: () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', onResize);
      gl.deleteBuffer(triangle);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}
