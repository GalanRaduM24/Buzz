import { Component } from "react";
import type { ReactNode, ErrorInfo } from "react";
export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Do not log research content or private media. */
  }
  render() {
    if (this.state.failed)
      return (
        <div className="app-error">
          <span className="hitlab-wordmark">hitlab.</span>
          <h1>Let’s find our place again.</h1>
          <p>
            The workspace could not load. Reload to try again; private session
            feedback may be cleared.
          </p>
          <button className="button primary" onClick={() => location.reload()}>
            Reload workspace
          </button>
        </div>
      );
    return this.props.children;
  }
}
