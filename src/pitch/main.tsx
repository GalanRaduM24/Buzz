import { createRoot } from "react-dom/client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { MouseEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize,
  Menu,
  Minimize,
  NotebookPen,
  RotateCcw,
  X,
} from "lucide-react";
import { Chapters } from "./Chapters";
import { Mark, Wave, Wordmark } from "./graphics";
import { connectMotion, Flip, gsap } from "./motion";
import { scenes } from "./story";
import type { PitchWorld } from "./world";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "../fonts.css";
import "./pitch.css";

function hasSeenIntro() {
  try {
    return sessionStorage.getItem("hitlab-pitch-intro") === "1";
  } catch {
    return false;
  }
}

const beats = [0, 12, 26, 41, 57, 76, 94, 105, 114, 120];
const twoDigits = (number: number) => String(number).padStart(2, "0");

const timestamp = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${twoDigits(seconds % 60)}`;

function Pitch() {
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const world = useRef<PitchWorld>(null);
  const motion = useRef<ReturnType<typeof connectMotion>>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const gate = useRef<HTMLDivElement>(null);
  const loader = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const target = useRef(0);
  const [bounty, setBounty] = useState(0);
  const manualBounty = useRef(false);
  const [ready, setReady] = useState(0);
  const [loading, setLoading] = useState(
    () =>
      !hasSeenIntro() &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [notes, setNotes] = useState(false);
  const [full, setFull] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [hash] = useState(() => location.hash.slice(1));
  const destination = useRef<number | null>(null);
  const entrance = useRef(false);

  const closeIntro = useCallback(() => {
    setLoading(false);
    try {
      sessionStorage.setItem("hitlab-pitch-intro", "1");
    } catch {
      /* The pitch remains usable without storage. */
    }
  }, []);

  useEffect(() => {
    if (!root.current || !surface.current) return;
    const element = root.current;
    const host = surface.current;
    let live = true;
    motion.current = connectMotion(
      element,
      world,
      (index) => {
        if (destination.current === null || destination.current === index) {
          destination.current = null;
          target.current = index;
        }
        setActive(index);
      },
      (index) => {
        if (index === null) manualBounty.current = false;
        else if (!manualBounty.current) setBounty(index);
      },
    );
    const scene = scenes.findIndex((entry) => entry.id === hash);
    if (scene > 0) {
      element
        .querySelector<HTMLElement>(`[data-scene="${scene}"]`)
        ?.scrollIntoView();
      closeIntro();
    }
    void Promise.allSettled([
      document.fonts.load('800 1em "Barlow Condensed"'),
      document.fonts.load('italic 400 1em "Instrument Serif"'),
    ]).then(() => live && setReady((steps) => steps + 1));
    void import("./world")
      .then(({ createWorld }) => {
        if (live) world.current = createWorld(host, element);
      })
      .catch(() => {
        element.dataset.renderer = "fallback";
      })
      .finally(() => live && setReady((steps) => steps + 1));
    return () => {
      live = false;
      motion.current?.dispose();
      world.current?.dispose();
    };
  }, [closeIntro, hash]);

  useEffect(() => {
    if (!loading) return;
    let wipe: gsap.core.Tween | undefined;
    const id = window.setTimeout(
      () => {
        if (
          !loader.current ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          closeIntro();
          return;
        }
        wipe = gsap.to(loader.current, {
          clipPath: "inset(0 0 100% 0)",
          duration: 0.32,
          ease: "power3.inOut",
          onComplete: closeIntro,
        });
      },
      ready === 2 ? 190 : 2200,
    );
    return () => {
      window.clearTimeout(id);
      wipe?.kill();
    };
  }, [loading, ready, closeIntro]);

  useLayoutEffect(() => {
    if (loading || entrance.current || !root.current) return;
    entrance.current = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || hash) return;
    const context = gsap.context(() => {
      gsap.from(".p-hero-copy .p-word", {
        yPercent: 110,
        rotate: 5,
        stagger: 0.065,
        duration: 0.78,
        ease: "power4.out",
      });
      gsap.from(".p-hero-deck, .p-start", {
        opacity: 0,
        y: 19,
        duration: 0.58,
        delay: 0.22,
        stagger: 0.09,
        ease: "power3.out",
      });
    }, root);
    return () => context.revert();
  }, [loading, hash]);

  useLayoutEffect(() => {
    if (!cursor.current) return;
    const marker = cursor.current;
    const old = Flip.getState(marker);
    marker.style.left = `${((active + 0.5) / scenes.length) * 100}%`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = Flip.from(old, { duration: 0.36, ease: "power3.out" });
    return () => {
      animation.kill();
    };
  }, [active]);

  useEffect(() => {
    world.current?.setVoucher(bounty);
  }, [bounty, ready]);

  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  const jump = useCallback(
    (requested: number, focus = false) => {
      const index = Math.max(0, Math.min(scenes.length - 1, requested));
      closeIntro();
      if (dialog.current?.open) {
        dialog.current.close();
        motion.current?.pause(false);
      }
      target.current = index;
      destination.current = index;
      motion.current?.go(index, focus);
    },
    [closeIntro],
  );

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        dialog.current?.open
      )
        return;
      const element = event.target as HTMLElement;
      if (element.matches("input, select, textarea, [contenteditable=true]"))
        return;
      const change = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[
        event.key
      ];
      if (change) {
        event.preventDefault();
        jump(target.current + change);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        jump(event.key === "Home" ? 0 : scenes.length - 1);
      } else if (event.key.toLowerCase() === "n") {
        setNotes((value) => !value);
      } else if (event.key === "Escape") {
        setNotes(false);
        closeIntro();
      }
    };
    const manual = () => {
      destination.current = null;
    };
    window.addEventListener("keydown", key);
    window.addEventListener("wheel", manual, { passive: true });
    window.addEventListener("touchstart", manual, { passive: true });
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("wheel", manual);
      window.removeEventListener("touchstart", manual);
    };
  }, [closeIntro, jump]);

  function showMenu() {
    dialog.current?.showModal();
    motion.current?.pause(true);
  }

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  }

  function launch(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    event.preventDefault();
    if (leaving || !gate.current) return;
    setLeaving(true);
    const href = event.currentTarget.href;
    gsap.fromTo(
      gate.current,
      { clipPath: "inset(100% 0 0 0)" },
      {
        clipPath: "inset(0% 0 0 0)",
        duration: 0.42,
        ease: "power3.inOut",
        onComplete: () => location.assign(href),
      },
    );
  }

  return (
    <div
      className="pitch"
      ref={root}
      data-active={active}
      data-loading={loading || undefined}
    >
      <div className="p-world" ref={surface} aria-hidden="true" />
      <div inert={loading}>
        <a className="p-skip" href="#p-story">
          Skip to presentation
        </a>
        <header className="p-header">
          <a
            className="p-brand"
            href="#opening"
            aria-label="HitLab presentation home"
            onClick={(event) => {
              event.preventDefault();
              jump(0, true);
            }}
          >
            <Wordmark />
          </a>
          <span className="p-header-mid p-caption">
            The audience intelligence lab
          </span>
          <div className="p-header-actions">
            <a className="p-launch p-magnetic" href="/" onClick={launch}>
              Launch HitLab <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <button
              type="button"
              ref={menuButton}
              className="p-menu-btn p-icon"
              aria-haspopup="dialog"
              aria-label="Open scene menu"
              onClick={showMenu}
            >
              <Menu size={19} aria-hidden="true" />
            </button>
          </div>
        </header>

        <Chapters
          jump={jump}
          bounty={bounty}
          setBounty={(index) => {
            manualBounty.current = true;
            setBounty(index);
          }}
          active={active}
          launch={launch}
        />

        <footer className="p-controls" aria-label="Presentation controls">
          <button
            type="button"
            className="p-control-label"
            onClick={showMenu}
            aria-label={`Open scene menu. Current scene ${scenes[active].title}`}
          >
            <span className="p-scene-count">
              {twoDigits(active + 1)}
              <i> / {twoDigits(scenes.length)}</i>
            </span>
            <span>{scenes[active].title}</span>
          </button>
          <nav className="p-progress" aria-label="Jump to scene">
            <span
              className="p-progress-marker"
              ref={cursor}
              aria-hidden="true"
            />
            {scenes.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={item.title}
                title={item.title}
                aria-current={active === index ? "step" : undefined}
                onClick={() => jump(index, true)}
              />
            ))}
          </nav>
          <div className="p-controls-right">
            <button
              type="button"
              className="p-icon"
              aria-label="Previous scene"
              disabled={active === 0}
              onClick={() => jump(target.current - 1)}
            >
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="p-icon"
              aria-label="Next scene"
              disabled={active === scenes.length - 1}
              onClick={() => jump(target.current + 1)}
            >
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="p-icon p-fullscreen"
              aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
              onClick={toggleFullscreen}
            >
              {full ? (
                <Minimize size={17} aria-hidden="true" />
              ) : (
                <Maximize size={17} aria-hidden="true" />
              )}
            </button>
          </div>
        </footer>
      </div>

      <dialog
        className="p-menu"
        ref={dialog}
        aria-labelledby="p-menu-title"
        data-lenis-prevent
        onClose={() => {
          motion.current?.pause(false);
          if (destination.current === null) menuButton.current?.focus();
        }}
      >
        <div className="p-menu-top">
          <div className="p-brand">
            <Wordmark />
          </div>
          <button
            autoFocus
            type="button"
            className="p-icon"
            aria-label="Close scene menu"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} aria-hidden="true" />
          </button>
        </div>
        <div className="p-menu-layout">
          <div className="p-menu-art" aria-hidden="true">
            <img src="/pitch/listening-session.jpg" alt="" loading="lazy" />
            <Wave />
          </div>
          <div>
            <h2 id="p-menu-title">Scene index</h2>
            <ol>
              {scenes.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={active === index ? "step" : undefined}
                    onClick={() => jump(index, true)}
                  >
                    <span>{twoDigits(index + 1)}</span>
                    {item.title}
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
            <div className="p-menu-tools">
              <button type="button" onClick={() => jump(0, true)}>
                <RotateCcw size={15} aria-hidden="true" /> Restart
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotes((value) => !value);
                  dialog.current?.close();
                }}
              >
                <NotebookPen size={15} aria-hidden="true" />{" "}
                {notes ? "Hide notes" : "Presenter notes"}
              </button>
              <button type="button" onClick={toggleFullscreen}>
                <Maximize size={15} aria-hidden="true" />{" "}
                {full ? "Exit fullscreen" : "Fullscreen"}
              </button>
            </div>
            {fullscreenError && (
              <p role="status">Fullscreen is unavailable in this browser.</p>
            )}
          </div>
        </div>
      </dialog>

      {fullscreenError && (
        <p className="p-toast" role="status">
          Fullscreen is unavailable in this browser.
        </p>
      )}
      {notes && (
        <aside className="p-notes" aria-label="Presenter notes">
          <button
            type="button"
            className="p-icon"
            aria-label="Close presenter notes"
            onClick={() => setNotes(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
          <strong>
            Presenter notes · {timestamp(beats[active])}–
            {timestamp(beats[active + 1])}
          </strong>
          <p>{scenes[active].note}</p>
          <small>← / → Navigate &nbsp; N Hide notes</small>
        </aside>
      )}
      <div className="p-gate" ref={gate} aria-hidden="true">
        <Mark />
      </div>
      {loading && (
        <div
          className="p-loader"
          ref={loader}
          role="region"
          aria-label="Loading presentation"
        >
          <Mark />
          <span className="p-loader-type" aria-hidden="true">
            <span>HIT</span>
            <span>LAB.</span>
          </span>
          <Wave />
          <p role="status" className="p-caption">
            Loading pitch assets · {ready * 50}%
          </p>
          <button type="button" autoFocus onClick={closeIntro}>
            Skip intro <ArrowDown size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

document.title = "HitLab — Don’t guess. Test it.";
createRoot(document.getElementById("root")!).render(<Pitch />);
