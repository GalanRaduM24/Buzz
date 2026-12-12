import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Headphones, Mic2 } from "lucide-react";
import { AnimatedStepForm, Button, Select } from "../components/ui";
import { useResearch, go } from "../research/state";
import { genres } from "../research/fixtures";
import { spring } from "../lib/motion";
export function GenreChips({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (g: string[]) => void;
}) {
  return (
    <div className="genre-chips">
      {genres.map((g) => (
        <motion.button
          type="button"
          key={g}
          whileTap={{ scale: 0.94 }}
          animate={{
            backgroundColor: selected.includes(g)
              ? "var(--buzz-ink)"
              : "var(--buzz-paper)",
            color: selected.includes(g)
              ? "var(--buzz-paper)"
              : "var(--buzz-muted)",
          }}
          transition={spring}
          onClick={() =>
            onChange(
              selected.includes(g)
                ? selected.filter((x) => x !== g)
                : [...selected, g],
            )
          }
          aria-pressed={selected.includes(g)}
        >
          {selected.includes(g) && <Check size={12} />} {g}
        </motion.button>
      ))}
    </div>
  );
}
export default function Onboarding() {
  const { profile, updateProfile } = useResearch();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const fan = profile.role === "fan";
  const titles = fan
    ? [
        "A little about you.",
        "Find your frequency.",
        "Your opinion. Your choice.",
      ]
    : [
        "Let’s meet the artist.",
        "Who are you listening for?",
        "A question worth asking.",
      ];
  function next(e: React.FormEvent) {
    e.preventDefault();
    if (step === 1 && !profile.genres.length) {
      setError("Choose at least one music genre.");
      return;
    }
    if (step === 2 && fan && !profile.consent) {
      setError("Research consent is required to join tests.");
      return;
    }
    setError("");
    if (step < 2) setStep(step + 1);
    else {
      updateProfile({ onboarded: true });
      const session = useResearch.getState().session;
      if (session && !session.demo)
        try {
          localStorage.setItem(`hitlab-live-onboarded-${session.id}`, "true");
        } catch {
          /* ignore */
        }
      go(fan ? "fan/discover" : "artist/channels");
    }
  }
  return (
    <div className="onboarding-page">
      <header>
        <a className="hitlab-wordmark" href="#">
          buzz<span aria-hidden="true">✦</span>
        </a>
        <span className="role-pill">
          {fan ? "FAN / TESTER" : "ARTIST / LABEL"}
        </span>
        <button
          className="text-link"
          onClick={() => {
            useResearch.getState().logout();
            go("");
          }}
        >
          Sign out
        </button>
      </header>
      <main>
        <div className="onboarding-visual">
          <span className="onboard-icon">
            {fan ? <Headphones size={27} /> : <Mic2 size={27} />}
          </span>
          <div className="eyebrow">YOUR BUZZ, IN THREE STEPS</div>
          <h1>
            {fan
              ? "Good music.\nReal opinions."
              : "A closer look.\nA clearer direction."}
          </h1>
          <img
            src={fan ? "/media/vinyl.jpg" : "/media/studio.jpg"}
            alt="Music culture"
          />
          <p>
            {fan
              ? "Help artists understand what connects. Honest negative feedback is equally eligible for rewards."
              : "Bring your own creative. Ask the right questions. Listen before you release."}
          </p>
        </div>
        <div className="onboarding-form">
          <div className="step-indicator">
            {titles.map((_, i) => (
              <span key={i} className={i <= step ? "complete" : ""}>
                <motion.i
                  animate={{ scale: i === step ? 1.12 : 1 }}
                  transition={spring}
                >
                  {i < step ? (
                    <Check size={12} />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </motion.i>
                {i < 2 && <b />}
              </span>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <AnimatedStepForm
              key={step}
              onSubmit={next}
              initial={{ x: 25, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              transition={spring}
            >
              <div className="eyebrow accent">STEP {step + 1} OF 3</div>
              <h2>{titles[step]}</h2>
              {step === 0 ? (
                <>
                  <label className="field-label">
                    {fan ? "Display name" : "Artist or label name"}
                    <input
                      required
                      value={profile.name}
                      onChange={(e) => updateProfile({ name: e.target.value })}
                    />
                  </label>
                  {fan ? (
                    <label className="field-label">
                      Age range · adult participants
                      <Select
                        value={profile.age}
                        onChange={(e) => updateProfile({ age: e.target.value })}
                      >
                        <option>18–24</option>
                        <option>18–30</option>
                        <option>25–34</option>
                        <option>35–44</option>
                        <option>45+</option>
                      </Select>
                    </label>
                  ) : (
                    <label className="field-label">
                      Account role
                      <Select>
                        <option>Artist</option>
                        <option>Label</option>
                        <option>Manager / creative team</option>
                      </Select>
                    </label>
                  )}
                  <div className="two-fields">
                    <label className="field-label">
                      Market
                      <Select
                        value={profile.market}
                        onChange={(e) =>
                          updateProfile({ market: e.target.value })
                        }
                      >
                        {[
                          "Romania",
                          "United Kingdom",
                          "United States",
                          "Germany",
                          "France",
                          "Other market",
                        ].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </Select>
                    </label>
                    <label className="field-label">
                      Language
                      <Select
                        value={profile.language}
                        onChange={(e) =>
                          updateProfile({ language: e.target.value })
                        }
                      >
                        <option>English</option>
                        <option>Romanian</option>
                        <option>French</option>
                        <option>German</option>
                      </Select>
                    </label>
                  </div>
                </>
              ) : step === 1 ? (
                <>
                  <p className="muted">
                    Choose the genres that feel like your world.
                  </p>
                  <GenreChips
                    selected={profile.genres}
                    onChange={(g) => updateProfile({ genres: g })}
                  />
                  {fan ? (
                    <label className="field-label">
                      How do you discover music?
                      <Select
                        value={profile.discovery[0]}
                        onChange={(e) =>
                          updateProfile({ discovery: [e.target.value] })
                        }
                      >
                        <option>Playlists</option>
                        <option>Friends</option>
                        <option>Live shows</option>
                        <option>Music communities</option>
                      </Select>
                    </label>
                  ) : (
                    <label className="field-label">
                      Artist profile link{" "}
                      <span className="muted">Optional</span>
                      <input
                        type="url"
                        value={profile.links}
                        onChange={(e) =>
                          updateProfile({ links: e.target.value })
                        }
                        placeholder="https://…"
                      />
                    </label>
                  )}
                </>
              ) : fan ? (
                <>
                  <div className="consent-note">
                    <Check size={18} />
                    <p>
                      Watch or inspect private creative, then tell us what you
                      think. You earn points for every validated review,
                      whatever your opinion.
                    </p>
                  </div>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      required
                      checked={profile.consent}
                      onChange={(e) =>
                        updateProfile({ consent: e.target.checked })
                      }
                    />
                    I consent to audience research and recording playback
                    interactions during tests.
                  </label>
                  <p className="small muted">
                    No webcam, fingerprinting, or hidden monitoring. You can
                    leave a test or withdraw consent in your profile. Demo
                    rewards have no monetary value.
                  </p>
                </>
              ) : (
                <>
                  <label className="field-label">
                    What would you like to learn?
                    <textarea
                      required
                      rows={4}
                      value={profile.objectives}
                      onChange={(e) =>
                        updateProfile({ objectives: e.target.value })
                      }
                    />
                  </label>
                  <p className="small muted">
                    Your first experiment is a draft until you review the
                    audience, rewards, and content rights.
                  </p>
                </>
              )}
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <div className="onboard-actions">
                <Button
                  type="button"
                  onClick={() => setStep(Math.max(0, step - 1))}
                  disabled={step === 0}
                >
                  <ArrowLeft size={14} />
                  Back
                </Button>
                <Button variant="primary" type="submit">
                  {step === 2
                    ? fan
                      ? "Find my first listen"
                      : "Create my first experiment"
                    : "Continue"}
                  <ArrowRight size={14} />
                </Button>
              </div>
            </AnimatedStepForm>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
