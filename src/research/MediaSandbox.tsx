import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button, DemoLabel, IconButton, Modal } from "../components/ui";
import { useResearch, go } from "./state";
import { opportunities } from "./fixtures";
import type { PlaybackEvent } from "./types";
import { spring } from "../lib/motion";
export default function MediaSandbox({ id = "after-hours" }: { id?: string }) {
  const { assign, assignment, profile, track } = useResearch();
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.7);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(11);
  const [leave, setLeave] = useState(false);
  const [error, setError] = useState(false);
  const [frame, setFrame] = useState(0);
  const lastEvent = useRef(-1);
  const opportunity =
    opportunities.find((o) => o.id === id) || opportunities[0];
  useEffect(() => {
    assign(id);
    return () => {
      media.current?.pause();
    };
  }, [id, assign]);
  const variant = assignment?.variant;
  function event(type: PlaybackEvent["type"]) {
    if (!assignment || !profile.consent) return;
    track({
      assignmentId: assignment.id,
      type,
      time: media.current?.currentTime || 0,
      duration: media.current?.duration || duration,
      at: new Date().toISOString(),
    });
  }
  async function toggle() {
    if (!media.current) return;
    try {
      if (media.current.paused) await media.current.play();
      else media.current.pause();
    } catch {
      setError(true);
    }
  }
  function replay() {
    if (media.current) {
      event("replay");
      media.current.currentTime = 0;
      void media.current.play().catch(() => setError(true));
    }
  }
  function seek(t: number) {
    if (media.current) {
      media.current.currentTime = t;
      setTime(t);
      event("seek");
    }
  }
  const sharedProps = {
    src: variant?.src,
    ref: media,
    controls: false,
    muted,
    preload: "metadata",
    onLoadedMetadata: () => {
      const d = media.current!.duration;
      if (Number.isFinite(d)) setDuration(d);
      media.current!.volume = volume;
    },
    onPlay: () => {
      setPlaying(true);
      event("play");
    },
    onPause: () => {
      setPlaying(false);
      event("pause");
    },
    onTimeUpdate: () => {
      const t = media.current!.currentTime;
      setTime(t);
      if (Math.floor(t) !== lastEvent.current) {
        lastEvent.current = Math.floor(t);
        event("progress");
      }
    },
    onEnded: () => {
      setPlaying(false);
      event("complete");
    },
    onError: () => setError(true),
  };
  if (!profile.consent)
    return (
      <div className="empty">
        <ShieldCheck size={30} />
        <h1>Your choice comes first.</h1>
        <p className="muted">
          Research consent is off. You can update your preferences before
          joining a test.
        </p>
        <Button onClick={() => go("fan/profile")}>
          Review consent settings
        </Button>
      </div>
    );
  return (
    <div className="sandbox-page">
      <button className="back-link" onClick={() => setLeave(true)}>
        <ArrowLeft size={14} />
        Leave test
      </button>
      <div className="sandbox-heading">
        <div>
          <span className="eyebrow accent">YOUR PRIVATE FIRST LISTEN</span>
          <h1>A fresh perspective.</h1>
        </div>
        <span className="sandbox-step">01 / WATCH & EXPLORE</span>
      </div>
      <div className="sandbox-layout">
        <motion.div
          layoutId={`opportunity-${id}`}
          className="sandbox-media-column"
          transition={spring}
        >
          <div
            className={`fan-media-frame ${variant?.type === "image" ? "image-test" : ""}`}
            style={{
              backgroundImage: `url(${variant?.image || opportunity.image})`,
            }}
          >
            {variant?.type === "image" || variant?.type === "carousel" ? (
              <motion.img
                key={frame}
                src={variant.images?.[frame] || variant.src}
                alt={`Assigned creative artwork ${frame + 1}`}
                drag={variant.type === "carousel" ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.15}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 40) setFrame(Math.max(0, frame - 1));
                  if (info.offset.x < -40)
                    setFrame(
                      Math.min((variant.images?.length || 1) - 1, frame + 1),
                    );
                }}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={spring}
              />
            ) : variant?.type === "audio" ? (
              <>
                <img src={variant.image} alt="Assigned audio artwork" />
                <audio {...sharedProps} />
                <div className="audio-wave-art" aria-hidden="true">
                  ▂ ▄ ▆ ▃ ▇ ▄ ▂ ▅ ▃ ▆ ▄ ▂
                </div>
              </>
            ) : (
              <video {...sharedProps} playsInline />
            )}
            <span className="fan-media-private">
              <ShieldCheck size={10} />
              PRIVATE RESEARCH
            </span>
            {(variant?.type === "video" || variant?.type === "audio") &&
              !playing &&
              !error && (
                <button
                  className="sandbox-big-play"
                  aria-label="Play assigned media"
                  onClick={() => void toggle()}
                >
                  <Play size={26} fill="currentColor" />
                </button>
              )}
            {error && (
              <div className="media-error">
                <p>The preview needs another try.</p>
                <Button
                  onClick={() => {
                    setError(false);
                    media.current?.load();
                  }}
                >
                  Retry media
                </Button>
              </div>
            )}
            <div className="fan-media-footer">
              <span>AN EXCLUSIVE FIRST IMPRESSION</span>
              <strong>
                After Hours<span>.</span>
              </strong>
            </div>
          </div>
          {variant?.type !== "image" && variant?.type !== "carousel" && (
            <div className="sandbox-player">
              <div className="sandbox-player-row">
                <IconButton
                  aria-label={
                    playing ? "Pause assigned media" : "Play assigned media"
                  }
                  onClick={() => void toggle()}
                >
                  {playing ? <Pause size={17} /> : <Play size={17} />}
                </IconButton>
                <span>
                  {time.toFixed(1)} <small>/ {duration.toFixed(1)}s</small>
                </span>
                <IconButton aria-label="Replay assigned media" onClick={replay}>
                  <RotateCcw size={15} />
                </IconButton>
                <IconButton
                  aria-label={
                    muted ? "Unmute assigned media" : "Mute assigned media"
                  }
                  onClick={() => setMuted(!muted)}
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </IconButton>
                <label className="volume-slider">
                  <input
                    aria-label="Playback volume"
                    type="range"
                    min="0"
                    max="1"
                    step=".05"
                    value={volume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      setMuted(false);
                      if (media.current) media.current.volume = v;
                    }}
                  />
                </label>
                <IconButton
                  aria-label="Fullscreen assigned media"
                  onClick={() => void media.current?.requestFullscreen()}
                >
                  <Maximize size={15} />
                </IconButton>
              </div>
              <input
                aria-label="Assigned media progress"
                type="range"
                min="0"
                max={duration}
                step=".05"
                value={time}
                onChange={(e) => seek(Number(e.target.value))}
              />
            </div>
          )}
          {variant?.type === "carousel" && (
            <div className="research-image-sequence">
              <IconButton
                aria-label="Previous artwork"
                disabled={frame === 0}
                onClick={() => setFrame(frame - 1)}
              >
                <ChevronLeft size={18} />
              </IconButton>
              <span>
                {frame + 1} / {variant.images?.length || 1} · Swipe to inspect
              </span>
              <IconButton
                aria-label="Next artwork"
                disabled={frame === (variant.images?.length || 1) - 1}
                onClick={() => setFrame(frame + 1)}
              >
                <ChevronRight size={18} />
              </IconButton>
            </div>
          )}
          <DemoLabel>
            Licensed sample media · supplied demo assignment
          </DemoLabel>
        </motion.div>
        <aside className="sandbox-instructions">
          <span className="eyebrow">ONE LISTEN. YOUR OWN OPINION.</span>
          <h2>
            Let it play.
            <br />
            See how it feels.
          </h2>
          <p>
            Watch or inspect the creative, then tell us what stood out. Replay
            whenever you want.
          </p>
          <div className="sandbox-instruction">
            <span>01</span>
            <p>
              Take in the assigned material.
              <small>You’re seeing one private research assignment.</small>
            </p>
          </div>
          <div className="sandbox-instruction">
            <span>02</span>
            <p>
              Share your first impression.
              <small>
                There are no right answers. Negative feedback is equally
                welcome.
              </small>
            </p>
          </div>
          <div className="sandbox-instruction">
            <span>03</span>
            <p>
              A fair exchange.
              <small>
                Validated participation counts toward your next reward
                milestone.
              </small>
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              media.current?.pause();
              go(`fan/feedback/${id}`);
            }}
          >
            Give my feedback
            <ArrowRight size={15} />
          </Button>
          <div className="playback-consent">
            <ShieldCheck size={13} />
            <span>
              With your consent, playback actions are recorded for this test.
              Watch time alone does not determine validity.
            </span>
          </div>
        </aside>
      </div>
      <Modal
        open={leave}
        onClose={() => setLeave(false)}
        title="Leave this test?"
        description="Your progress stays in this session if you return. Leaving does not submit a response."
      >
        <div className="modal-actions">
          <Button onClick={() => setLeave(false)}>Keep exploring</Button>
          <Button
            variant="primary"
            onClick={() => {
              event("early-exit");
              media.current?.pause();
              go("fan/discover");
            }}
          >
            Leave test
          </Button>
        </div>
      </Modal>
    </div>
  );
}
