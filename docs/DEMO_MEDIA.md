# Golden Demo media

The two saved Studio analyses are committed and readable without clips. Their optional original demonstration composites are **not footage of Antonia**. Some original AI text guessed her identity; it must not be treated as verified. Both saved strategic scores are corrected to 55/100.

The release inspected the local files. The owner identified `public/media/performance.mp4` as the visual source; its original external source URL and redistribution permission remain unverified. The probable soundtrack is **Cat Walk — Arulo**, Mixkit asset 371, supported by the existing marketing catalogue/license records and `marketing-video/project/public/cat-walk-arulo.mp3`; the exact composite soundtrack has not been independently confirmed. No asset-specific record proves public redistribution rights for all components. The two composites are therefore **not published**. The previously tracked `public/media/performance.mp4` is also removed from the current source tree and ignored; its bytes remain in existing Git history (history is not rewritten). The separate pitch preview already has an unavailable-media state, and legacy sample playback is optional. An assertion that demonstration use was authorized is not a public redistribution license. The separate Mixkit marketing-music record does not resolve these clips' rights.

| Exact filename | Bytes | SHA-256 |
| --- | ---: | --- |
| `stage-teaser-a.mp4` | 3,565,028 | `f17194d167e0c2883efd923584542a4313d4aff36fa6dd3fe5f4c58ccfc8e096` |
| `stage-teaser-b-titlecard.mp4` | 2,704,020 | `92dc633c63214baa9b69779a8ea6e628c7c2bb4c5ff2454d3e2062c688dd5251` |

These are approximately 11.378-second 1280×720 H.264/AAC files. A is the stage composite; B adds the NEW SINGLE / OUT NOW title card. They must remain byte-identical to preserve correspondence with the saved observations. Do not substitute unrelated footage, re-encode or change audio/title timings while keeping these findings.

## Authorized local installation

If you already have permission to use and process the exact originals, place both in an arbitrary local directory and run:

```sh
npm run demo:media -- /path/to/authorized-originals
npm run dev
```

The setup script verifies **both hashes before copying** to ignored `public/demo-media/`. It does not retrieve material from a public host, assert a license or run inference. No developer-specific directory is required. To verify metadata, muted playback and seeking for both saved variants without inference, run `node scripts/check-demo-playback.mjs` after installing the clips and Playwright Chromium. Do not commit the files. A clean checkout intentionally shows **Demonstration media is not installed. Saved findings remain available.**

Open Antonia → Studio to reopen each assessment or compare both variants. Playback is available only after valid originals are installed. Browser release smoke tests deliberately exercise the missing-media path; separate local validation records whether exact-file playback was tested. Do not describe default clean-checkout playback as working.

For public playback in a future release, obtain and document the footage, soundtrack and performer permissions, attribution, source URLs and distribution terms first. Do not add the walkthrough or edited marketing video to this source repository.
