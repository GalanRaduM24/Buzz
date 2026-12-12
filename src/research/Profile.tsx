import { useRef, useState } from "react";
import {
  Camera,
  Check,
  Download,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  Button,
  DemoLabel,
  Modal,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";
import { GenreChips } from "../auth/Onboarding";
import { useResearch, go } from "./state";
import { downloadJson } from "../lib/store";
export default function Profile() {
  const { profile, updateProfile, session, logout } = useResearch();
  const [draft, setDraft] = useState(profile);
  const [confirm, setConfirm] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const image = useRef<HTMLInputElement>(null);
  const notify = useToast();
  const fan = profile.role === "fan";
  function upload(f: File) {
    if (!f.type.startsWith("image/") || f.size > 2 * 1024 * 1024) {
      notify("Choose an image smaller than 2 MB.");
      return;
    }
    const r = new FileReader();
    r.onload = () => setDraft({ ...draft, avatar: String(r.result) });
    r.readAsDataURL(f);
  }
  return (
    <>
      <PageHeader
        eyebrow={`${fan ? "YOUR HITLAB" : "HITLAB"} / PROFILE & SETTINGS`}
        title="A little more you."
        subtitle="Your profile, preferences, and the choices that matter."
      >
        <DemoLabel>Session-only preferences</DemoLabel>
      </PageHeader>
      <form
        className="profile-workspace"
        onSubmit={(e) => {
          e.preventDefault();
          updateProfile(draft);
          notify("Profile preferences saved in this demo session.");
        }}
      >
        <aside className="profile-identity">
          <button
            type="button"
            className="large-avatar"
            aria-label="Change profile image"
            onClick={() => image.current?.click()}
          >
            {draft.avatar ? (
              <img src={draft.avatar} alt="Your profile" />
            ) : (
              <span>{draft.name.slice(0, 1)}</span>
            )}
            <i>
              <Camera size={15} />
            </i>
          </button>
          <input
            ref={image}
            hidden
            type="file"
            accept="image/*"
            onChange={(e) => {
              if (e.target.files?.[0]) upload(e.target.files[0]);
            }}
          />
          <h2>{draft.name}</h2>
          <span className="role-pill">
            {fan ? "FAN / TESTER" : "ARTIST / LABEL"}
          </span>
          <span className="small muted">{session?.email}</span>
          <div className="profile-privacy-note">
            <ShieldCheck size={18} />
            <p>
              Only relevant, consented audience details are used for research
              eligibility.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setConfirm(true)}
          >
            <LogOut size={14} />
            Sign out
          </Button>
        </aside>
        <div className="profile-fields">
          <section>
            <div className="numbered-heading">
              <UserRound size={17} />
              <h2>The essentials.</h2>
            </div>
            <div className="two-fields">
              <label className="field-label">
                {fan ? "Display name" : "Artist / label name"}
                <input
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              <label className="field-label">
                Market
                <Select
                  value={draft.market}
                  onChange={(e) =>
                    setDraft({ ...draft, market: e.target.value })
                  }
                >
                  <option>Romania</option>
                  <option>United Kingdom</option>
                  <option>United States</option>
                  <option>Germany</option>
                  <option>France</option>
                  <option>Other market</option>
                </Select>
              </label>
            </div>
            <div className="two-fields">
              <label className="field-label">
                Language
                <Select
                  value={draft.language}
                  onChange={(e) =>
                    setDraft({ ...draft, language: e.target.value })
                  }
                >
                  <option>English</option>
                  <option>Romanian</option>
                  <option>German</option>
                  <option>French</option>
                </Select>
              </label>
              {fan ? (
                <label className="field-label">
                  Adult age range
                  <Select
                    value={draft.age}
                    onChange={(e) =>
                      setDraft({ ...draft, age: e.target.value })
                    }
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
                  Profile link · optional
                  <input
                    type="url"
                    value={draft.links}
                    onChange={(e) =>
                      setDraft({ ...draft, links: e.target.value })
                    }
                    placeholder="https://…"
                  />
                </label>
              )}
            </div>
          </section>
          <section>
            <h2>Your music world.</h2>
            <div className="field-label">
              Genres
              <GenreChips
                selected={draft.genres}
                onChange={(genres) => setDraft({ ...draft, genres })}
              />
            </div>
            <label className="field-label">
              Research preferences
              <textarea
                rows={2}
                value={draft.objectives}
                onChange={(e) =>
                  setDraft({ ...draft, objectives: e.target.value })
                }
              />
            </label>
          </section>
          <section>
            <div className="numbered-heading">
              <ShieldCheck size={17} />
              <h2>On your terms.</h2>
            </div>
            <label className="settings-toggle">
              <span>
                <strong>Research notifications</strong>
                <small>
                  Updates on participation, review decisions, and your
                  workspace.
                </small>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={draft.notifications}
                onChange={(e) =>
                  setDraft({ ...draft, notifications: e.target.checked })
                }
              />
            </label>
            {fan && (
              <label className="settings-toggle">
                <span>
                  <strong>Research & playback consent</strong>
                  <small>
                    Turn off to stop joining new tests. No camera or hidden
                    monitoring.
                  </small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={draft.consent}
                  onChange={(e) =>
                    setDraft({ ...draft, consent: e.target.checked })
                  }
                />
              </label>
            )}
            <div className="row wrap">
              <Button type="button" onClick={() => setPrivacy(true)}>
                Privacy details
              </Button>
              <Button
                type="button"
                onClick={() =>
                  downloadJson(
                    { ...draft, avatar: undefined },
                    "hitlab-profile.json",
                  )
                }
              >
                <Download size={13} />
                Export profile
              </Button>
              {fan && (
                <Button type="button" onClick={() => go("fan/activity")}>
                  Review history
                </Button>
              )}
            </div>
          </section>
          <div className="profile-save">
            <span className="small muted">
              Changes apply to this browser session.
            </span>
            <Button variant="primary" type="submit">
              <Check size={14} />
              Save preferences
            </Button>
          </div>
        </div>
      </form>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Sign out of HitLab?"
        description="Private feedback and active media session data will be cleared."
      >
        <div className="modal-actions">
          <Button onClick={() => setConfirm(false)}>Keep exploring</Button>
          <Button
            variant="primary"
            onClick={() => {
              logout();
              go("auth/signin");
            }}
          >
            Sign out
          </Button>
        </div>
      </Modal>
      <Modal
        open={privacy}
        onClose={() => setPrivacy(false)}
        title="A private first impression."
        description="This preview holds research feedback in memory, not browser storage. Your demo session identifier is kept in sessionStorage. Local media stays on this device."
      >
        <p className="muted small">
          The production service will provide the final privacy notice,
          retention policy, data access, deletion, and consent endpoints. Demo
          consent can be withdrawn here. Research eligibility uses only the
          preferences you choose to share.
        </p>
        <div className="modal-actions">
          <Button onClick={() => setPrivacy(false)}>Done</Button>
        </div>
      </Modal>
    </>
  );
}
