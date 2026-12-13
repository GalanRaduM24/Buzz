import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import { ToastProvider } from "./components/ui";
import "./styles.css";
import "./hitlab.css";
import "./creator.css";
import "./refine.css";
import "./buzz-theme.css";
import "./night-studio.css";
import { applyBuzzMetadata } from "./brand";
applyBuzzMetadata();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </ToastProvider>
    </MotionConfig>
  </StrictMode>,
);
