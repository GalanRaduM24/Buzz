# Exact historical secret-scan exception

The sole exception is the historical Rollbar browser telemetry finding:

- Path: `marketing-video/licenses/mixkit-catalog.html`
- Historical blob: `c95d9ddcde172e5c0560adc42535bd0768e9ad66`
- Classification: public Rollbar `post_client_item` client token used by the browser SDK to submit telemetry; it is not a read or write token.
- Provenance: the captured public Mixkit catalog page, introduced in commit `63f081c`.
- Verification: the flagged value exactly matched the value in that historical blob and the page's `_rollbarConfig.accessToken`; comparison was performed in memory without displaying or using the value.
- Scope: this exact path and blob only. This does not exempt other Rollbar tokens, `accessToken` fields, files, or findings.
- Remediation: the current captured HTML no longer loads or invokes Rollbar. Its local error path still reports errors with `console.error`.

The exception is retained only because the public token remains reachable in existing Git history. History was not rewritten. Rollbar's browser-token and browser-SDK documentation describes this public client-token use:

- https://docs.rollbar.com/docs/access-tokens
- https://docs.rollbar.com/docs/browser-js
