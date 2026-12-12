/** App-only metadata: /pitch has a separate entry and retains its own identity. */
export function applyBuzzMetadata() {
  document.title = "Buzz — Make some noise.";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", "#151515");
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute(
      "content",
      "Buzz. Make some noise. Private audience research, creator intelligence, and creative validation.",
    );
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) {
    icon.type = "image/png";
    icon.href = "/brand/buzz-icon.png";
  }
}
