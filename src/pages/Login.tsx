import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { setSageEnergy } from '../assistant/fluid';
import { LiveOrb } from '../assistant/LiveOrb';
import { Arrow, Back, Key, Lock } from '../components/Icon';
import { Logo, Mark } from '../components/Logo';
import { useCase } from '../data/CaseContext';
import { useReducedMotion } from '../lib/motion';
import { useWide } from '../lib/useWide';
import { energyOf, portal, signIn } from '../state/portal';
import { CODE_LENGTH, DEMO_CODE, DEMO_EMAIL, RESEND_AFTER_S, codeMatches, digitsOf, isEmail, maskEmail, spaced } from '../state/session';
import { LoginArt } from './LoginArt';

/* Signing in, before the portal. On a wide window a painting (LoginArt: a painted landscape) fills the screen, and the
   sign-in is one big card in front of it, 90% of the window each way, so the painting frames it: Sage's orb, the
   sign-in, and at the foot Serova's name and tagline. On a smaller screen there's no painting (nor its download) and
   the card is the whole screen. In three movements:

   1. Arriving, the first time in a session: the picture fades in and settles, and on the right Sage's orb
      starts as Serova's mark, in the middle, and comes alive, its stripes filling in to the slowly turning cloud. Then
      it rises and the sign-in rises in beneath it. A key or a press skips ahead. Later in the session (after signing
      out) the screen simply fades in.
   2. Signing in, with no password to remember: a six-digit code by email, or a passkey. The code goes in six boxes
      that take a paste and sign in on the sixth digit. Each wait says what it's waiting for.
   3. In: the form folds away and the orb settles in the middle, stirring, over "Signing you in", while the portal
      draws underneath (App.tsx). Then the orb flies to its place in the portal (the top of Sage's column; on a phone,
      the orb above Today's greeting or the Sage button) as this screen clears around it. The orb it lands on waits
      hidden until then, and every orb shares one clock, so the hand-over doesn't show.

   Everything that travels is a transform, and with reduced motion nothing travels: things fade. This is a demo with no
   server (state/session.ts): the email is filled in, and a quiet note at the foot of the screen gives the code. */
type Step = 'email' | 'code';
type Busy = null | 'sending' | 'passkey';
type Phase = 'intro' | 'form' | 'entering';
type Intro = 'full' | 'quick' | 'done';

const SEEN = 'serova.splash'; // in sessionStorage once the splash has played
const AWAKEN = { delay: 200, duration: 1000 }; // the mark filling in to the orb
const REVEAL_MS = 1000; // the splash on its own, before the sign-in rises in
const SETTLED_MS = 1200; // after the reveal, when the entrances are over
const SEND_MS = 600;
const PASSKEY_MS = 1100;
const MOUNT_MS = 80; // the portal starts drawing once "Signing you in" has shown
const HOLD_MS = 900; // "Signing you in" shows at least this long, so the orb has reached the middle
const SETTLE_MS = 250; // and the portal has been drawn at least this long before the orb flies
const FLY_MS = 760;
const FADE_MS = 320; // the screen's fade instead, with reduced motion or nowhere to fly to
const IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const OUT = 'cubic-bezier(0.33, 1, 0.68, 1)';
/** About how long the sign-in screen stays once signed in. */
export const LEAVE_MS = HOLD_MS + FLY_MS;

export function Login({ leaving = false, onLeft }: { leaving?: boolean; onLeft?: () => void }) {
  const data = useCase();
  const wide = useWide();
  const reduced = useReducedMotion();
  const [intro, setIntro] = useState<Intro>(() => (reduced || seen() ? 'quick' : 'full'));
  const [phase, setPhase] = useState<Phase>(() => (intro === 'full' ? 'intro' : 'form'));
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [wait, setWait] = useState(0); // seconds before another code can be sent
  const [resent, setResent] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const orbX = useRef<HTMLDivElement>(null);
  const orbY = useRef<HTMLDivElement>(null);
  const orbS = useRef<HTMLDivElement>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const enteredAt = useRef(0);
  const left = useRef(onLeft);
  const timers = useRef<number[]>([]);
  const later = (run: () => void, ms: number) => void timers.current.push(window.setTimeout(run, ms));

  useEffect(() => {
    left.current = onLeft;
  });
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // the splash: once a session, and never with reduced motion; a key or a press skips ahead
  useEffect(() => {
    if (phase !== 'intro') return;
    markSeen();
    const reveal = () => setPhase((now) => (now === 'intro' ? 'form' : now));
    const timer = setTimeout(reveal, REVEAL_MS);
    addEventListener('pointerdown', reveal);
    addEventListener('keydown', reveal);
    return () => {
      clearTimeout(timer);
      removeEventListener('pointerdown', reveal);
      removeEventListener('keydown', reveal);
    };
  }, [phase]);

  // once the entrances are over, a new step simply rises in
  useEffect(() => {
    if (phase !== 'form' || intro === 'done') return;
    const timer = setTimeout(() => setIntro('done'), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [phase, intro]);

  // each step's field takes the focus as it appears (the first one only on a wide window: on a phone it would raise
  // the keyboard over the screen before anything has been read)
  const focusedStep = useRef<Step | null>(null);
  useEffect(() => {
    if (phase !== 'form' || focusedStep.current === step) return;
    const first = focusedStep.current === null;
    focusedStep.current = step;
    if (first && !wide) return;
    (step === 'email' ? emailField : codeField).current?.focus({ preventScroll: true });
  }, [phase, step, wide]);

  useEffect(() => {
    if (wait <= 0) return;
    const tick = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(tick);
  }, [wait]);

  // the orb stirs while something is happening, most while signing in; on leaving, the portal's own mood takes over
  useEffect(() => {
    setSageEnergy(phase === 'entering' ? 0.9 : busy ? 0.6 : 0);
  }, [phase, busy]);
  useEffect(() => () => setSageEnergy(energyOf(portal.get())), []);

  // signed in, with the portal drawn underneath: hold, then fly the orb home as the screen clears around it
  useEffect(() => {
    if (!leaving) return;
    let timer = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      document.documentElement.removeAttribute('data-arriving');
      left.current?.();
    };
    const fly = () => {
      const screen = root.current;
      if (!screen) return finish();
      setSageEnergy(energyOf(portal.get())); // calming as it goes home
      screen.setAttribute('data-flying', '');
      const [x, y, s] = [orbX.current, orbY.current, orbS.current];
      const target = reduced ? null : landing();
      if (!target || !x || !y || !s) {
        screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: OUT, fill: 'forwards' }).finished.then(finish, finish);
        return;
      }
      document.documentElement.setAttribute('data-arriving', '');
      const from = s.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const timing = { duration: FLY_MS, fill: 'forwards' } as const;
      // across in and out, up straight away: it lifts, then glides in, shrinking to the orb it lands on
      x.animate([{ transform: 'none' }, { transform: `translateX(${to.left + to.width / 2 - (from.left + from.width / 2)}px)` }], { ...timing, easing: IN_OUT });
      y.animate([{ transform: 'none' }, { transform: `translateY(${to.top + to.height / 2 - (from.top + from.height / 2)}px)` }], { ...timing, easing: OUT });
      s.animate([{ transform: 'none' }, { transform: `scale(${to.width / from.width})` }], { ...timing, easing: IN_OUT }).finished.then(finish, finish);
    };
    // timed from the first frame after the portal has drawn, which can take a long frame
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(fly, Math.max(SETTLE_MS, enteredAt.current + HOLD_MS - performance.now()));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      document.documentElement.removeAttribute('data-arriving');
    };
  }, [leaving, reduced]);

  const enter = () => {
    enteredAt.current = performance.now();
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
    setBusy(null);
    setPhase('entering');
    later(signIn, MOUNT_MS);
  };

  const sendCode = (event: FormEvent) => {
    event.preventDefault();
    if (!isEmail(email)) {
      setProblem('Enter a full email address, like name@example.com.');
      emailField.current?.focus();
      return;
    }
    setProblem(null);
    setBusy('sending');
    later(() => {
      setBusy(null);
      setCode('');
      setResent(false);
      setWait(RESEND_AFTER_S);
      setStep('code');
    }, SEND_MS);
  };

  const passkey = () => {
    setProblem(null);
    setBusy('passkey');
    later(enter, PASSKEY_MS);
  };

  // a wrong code stays in the boxes to be checked, selected, so the next digit typed starts again
  const check = (digits: string) => {
    if (codeMatches(digits)) return enter();
    setProblem('That code doesn’t match. Check it’s the latest one, or send a new code.');
    requestAnimationFrame(() => codeField.current?.select());
  };

  const typeCode = (value: string) => {
    const digits = digitsOf(value);
    setCode(digits);
    setProblem(null);
    if (digits.length === CODE_LENGTH) check(digits);
  };

  const working = (label: string): ReactNode => (
    <>
      <Mark size={15} className="reading-mark" />
      {label}
    </>
  );

  const orbSize = wide ? 96 : 80;
  return (
    <div
      ref={root}
      className="login"
      data-phase={phase}
      data-intro={intro}
      data-leaving={leaving || undefined}
      style={{ '--orb': `${orbSize}px` } as CSSProperties}
    >
      <div className="login-backdrop" aria-hidden="true" />
      {wide && (
        <div className="login-art" aria-hidden="true">
          <LoginArt />
        </div>
      )}

      <div className="login-card">
        <div className="login-paper" aria-hidden="true" />
        <div className="login-body">
        <main className="login-stage">
          <div className="login-orb">
            <div ref={orbX} className="login-orb-x">
              <div ref={orbY} className="login-orb-y">
                <div ref={orbS} className="login-orb-s">
                  <LiveOrb size={orbSize} awaken={intro === 'full' ? AWAKEN : undefined} />
                </div>
              </div>
            </div>
            <p className="login-status" role="status">
              {phase === 'entering' && working('Signing you in')}
            </p>
          </div>

          <div className="login-panel" inert={phase !== 'form'}>
            {step === 'email' ? (
              <div key="email" className="login-step">
                <h1 className="login-title">Welcome back</h1>
                <p className="login-lead">Sign in with the email your care team has for you.</p>
                <form className="login-form" onSubmit={sendCode} noValidate>
                  <div>
                    <label className="label" htmlFor="login-email">
                      Email address
                    </label>
                    <input
                      id="login-email"
                      ref={emailField}
                      className="field"
                      type="email"
                      autoComplete="email"
                      enterKeyHint="send"
                      value={email}
                      aria-invalid={problem ? true : undefined}
                      aria-describedby={problem ? 'login-problem' : undefined}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setProblem(null);
                      }}
                    />
                    {problem && (
                      <p className="problem" id="login-problem" role="alert">
                        {problem}
                      </p>
                    )}
                  </div>
                  <button type="submit" className="btn go" disabled={busy !== null} data-busy={busy === 'sending' || undefined}>
                    {busy === 'sending' ? (
                      working('Sending your code')
                    ) : (
                      <>
                        Send me a code
                        <Arrow />
                      </>
                    )}
                  </button>
                </form>
                <p className="login-or">
                  <span>or</span>
                </p>
                <button type="button" className="btn" onClick={passkey} disabled={busy !== null} data-busy={busy === 'passkey' || undefined}>
                  {busy === 'passkey' ? (
                    working('Waiting for your passkey')
                  ) : (
                    <>
                      <Key />
                      Sign in with a passkey
                    </>
                  )}
                </button>
                <Private />
              </div>
            ) : (
              <div key="code" className="login-step">
                <h1 className="login-title">Check your email</h1>
                <p className="login-lead" id="login-where">
                  We sent a 6-digit code to {maskEmail(email)}. It works for 10 minutes.
                </p>
                <button
                  type="button"
                  className="login-back"
                  onClick={() => {
                    setProblem(null);
                    setStep('email');
                  }}
                  disabled={busy !== null}
                >
                  <Back size={13} />
                  Use a different email
                </button>
                <form
                  className="login-form"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    check(code);
                  }}
                >
                  <div>
                    <label className="sr-only" htmlFor="login-code">
                      Sign-in code
                    </label>
                    <div className="code-slots" data-invalid={problem ? true : undefined} data-ok={phase === 'entering' || undefined}>
                      {Array.from({ length: CODE_LENGTH }, (_, i) => (
                        <span
                          key={i}
                          className="code-slot"
                          data-filled={i < code.length || undefined}
                          data-next={i === code.length || undefined}
                          aria-hidden="true"
                        >
                          {code[i] ?? ''}
                        </span>
                      ))}
                      <input
                        id="login-code"
                        ref={codeField}
                        className="code-input"
                        value={code}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="one-time-code"
                        enterKeyHint="go"
                        disabled={busy !== null}
                        aria-invalid={problem ? true : undefined}
                        aria-describedby={problem ? 'login-where login-problem' : 'login-where'}
                        onChange={(event) => typeCode(event.target.value)}
                      />
                    </div>
                    {problem && (
                      <p className="problem" id="login-problem" role="alert">
                        {problem}
                      </p>
                    )}
                  </div>
                  <button type="submit" className="btn go" disabled={code.length < CODE_LENGTH || problem !== null || busy !== null}>
                    Sign in
                  </button>
                </form>
                <p className="login-resend">
                  <span role="status">{resent && wait > 0 ? 'New code sent. ' : ''}</span>
                  {wait > 0 ? (
                    `${resent ? '' : 'Didn’t get it? '}Send another in ${wait}s`
                  ) : (
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy !== null}
                      onClick={() => {
                        setResent(true);
                        setWait(RESEND_AFTER_S);
                        codeField.current?.focus();
                      }}
                    >
                      Didn’t get it? Send another
                    </button>
                  )}
                </p>
                <Private />
              </div>
            )}
          </div>
        </main>

        {/* Serova signs off under the sign-in: its name and what it is */}
        <div className="login-sign">
          <Logo size={22} />
          <p>Personalized cancer care platform</p>
        </div>

        <footer className="login-foot">
          <p>
            <b>Demo.</b> {step === 'email' && `${data.patient.name} is a fictional patient. `}The code is{' '}
            <span className="nowrap">{spaced(DEMO_CODE)}</span>.
          </p>
          {step === 'code' && (
            <button type="button" className="text-button" onClick={() => typeCode(DEMO_CODE)} disabled={busy !== null || phase !== 'form'}>
              Fill it in
            </button>
          )}
        </footer>
        </div>
      </div>
    </div>
  );
}

/** What the patient should know before anything else: it's private. */
function Private() {
  return (
    <p className="login-private">
      <Lock />
      Only you and your care team can see your record.
    </p>
  );
}

/** Where Sage's orb lives in the portal now drawn underneath: the top of Sage's column, or on a phone the orb above
    Today's greeting or the floating Sage button. */
function landing(): HTMLElement | null {
  const shown = (selector: string) => {
    const el = document.querySelector<HTMLElement>(selector);
    return el && el.getClientRects().length > 0 ? el : null;
  };
  return shown('.sage-orb') ?? shown('.orb-slot .orb') ?? shown('.sage-fab:not([data-hidden]) .live-orb');
}

function seen(): boolean {
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN, '1');
  } catch {
    // storage blocked: the splash plays again next time
  }
}
