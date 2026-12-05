import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../lib/motion';
import { startField } from './loginField';

/* What fills the window behind the sign-in card: the cloud inside Sage's orb, spread wide in the colours of a painted
   landscape (loginField.ts), turning slowly, a little quicker while signing in. With reduced motion it's drawn once
   and keeps still. Where WebGL isn't available it's the painting itself (public/images/meadow.webp: a mountain over a
   lake, a boat, someone standing in a hillside of orange flowers), which is fetched only then. Either way it's
   decorative, so screen readers skip it. */
const PAINTING = './images/meadow.webp';

export function LoginArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [painting, setPainting] = useState(false);

  useLayoutEffect(() => {
    if (!canvas.current) return;
    const field = startField(canvas.current, { still: reduced });
    if (!field) {
      setPainting(true);
      return;
    }
    return () => field.stop();
  }, [reduced]);

  return painting ? <Painting /> : <canvas ref={canvas} className="login-field" />;
}

/** The painting, fading in once it has loaded rather than drawing in pieces. */
function Painting() {
  const photo = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  // a picture the browser already has may have loaded before React was listening
  useEffect(() => {
    if (photo.current?.complete) setLoaded(true);
  }, []);

  return (
    <img
      ref={photo}
      className="login-photo"
      src={PAINTING}
      alt=""
      decoding="async"
      data-loaded={loaded || undefined}
      onLoad={() => setLoaded(true)}
    />
  );
}
