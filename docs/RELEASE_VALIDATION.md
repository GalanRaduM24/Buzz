# Release validation

## Reported hotfix evidence

The following results were reported for hotfix commit `88b2f19`; they are distinct evidence types:

- **Mocked checks:** 10/10 targeted mocked tests passed; additional backend tests had 8 passes and 3 skips; type-check passed. These checks do not prove live provider availability.
- **Genuine provider check:** one real Claude request for INNA returned HTTP 200 and rendered successfully. No Gemini request was necessary. This was a single provider verification, not part of the mocked test totals, and was not repeated during this integration.

## Retry bounds

One logical Studio generation attempts at most the configured primary provider and one sequential fallback. Claude permits at most one schema-correction turn; it shares the fixed `MAX_RESUMES` loop budget (four Claude stream-call slots total), and Anthropic SDK retries are disabled. The shared transport wrapper retries one pre-generation 503/529 overload at most once within the existing deadline. Gemini's structured-output compatibility fallback is attempted at most once. There is no unbounded provider retry loop.

## Integration validation

The integrated API contract was regenerated from the runtime schemas. Final local results:

- Type-check, production build, and lint passed.
- Credential-free backend suite: 29 passed, 3 provider-dependent tests skipped, 0 failed.
- Focused browser smoke: 14 passed, including talent isolation, LIVE/Demo boundaries, Growth, Pulse, Content, and saved Studio comparison.
- Secret history scan: 61 findings classified as 58 verified file digests and 3 exact historical public-token exceptions; 0 unresolved. No secret values were emitted.
- Dependency audit: 0 vulnerabilities.

The browser and backend checks used mocks and disabled provider access; no paid AI inference was triggered. The reported genuine Claude check above was not repeated.
