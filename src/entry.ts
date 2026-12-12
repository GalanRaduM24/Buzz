if (/^\/pitch\/?$/.test(location.pathname)) {
  document.documentElement.dataset.hitlabPitch = "";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", "#1b1a18");
  void import("./pitch/main");
} else {
  void import("./main");
}
