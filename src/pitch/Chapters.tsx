import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  CirclePlay,
  Pause,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { Exchange, Mark, RecordFallback, Reticle, Wave } from "./graphics";
import { audiences, bountySteps, comments, hotspots, scenes } from "./story";

type Jump = (index: number, focus?: boolean) => void;

function Split({ lines, hero = false }: { lines: string[]; hero?: boolean }) {
  const Heading = hero ? "h1" : "h2";
  return (
    <Heading tabIndex={-1} aria-label={lines.join(" ")} className="p-headline">
      {lines.map((line) => (
        <span className="p-line" key={line} aria-hidden="true">
          <span className="p-line-inner">
            {line.split(" ").map((word, i) => (
              <span className="p-word" key={i}>
                {i > 0 && " "}
                {word}
              </span>
            ))}
          </span>
        </span>
      ))}
    </Heading>
  );
}

function Scene({
  i,
  children,
  pin = false,
}: {
  i: number;
  children: ReactNode;
  pin?: boolean;
}) {
  return (
    <section
      className={`p-scene p-${i === 8 ? "finale" : scenes[i].id}${pin ? " p-pinned" : ""}`}
      id={scenes[i].id}
      data-scene={i}
      aria-label={scenes[i].title}
    >
      <div className="p-panel">{children}</div>
    </section>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="p-kicker">
      <span aria-hidden="true" />
      {children}
    </p>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <span className="p-caption">{children}</span>;
}

function Sandbox({ active }: { active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(11.378);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState(false);
  const [source, setSource] = useState(false);

  useEffect(() => {
    if (active) setSource(true);
    else video.current?.pause();
  }, [active]);

  function seek(target: number) {
    if (video.current) video.current.currentTime = target;
    setTime(target);
    setSelected(target >= 8 ? 2 : target >= 4 ? 1 : 0);
  }

  return (
    <div className="p-sandbox p-visual">
      <div className="p-player">
        {!error && <video
          ref={video}
          src={source ? "/media/performance.mp4" : undefined}
          poster="/pitch/performance-poster.jpg"
          muted
          playsInline
          preload={active ? "metadata" : "none"}
          aria-label="HitLab sample performance video"
          onLoadedMetadata={(event) => {
            const media = event.currentTarget;
            setDuration(media.duration);
            if (time > 0) media.currentTime = time;
          }}
          onTimeUpdate={(event) => {
            const current = event.currentTarget.currentTime;
            setTime(current);
            setSelected(current >= 8 ? 2 : current >= 4 ? 1 : 0);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setError(true)}
        />}
        <Caption>
          <span className="p-live-dot" /> SAMPLE CLIP / PRIVATE PREVIEW
        </Caption>
        <button
          className="p-player-play"
          type="button"
          aria-label={playing ? "Pause sample clip" : "Play sample clip"}
          disabled={error}
          onClick={() => {
            const media = video.current;
            if (!media) return;
            if (media.paused) void media.play().catch(() => setError(true));
            else media.pause();
          }}
        >
          {playing ? <Pause /> : <CirclePlay />}
        </button>
        {error && (
          <span className="p-media-error" role="status">
            Video preview unavailable. The research notes are still available
            below.
          </span>
        )}
      </div>
      <div className="p-track">
        <div className="p-curve-label p-caption">
          <span>Predicted attention · illustrative</span>
          <span>No measured retention</span>
        </div>
        <svg
          className="p-curve"
          viewBox="0 0 400 48"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 39H400M0 21H400" className="p-curve-grid" />
          <path
            d="M0 14C27 14 43 15 68 23S100 29 123 22S153 12 178 17S205 32 238 33S281 27 304 31S369 35 400 38"
            className="p-curve-hypothesis"
            pathLength="1"
            data-draw
          />
          <line
            x1={(time / duration) * 400}
            x2={(time / duration) * 400}
            y1="0"
            y2="48"
            className="p-curve-playhead"
          />
        </svg>
        <label className="p-sr" htmlFor="p-seek">
          Sample video timeline
        </label>
        <input
          id="p-seek"
          type="range"
          min="0"
          max={duration}
          step=".05"
          value={time}
          onChange={(event) => seek(Number(event.target.value))}
        />
        <div
          className="p-hotspots"
          aria-label="Timestamped research observations"
        >
          {hotspots.map((item, index) => (
            <button
              key={item.time}
              type="button"
              aria-pressed={selected === index}
              onClick={() => seek(item.time)}
            >
              00:{String(item.time).padStart(2, "0")} <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="p-observation">
        <ScanLine size={17} aria-hidden="true" />
        <div>
          <strong>{hotspots[selected].label}</strong>
          <p>{hotspots[selected].detail}</p>
        </div>
      </div>
    </div>
  );
}

export function Chapters({
  jump,
  bounty,
  setBounty,
  active,
  launch,
}: {
  jump: Jump;
  bounty: number;
  setBounty: (index: number) => void;
  active: number;
  launch: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const step = bountySteps[bounty];
  return (
    <main id="p-story">
      <Scene i={0}>
        <div className="p-hero-grid" aria-hidden="true" />
        <div className="p-hero-art" data-core-anchor>
          <Reticle />
          <RecordFallback />
          <div className="p-core-label" aria-hidden="true">
            <i />
            <span>
              FIG. 01
              <br />
              <b>
                AUDIENCE
                <br />
                INTELLIGENCE CORE
              </b>
            </span>
          </div>
        </div>
        <div className="p-hero-copy p-content">
          <Kicker>Audience research for creators</Kicker>
          <Split hero lines={["DON’T GUESS.", "TEST IT."]} />
          <p className="p-hero-deck">
            Understand your audience
            <br className="p-hero-break" /> before the world reacts.
          </p>
          <button
            type="button"
            className="p-start p-magnetic"
            onClick={() => jump(1, true)}
          >
            <span>
              <ArrowDown size={16} aria-hidden="true" />
            </span>{" "}
            Begin the experience
          </button>
        </div>
        <div className="p-hero-band p-caption" aria-hidden="true">
          <div>
            <Wave />
            <span>AUDIENCE SIGNAL</span>
          </div>
          <span>PRIVATE RESEARCH / CREATIVE INTELLIGENCE</span>
          <span>01 — OPENING</span>
        </div>
      </Scene>

      <Scene i={1} pin>
        <div className="p-noise-field p-visual" aria-hidden="true">
          <img src="/pitch/listening-session.jpg" alt="" loading="lazy" />
          <div className="p-noise-bars" />
          {comments.map((comment, index) => (
            <span
              className="p-fragment"
              data-fragment
              key={comment}
              style={{ "--i": index } as React.CSSProperties}
            >
              {comment}
            </span>
          ))}
          <Wave />
          <div className="p-noise-resolved">
            <Mark />
            <span>Comments → themes → research questions</span>
          </div>
        </div>
        <div className="p-content p-noise-copy">
          <Kicker>The noise</Kicker>
          <Split lines={["WHAT IF YOU COULD", "KNOW BEFORE", "YOU POST?"]} />
          <p>
            Creators publish before they know how people will react. Analytics
            live on different platforms, and the feedback that matters hides in
            thousands of comments.
          </p>
        </div>
      </Scene>

      <Scene i={2} pin>
        <div className="p-content p-two-up">
          <div className="p-copy">
            <Kicker>Creator Intelligence / The past</Kicker>
            <Split lines={["UNDERSTAND", "YOUR AUDIENCE."]} />
            <p>
              Bring audience segments, growth opportunities, social performance,
              public conversations, and market trends into one view.
            </p>
            <div className="p-signal-list" aria-hidden="true">
              {[
                "Audience segments",
                "Social performance",
                "Public discussions",
                "Market trends",
              ].map((item) => (
                <span key={item} data-signal>
                  {item}
                  <ArrowRight size={13} />
                </span>
              ))}
            </div>
          </div>
          <figure className="p-product-shot p-visual" data-parallax>
            <div
              className="p-product-picture"
              data-shader-media="/pitch/creator-intelligence.jpg"
            >
              <img
                src="/pitch/creator-intelligence.jpg"
                alt="The existing HitLab Creator Intelligence Overview with demo data"
                loading="lazy"
              />
            </div>
            <figcaption className="p-caption">
              <span>Creator Intelligence</span>
              <span>HitLab product capture / Demo data</span>
            </figcaption>
            <div
              className="p-research-signal"
              data-research-anchor
              aria-hidden="true"
            >
              <Wave />
              <span className="p-caption">Audience signal</span>
            </div>
          </figure>
        </div>
      </Scene>

      <Scene i={3} pin>
        <div className="p-content p-two-up">
          <div className="p-copy">
            <Kicker>Content Monitor / The present</Kicker>
            <Split
              lines={["DON’T JUST COUNT", "COMMENTS.", "UNDERSTAND THEM."]}
            />
            <p>
              Follow recurring audience reactions to find emerging issues and
              opportunities. Open the evidence behind the recommendation.
            </p>
          </div>
          <div className="p-pipeline p-visual">
            <Caption>Illustrative feedback</Caption>
            <div className="p-pipeline-quotes">
              {[comments[0], comments[2], comments[4]].map((comment) => (
                <q data-pipeline key={comment}>
                  {comment}
                </q>
              ))}
            </div>
            <svg
              viewBox="0 0 360 70"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                data-draw
                pathLength="1"
                d="M25 0v15q0 12 12 12h126q17 0 17 17v26M180 0v70M335 0v15q0 12-12 12H197q-17 0-17 17v26"
              />
            </svg>
            <div className="p-theme" data-pipeline>
              <span className="p-live-dot" /> Emerging theme{" "}
              <strong>Vocals arrive too late</strong>
            </div>
            <details className="p-evidence" open>
              <summary>Recommendation and evidence</summary>
              <p>
                Test an edit with the vocal earlier. The example comments point
                to the opening, and multiple viewers explicitly mention the
                voice.
              </p>
            </details>
          </div>
        </div>
      </Scene>

      <Scene i={4} pin>
        <div className="p-content p-two-up">
          <div className="p-copy">
            <Kicker>HitLab Sandbox / The future</Kicker>
            <Split lines={["GET FEEDBACK", "BEFORE YOU", "GET HATE."]} />
            <p>
              Better to hear it from 50 people in private than 50,000 in public.
            </p>
            <dl className="p-method">
              <div>
                <dt>Gemini analysis</dt>
                <dd>
                  Estimates audience fit and flags moments to test. Example
                  edit: move the vocal entrance earlier.
                </dd>
              </div>
              <div>
                <dt>Measured behavior</dt>
                <dd>
                  Viewing and feedback from participants in a private test.
                </dd>
              </div>
            </dl>
          </div>
          <Sandbox active={active === 4} />
        </div>
      </Scene>

      <Scene i={5} pin>
        <div className="p-content p-two-up">
          <div className="p-copy">
            <Kicker>Bounty Marketplace</Kicker>
            <Split lines={["REAL PEOPLE.", "REAL FEEDBACK.", "REAL VALUE."]} />
            <p>
              Real people validate creative hypotheses. Participants earn points
              for feedback that meets the brief.
            </p>
          </div>
          <div className="p-voucher p-visual">
            <div className="p-ticket-stage" data-voucher-anchor>
              <div className="p-ticket-fallback" aria-hidden="true">
                <Mark />
                <span>HITLAB® / RESEARCH PASS</span>
                <strong>{step.stamp}</strong>
              </div>
            </div>
            <ol className="p-ticket-steps" aria-label="Bounty walkthrough">
              {bountySteps.map((item, index) => (
                <li key={item.short}>
                  <button
                    type="button"
                    aria-pressed={bounty === index}
                    onClick={() => setBounty(index)}
                    title={item.title}
                  >
                    {item.short}
                  </button>
                </li>
              ))}
            </ol>
            <div className="p-ticket-copy" aria-live="polite">
              <Caption>{String(bounty + 1).padStart(2, "0")} / 07</Caption>
              <div>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </div>
            </div>
          </div>
        </div>
      </Scene>

      <Scene i={6} pin>
        <div
          className="p-impact-portrait"
          data-shader-media="/pitch/listening-session.jpg"
          data-parallax
        >
          <img src="/pitch/listening-session.jpg" alt="" loading="lazy" />
        </div>
        <div className="p-content p-impact-copy">
          <Kicker>Who it helps</Kicker>
          <h2 className="p-sr" tabIndex={-1}>
            Who HitLab helps
          </h2>
          <div className="p-audiences">
            {audiences.map((item) => (
              <div data-audience key={item.name}>
                <h3>{item.name}</h3>
                <p>{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </Scene>

      <Scene i={7} pin>
        <div className="p-content p-two-up">
          <div className="p-copy">
            <Kicker>The business model</Kicker>
            <Split lines={["RESEARCH", "IS AN EXCHANGE."]} />
            <dl className="p-model-roles">
              <div>
                <dt>Creators</dt>
                <dd>Pay for audience intelligence and research experiments.</dd>
              </div>
              <div>
                <dt>Participants</dt>
                <dd>Provide authentic feedback and receive rewards.</dd>
              </div>
              <div>
                <dt>HitLab</dt>
                <dd>Connects creators and participants.</dd>
              </div>
            </dl>
          </div>
          <div className="p-visual">
            <Exchange />
          </div>
        </div>
      </Scene>

      <Scene i={8}>
        <div className="p-final-art" data-final-anchor aria-hidden="true">
          <Reticle />
          <span>
            hitlab<span>.</span>
          </span>
        </div>
        <div className="p-content p-ending">
          <Kicker>HitLab</Kicker>
          <Split lines={["DON’T GUESS.", "TEST IT."]} />
          <p>
            Test before you release.
            <br />
            Understand after you publish.
          </p>
          <div className="p-final-actions">
            <a className="p-launch p-magnetic" href="/" onClick={launch}>
              Launch HitLab <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            <button type="button" onClick={() => jump(2, true)}>
              Explore the product <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => jump(0, true)}>
              <RotateCcw size={14} aria-hidden="true" /> Restart presentation
            </button>
          </div>
        </div>
        <AudioLines
          className="p-final-wave"
          strokeWidth={1}
          aria-hidden="true"
        />
      </Scene>
    </main>
  );
}
