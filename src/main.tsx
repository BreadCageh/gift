import {
  Component,
  lazy,
  Suspense,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
  type PointerEvent,
} from "react";
import { createRoot } from "react-dom/client";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  MotionConfig,
} from "motion/react";
import {
  CircleHelp,
  Copy,
  Send,
  MessageCircle,
  Crown,
  Gift,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import gsap from "gsap";
import confetti from "canvas-confetti";
import { Sky } from "./Sky";
import { audio, bell, buildup, flourish } from "./audio";
import { flight, small, burstTime, smooth, type Phase } from "./runtime";
import "@fontsource-variable/vazirmatn";
import "./style.css";

const Stage = lazy(() => import("./Stage"));
const logo = import.meta.env.BASE_URL + "gift.svg";
const shareText =
  "حدس نمی‌زنی چی توی این جعبه‌ست! 🎁 بازش کن ببین چی برنده می‌شی!";
const reward = "شما برنده یک عدد موز طلایی شدید! 🍌";
const fallbackPath = import.meta.env.BASE_URL;
const hasWebGL = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
};

class Guard extends Component<
  { children: ReactNode; failed: () => void },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch() {
    this.props.failed();
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}

function Button({
  children,
  onClick,
  primary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  function magnet(e: PointerEvent<HTMLButtonElement>) {
    if (flight.reduced || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    gsap.to(button.current, {
      x: (e.clientX - box.x - box.width / 2) * 0.08,
      y: (e.clientY - box.y - box.height / 2) * 0.17,
      duration: 0.26,
      overwrite: true,
    });
  }
  return (
    <motion.button
      ref={button}
      className={primary ? "action gold" : "action glass"}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      onPointerMove={magnet}
      onPointerLeave={() =>
        gsap.to(button.current, {
          x: 0,
          y: 0,
          duration: 0.66,
          ease: "elastic.out(1,.5)",
        })
      }
      onPointerDown={(e) => {
        if (flight.reduced) return;
        const box = e.currentTarget.getBoundingClientRect(),
          dot = document.createElement("i");
        dot.style.left = e.clientX - box.left + "px";
        dot.style.top = e.clientY - box.top + "px";
        e.currentTarget.appendChild(dot);
        dot.onanimationend = () => dot.remove();
      }}
    >
      {children}
    </motion.button>
  );
}

function SharePanel() {
  const link = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const url = new URL("./", location.href).href;
  const data = { title: "هدیهٔ ویژه", text: shareText, url };
  const encoded = encodeURIComponent;

  async function send() {
    setNotice("");
    try {
      await navigator.share(data);
    } catch (error) {
      setNotice(
        (error as Error).name === "AbortError"
          ? "می‌تونی لینک رو کپی کنی یا از گزینه‌های دیگه بفرستی."
          : "ارسال از این مرورگر ممکن نشد. لینک رو کپی کن.",
      );
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("لینک کپی شد!");
    } catch {
      const field = link.current;
      if (!field) return;
      field.focus();
      field.select();
      field.setSelectionRange(0, url.length);
      setNotice(
        "لینک انتخاب‌شده رو با گزینهٔ «کپی» مرورگرت بردار.",
      );
    }
  }

  return (
    <div className="share-panel">
      <p>این جعبه رو برای دوستات بفرست، فقط نگو توش چیه!</p>
      <div className="share-links">
        <a
          className="glass"
          href={`https://t.me/share/url?url=${encoded(url)}&text=${encoded(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Send size={19} />
          تلگرام
        </a>
        <a
          className="glass"
          href={`https://wa.me/?text=${encoded(shareText + "\n" + url)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={20} />
          واتساپ
        </a>
      </div>
      {typeof navigator.share === "function" && (
        <button className="share-device" onClick={send}>
          <Share2 size={18} />
          اشتراک‌گذاری با دستگاه
        </button>
      )}
      <input
        ref={link}
        aria-label="لینک هدیه"
        dir="ltr"
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        onClick={(e) => e.currentTarget.select()}
      />
      <Button primary onClick={copy}>
        <Copy size={18} />
        کپی لینک
      </Button>
      <div role="status" aria-live="polite">
        {notice}
      </div>
    </div>
  );
}

type Modal = "claim" | "help" | "share";
function Dialog({ kind, close }: { kind: Modal; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <motion.dialog
      ref={ref}
      className="glass"
      aria-labelledby="modal-heading"
      initial={{ opacity: 0, scale: 0.88 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.93 }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="relative flex flex-col items-center gap-5 p-8">
        <button className="close" aria-label="بستن" onClick={close}>
          <X size={20} />
        </button>
        <img className="logo" src={logo} alt="" />
        <h2 id="modal-heading">
          {kind === "claim"
            ? "موز طلایی با موفقیت به کوله‌پشتی خیالی شما اضافه شد! 😂🍌"
            : kind === "help"
              ? "چطوری جایزه‌م رو بگیرم؟"
              : "اشتراک‌گذاری هدیه"}
        </h2>
        {kind === "help" && (
          <p>
            روی جعبه یا دکمهٔ «بازش کن!» بزن. وقتی جایزه‌ات رو دیدی، «دریافت
            جایزه» رو انتخاب کن. یه راز هم هست… هفت بار روی جایزه‌ات بزن!
          </p>
        )}
        {kind === "share" ? (
          <SharePanel />
        ) : (
          <Button primary onClick={close}>
            دمت گرم!
          </Button>
        )}
      </div>
    </motion.dialog>
  );
}

function App() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [fallback, setFallback] = useState(() => !hasWebGL());
  const [loaded, setLoaded] = useState(false),
    [minTime, setMinTime] = useState(false);
  const [sound, setSound] = useState(true),
    [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState(""),
    [rain, setRain] = useState(false);
  const reduced = !!useReducedMotion();
  const main = useRef<HTMLElement>(null!),
    timer = useRef(0),
    taps = useRef(0),
    locked = useRef(false);
  const active = loaded && minTime,
    won = phase === "won",
    interactive = phase === "ready" || won;
  const ready = useCallback(() => setLoaded(true), []);
  const failed = useCallback(() => setFallback(true), []);
  useEffect(() => {
    flight.reduced = reduced;
    const id = window.setTimeout(() => setMinTime(true), reduced ? 0 : 860);
    return () => clearTimeout(id);
  }, [reduced]);
  useEffect(() => {
    if (loaded) return;
    if (fallback) {
      ready();
      return;
    }
    const id = setTimeout(failed, 12500);
    return () => clearTimeout(id);
  }, [loaded, fallback, ready, failed]);
  useEffect(() => {
    if (!rain) return;
    const id = setTimeout(() => setRain(false), 3600);
    return () => clearTimeout(id);
  }, [rain]);
  useEffect(() => {
    if (
      interactive &&
      active &&
      document.activeElement?.matches(":focus-visible")
    )
      main.current
        ?.querySelector<HTMLButtonElement>(".actions .gold")
        ?.focus({ preventScroll: true });
  }, [phase, active, interactive]);
  function message(text: string) {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 2900);
  }
  function paint() {
    const t = flight.time,
      p = t - burstTime,
      css = main.current!.style;
    css.setProperty("--charge", String(smooth(t / 2) * (1 - smooth(p / 0.6))));
    css.setProperty(
      "--flash",
      String(reduced ? 0 : Math.exp(-(p * p) / 0.053)),
    );
    css.setProperty("--rise", String(smooth(p / 1.72)));
    css.setProperty("--pop", String(smooth(p / 0.73)));
  }
  function open() {
    if (!active || locked.current || phase !== "ready") return;
    locked.current = true;
    setPhase("opening");
    flight.hover = 0;
    audio(sound);
    if (!reduced) buildup();
    gsap
      .timeline({
        onComplete() {
          setPhase("won");
          locked.current = false;
        },
      })
      .to(flight, {
        time: burstTime,
        duration: reduced ? 0.14 : burstTime,
        ease: "none",
        onUpdate: paint,
      })
      .call(() => {
        flourish();
        if (!reduced) {
          navigator.vibrate?.([32, 45, 65]);
          void confetti({
            particleCount: small ? 84 : 186,
            spread: 145,
            startVelocity: 48,
            origin: { x: 0.5, y: 0.53 },
            colors: [
              "#FFCD22",
              "#FFF995",
              "#AA60FF",
              "#FA60AD",
              "#8555FF",
              "#ffffff",
            ],
            ticks: 235,
            disableForReducedMotion: true,
          });
        }
      })
      .to(flight, {
        time: 4,
        duration: reduced ? 0.18 : 4 - burstTime,
        ease: "none",
        onUpdate: paint,
      });
  }
  function reset() {
    if (locked.current) return;
    locked.current = true;
    setPhase("reset");
    setToast("");
    setRain(false);
    confetti.reset();
    taps.current = 0;
    bell(600, 0.44, 0, 0.1, 205);
    gsap.to(".objects", {
      opacity: 0,
      scale: reduced ? 1 : 0.7,
      duration: reduced ? 0.05 : 0.32,
      onComplete() {
        flight.time = 0;
        flight.kick = 0;
        paint();
        gsap.to(".objects", {
          opacity: 1,
          scale: 1,
          ease: "back.out(1.5)",
          duration: reduced ? 0.05 : 0.55,
          onComplete() {
            locked.current = false;
            setPhase("ready");
          },
        });
      },
    });
  }
  function tap() {
    if (!won || rain) return;
    taps.current++;
    if (!reduced) {
      flight.kick = 1;
      gsap.to(flight, {
        kick: 0,
        duration: 0.56,
        ease: "elastic.out(1,.4)",
        overwrite: "auto",
      });
    }
    bell(390 * 2 ** (taps.current / 7), 0.38);
    if (taps.current === 7) {
      setRain(true);
      taps.current = 0;
      flourish();
      message("دیگه چقدر موز می‌خوای؟ 😂");
    }
  }

  return (
    <main
      ref={main}
      className={
        (active ? "active " : "") + phase + (reduced ? " reduced" : "")
      }
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse") return;
        gsap.to(main.current, {
          "--mx": e.clientX + "px",
          "--my": e.clientY + "px",
          duration: 0.45,
          overwrite: "auto",
        });
      }}
    >
      <Sky />
      <div className="darken" />
      <div className="rays" />
      <header className="absolute flex items-center justify-between w-full">
        <div className="brand flex items-center">
          <img alt="" src={won ? fallbackPath + "banana.svg" : logo} />
          <span>
            {won ? (
              <>
                موز <b>طلایی</b>
              </>
            ) : (
              <>
                هدیهٔ <b>ویژه</b>
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-3" dir="ltr">
          <button
            className="round glass"
            aria-label={sound ? "قطع صدا" : "پخش صدا"}
            aria-pressed={sound}
            onClick={() => {
              audio(!sound);
              if (!sound) bell(750);
              setSound(!sound);
            }}
          >
            <motion.span
              key={String(sound)}
              initial={{ scale: 0.4 }}
              animate={{ scale: 1 }}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </motion.span>
          </button>
          <button
            className="round glass"
            aria-label="راهنما"
            onClick={() => setModal("help")}
          >
            <CircleHelp />
          </button>
        </div>
      </header>
      <div className="platform" aria-hidden="true">
        <div />
        <div />
        <div />
        <i />
      </div>
      <div className="energy" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <div className="objects">
        {fallback ? (
          <div className="backup">
            <img src={fallbackPath + "base.webp"} alt="" />
            <img src={fallbackPath + "lid.webp"} alt="" />
            {phase !== "ready" && (
              <img src={fallbackPath + "prize.webp"} alt="" />
            )}
          </div>
        ) : (
          <Guard failed={failed}>
            <Suspense fallback={null}>
              <Stage ready={ready} failed={failed} />
            </Suspense>
          </Guard>
        )}
      </div>
      <div className="flash" />
      <button
        className="hit"
        aria-label={won ? "موز طلایی" : "باز کردن جعبه"}
        disabled={!interactive || !active}
        onClick={won ? tap : open}
        onPointerEnter={() => (flight.hover = 1)}
        onPointerLeave={() => {
          flight.hover = 0;
          flight.x = 0;
          flight.y = 0;
        }}
      />
      <section aria-live="polite">
        <AnimatePresence>
          {interactive && active && (
            <motion.div
              key={phase}
              className="intro"
              initial={{ opacity: 0, y: -11 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              {won ? (
                <>
                  <h1>
                    <span>تبریــــک!</span> <em>🎉</em>
                  </h1>
                  <h2>{reward}</h2>
                </>
              ) : (
                <>
                  <h1>
                    یه <span>سورپرایز</span> برات داریم! <em>🎁</em>
                  </h1>
                  <p>آماده‌ای ببینی چی برنده شدی؟</p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {interactive && active && (
            <motion.div
              key={phase}
              className="actions flex flex-col items-center"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
            >
              {won ? (
                <>
                  <div className="badge">
                    <Crown size={18} />
                    جایزه افسانه‌ای
                  </div>
                  <p>حالا با این ثروت هنگفت می‌خوای چیکار کنی؟ 😂</p>
                  <div className="controls flex justify-center flex-wrap">
                    <Button
                      primary
                      onClick={() => {
                        bell(990);
                        setModal("claim");
                      }}
                    >
                      <Gift />
                      دریافت جایزه
                    </Button>
                    <Button onClick={() => setModal("share")}>
                      <Share2 />
                      اشتراک‌گذاری
                    </Button>
                    <Button onClick={reset}>
                      <RotateCcw />
                      دوباره امتحان کن
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <Button primary onClick={open}>
                    <Sparkles />
                    بازش کن!
                  </Button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      <AnimatePresence>
        {modal && <Dialog kind={modal} close={() => setModal(null)} />}
      </AnimatePresence>
      {rain && !reduced && (
        <div className="rain" aria-hidden>
          {Array.from({ length: small ? 42 : 77 }, (_, i) => (
            <img
              src={fallbackPath + "prize.webp"}
              key={i}
              alt=""
              style={{
                left: ((i * 17.53) % 104) - 4 + "%",
                animationDelay: (i % 16) * 0.085 + "s",
                width: 64 + (i % 5) * 21,
              }}
            />
          ))}
        </div>
      )}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            className="toast glass"
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
      {!active && (
        <div className="loader">
          <img src={logo} alt="هدیهٔ ویژه" />
          <div />
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
