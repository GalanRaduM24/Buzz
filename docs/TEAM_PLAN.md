# Creator Studio — împărțire pe 4 oameni

Starea de acum: tot fluxul nou merge cap-coadă pe **mock-uri**.
Intri (Artist demo) → ți se cer canalele (`#artist/channels`) → Overview / Posts / HitLab.
Vechiul HitLab (experimente cu testeri) și Internet Pulse sunt încă acolo (Pulse în nav, experimentele din ⌘K → „Panel experiments”).

## Harta codului nou

| Fișier                                    | Ce face                                                                                                    |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/creator/types.ts`                    | Modelul de date: `Channel`, `CreatorOverview`, `Post`, `Advice`, `SandboxResult`, `FollowerFeedback`       |
| `src/creator/api.ts`                      | **Seam-ul de integrare** `CreatorApi` (implementare mock) + `adviseFor(post)` (status și sfat per postare) |
| `src/creator/mock.ts`                     | Date sintetice, deterministe după handle/link                                                              |
| `src/creator/store.ts`                    | Zustand: canale (în sessionStorage), overview, postări, simularea „live”, rezultate HitLab                 |
| `src/creator/ChannelSetup.tsx`            | Ecranul de start: adaugi canalele                                                                          |
| `src/creator/Overview.tsx`                | Tab 1: nume, descriere, top 3 + 2 audiențe, 5 discuții, grafic, concluzie, sfaturi                         |
| `src/creator/Posts.tsx`, `PostDetail.tsx` | Tab 2: lista live cu status + detaliul unei postări                                                        |
| `src/creator/HitLabSandbox.tsx`           | Tab 3: clip unlisted → research → distribuire către top followers                                          |
| `src/creator.css`                         | Stilurile modulului (prefix `cr-`)                                                                         |

Regulă comună: **UI-ul vorbește doar cu `creatorApi`** din `api.ts`. Cine leagă date reale schimbă implementarea de acolo (sau un backend în spatele ei), nu componentele. Dacă se schimbă forma datelor, se schimbă întâi `types.ts`, apoi se anunță ceilalți.

---

## 1. Backend + Overview cu LLM — „Persoana A”

**Scop:** Overview-ul să fie generat real, nu din `mockOverview`.

- Un backend mic (Node/Express, Hono sau funcții serverless) cu endpoint-ul `POST /api/creator/analyze { channels }` care întoarce `CreatorOverview`.
- Apel LLM cu web search și structured output, cu schema JSON derivată din `types.ts`. Prompt-ul cere: descriere, top 3 audiențe + 2 emergente, maximum 5 discuții cu surse, concluzie, sfaturi.
- Numele și descrierea vin din web search. Audiența și discuțiile pot fi întâi doar LLM, iar mai târziu din comentariile aduse de Persoana B.
- Graficul de views: până există date reale, păstrați mock-ul pentru `views`, dar marcați-l în UI.
- Cache pe rezultat (per set de canale) ca să nu plătiți apelul la fiecare refresh.
- Cheia API stă doar pe server (`.env`), niciodată în frontend.

**Gata când:** `analyzeCreator` din `api.ts` face `fetch` la backend, iar pentru un handle real apar date plauzibile.

## 2. Ingestie postări + comentarii (Posts live) — „Persoana B”

**Scop:** lista de postări și comentariile să vină de pe platforme, iar statusul să fie calculat pe ele.

- Începeți cu **YouTube Data API** (cel mai ușor: videouri + comentarii oficial). Apoi TikTok/Instagram printr-un provider de scraping (Apify etc.) sau, pentru demo, fixtures înregistrate.
- Endpoint `GET /api/creator/posts` + „timp real”: polling la 30–60 s sau SSE/WebSocket. Înlocuiți `tick()` din `store.ts` cu update-uri de la server.
- Clasificarea comentariilor (sentiment + teme + „grup care se simte jignit”) cu LLM în batch. Rezultatul umple `sentiment`, `themes`, `flag`.
- `adviseFor()` din `api.ts` e acum rule-based. Mutați-l pe server sau îmbogățiți-l cu LLM, păstrând aceleași 4 acțiuni: continue / follow-up / respond / delete-apologize.
- Bonus: notificare când o postare trece în `alert`.

**Gata când:** canalul YouTube real al cuiva apare în tab cu comentarii reale și status corect.

## 3. HitLab (sandbox + feedback de la fani) — „Persoana C”

**Scop:** analiza clipului să fie reală, iar distribuirea către followeri să meargă.

- `analyzeClip`: descarcă sau citește clipul unlisted (YouTube unlisted / Drive), extrage transcript și cadre cheie, apoi îl trimite la un model multimodal împreună cu **audiențele din Overview** ca context. Răspunsul e un `SandboxResult`.
- Folosiți segmentele reale din `overview.mainAudience` / `emergingAudience` în loc de cele hardcodate în mock.
- Distribuirea: generați un link privat (`#invite/<token>`; există deja o rută `invite` în `Auth`) unde followerul vede clipul și lasă rating + comentariu. Se poate reutiliza o parte din fluxul vechi de Fan (`src/research/Fan.tsx`, `Feedback.tsx`).
- „Top followers” reali: cei mai activi comentatori din datele Persoanei B.
- Decizie de luat: ce păstrăm din vechiul HitLab de experimente (A/B pe variante, retenție). Propunere: „Compare variants” ca opțiune avansată în sandbox.

**Gata când:** pui un link unlisted real, primești o analiză despre clipul respectiv, trimiți linkul, iar un coleg care îl deschide apare în feedback.

## 4. Produs, UX și calitate — „Persoana D”

**Scop:** demo-ul să arate și să se simtă ca un produs, nu ca un prototip.

- Curățenie de domeniu: textele rămase despre muzică („artist”, „tracks”, genuri) în onboarding, profil, auth, README. Decizie: păstrăm sau scoatem Internet Pulse și rolul de Fan.
- Ecranul de canale: validare mai bună per platformă, iconițe reale, eventual OAuth „Connect with YouTube”.
- Overview: stări de eroare și de date lipsă, cu „Refresh” care arată ce s-a schimbat.
- Posts: filtre pe status, căutare, iar pe detaliu draft-uri reale pentru pinned reply / apology script (apel LLM).
- Mobil: verificare pe 375 px (CSS-ul nou are un singur breakpoint, la 900 px).
- **Teste:** testele Playwright din `tests/` presupun vechiul flux (artistul ajunge direct la experimente). Acum fiecare sesiune nouă de artist trece prin `#artist/channels`. Trebuie un helper care adaugă canalele demo, apoi teste noi pentru Overview / Posts / HitLab și actualizarea listelor de rute din `accessibility.spec.ts`.
- Scriptul de demo pentru juriu (2–3 minute): canale → overview → postarea „accent” devine roșie live → detaliu cu sfat → HitLab → feedback de la fani.

**Gata când:** `npm run lint`, `npm run build` și `npm run test:e2e` trec, iar demo-ul rulează fără să explice nimeni ce e mock.

---

## Dependențe între oameni

```
A (overview + audiențe) ──► C (HitLab folosește audiențele)
B (postări + comentarii) ──► C (top followers reali)
B ──► A (discuțiile pot veni din comentarii reale)
D lucrează în paralel; atinge mai ales UI, nu api.ts
```

Ordinea propusă: A și B pornesc în paralel pe backend (același server, rute diferite), C pornește pe mock-uri și trece pe date reale când A și B sunt gata, iar D lucrează în paralel tot timpul.

Ca să evitați conflictele, fiecare lucrează pe branch-ul lui: `feat/overview-llm`, `feat/posts-ingest`, `feat/hitlab-sandbox`, `chore/ux-tests`. Fișierele comune sunt `types.ts` și `api.ts`; modificările lor merg în PR-uri mici, anunțate.
