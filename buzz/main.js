import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { audiences, concepts, creators, trends, workflow } from "./demos.js";

gsap.registerPlugin(ScrollTrigger);
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const menu = $(".menu-toggle");
const nav = $(".site-nav");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  nav.classList.toggle("is-open", open);
}

menu.addEventListener("click", () =>
  setMenu(menu.getAttribute("aria-expanded") !== "true"),
);
nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".masthead")) setMenu(false);
});
window
  .matchMedia("(min-width: 821px)")
  .addEventListener("change", () => setMenu(false));

function selectPressButton(buttons, selected) {
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(selected(button)));
  }
}

function enter(element, distance = 8) {
  if (reducedMotion.matches) return;
  gsap.fromTo(
    element,
    { y: distance, opacity: 0.6 },
    {
      y: 0,
      opacity: 1,
      duration: 0.37,
      ease: "power3.out",
      overwrite: true,
      clearProps: "transform,opacity",
    },
  );
}

const trendButtons = $$("[data-trend]");
const chart = $(".chart-path");
const chartArea = $(".chart-area");
const radarSweep = $(".radar-sweep");
const plot = [...trends.run.momentum];
let chartTween;

function drawChart() {
  const points = plot
    .map((value, index) => {
      const x = Math.round((index * 340) / (plot.length - 1));
      return x + "," + value.toFixed(1);
    })
    .join(" ");
  chart.setAttribute("points", points);
  chartArea.setAttribute("d", "M" + points + "V73H0Z");
}

for (const button of trendButtons) {
  button.addEventListener("click", () => {
    const key = button.dataset.trend;
    const trend = trends[key];
    selectPressButton(trendButtons, (choice) => choice.dataset.trend === key);
    $(".trend-category").textContent = trend.category;
    $(".trend-title").textContent = trend.title;
    $(".trend-copy").textContent = trend.copy;
    chartTween?.kill();
    if (reducedMotion.matches) {
      plot.splice(0, plot.length, ...trend.momentum);
      drawChart();
    } else {
      enter($(".trend-read"));
      chartTween = gsap.to(plot, {
        endArray: trend.momentum,
        duration: 0.62,
        ease: "power3.out",
        onUpdate: drawChart,
      });
    }
  });
}

const formatButtons = $$("[data-format]");
let conceptIndex = 0;
let format = "hook";

function updateStudio() {
  const concept = concepts[conceptIndex];
  const [label, title, copy] = concept[format];
  $(".output-label").textContent = label;
  $(".output-title").textContent = title;
  $(".output-copy").textContent = copy;
  enter($(".studio-output"));
}

for (const button of formatButtons) {
  button.addEventListener("click", () => {
    format = button.dataset.format;
    selectPressButton(formatButtons, (choice) => choice === button);
    updateStudio();
  });
}

$("#generate").addEventListener("click", () => {
  conceptIndex = (conceptIndex + 1) % concepts.length;
  const concept = concepts[conceptIndex];
  const visual = $(".studio-visual");
  const image = $(".studio-image");
  visual.dataset.concept = concept.key;
  image.alt = concept.alt;
  image.src = "/media/studio-" + concept.key + ".webp";
  $(".studio-concept").textContent = concept.name;
  updateStudio();
  enter($(".studio-visual-bottom"), 12);
});

const creatorButtons = $$("[data-creator]");
for (const button of creatorButtons) {
  button.addEventListener("click", () => {
    selectPressButton(creatorButtons, (choice) => choice === button);
    const description = $(".creator-description");
    description.textContent = creators[button.dataset.creator];
    enter(description, 4);
  });
}

function setupTabs(selector, update) {
  const buttons = $$(selector);
  function select(index, focus) {
    const current = buttons[index];
    for (const button of buttons) {
      const selected = button === current;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    const panel = document.getElementById(
      current.getAttribute("aria-controls"),
    );
    panel.setAttribute("aria-labelledby", current.id);
    update(current, panel);
    if (focus) current.focus();
  }

  buttons.forEach((button, index) => {
    button.addEventListener("click", () => select(index, false));
    button.addEventListener("keydown", (event) => {
      const last = buttons.length - 1;
      const next = {
        ArrowUp: index === 0 ? last : index - 1,
        ArrowLeft: index === 0 ? last : index - 1,
        ArrowDown: index === last ? 0 : index + 1,
        ArrowRight: index === last ? 0 : index + 1,
        Home: 0,
        End: last,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
}

const workflowList = $(".workflow-select");
const narrowWorkflow = window.matchMedia("(max-width: 700px)");
function setWorkflowOrientation() {
  workflowList.setAttribute(
    "aria-orientation",
    narrowWorkflow.matches ? "horizontal" : "vertical",
  );
}
setWorkflowOrientation();
narrowWorkflow.addEventListener("change", setWorkflowOrientation);

setupTabs("[data-step]", (button, panel) => {
  const step = button.dataset.step;
  const [label, title, description] = workflow[step];
  panel.dataset.stage = step;
  $(".workflow-label").textContent = label;
  $(".workflow-title").textContent = title;
  $(".workflow-description").textContent = description;
  enter($(".workflow-copy"));
});

setupTabs("[data-audience]", (button) => {
  const audience = audiences[button.dataset.audience];
  $(".audience-headline").textContent = audience.title;
  $(".audience-summary").textContent = audience.summary;
  $$(".audience-benefits li").forEach((item, index) => {
    item.textContent = audience.benefits[index];
  });
  enter($(".audience-headline"), 5);
});

const dialog = $(".access-dialog");
const form = $(".access-form");
const formStatus = $(".form-status");
const submit = form.querySelector('button[type="submit"]');
let submitting = false;
let accessTrigger;

$$("[data-open-access]").forEach((button) => {
  button.addEventListener("click", () => {
    accessTrigger = button;
    dialog.showModal();
    if (!$(".success-view").hidden) $("#success-title").focus();
    else $("#access-email").focus();
  });
});
$(".close-dialog").addEventListener("click", () => dialog.close());
$("[data-done]").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () =>
  accessTrigger?.focus({ preventScroll: true }),
);
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const { top, bottom, left, right } = dialog.getBoundingClientRect();
  if (
    event.clientX < left ||
    event.clientX > right ||
    event.clientY < top ||
    event.clientY > bottom
  )
    dialog.close();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting) return;
  submitting = true;
  submit.disabled = true;
  formStatus.textContent = "Sending your request…";
  try {
    const response = await fetch("/api/access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      formStatus.textContent =
        response.status === 400
          ? "Check your email address and role, then try again."
          : "Your request couldn’t be saved. Please try again.";
      return;
    }
    const result = await response.json();
    if (result.received !== true) throw new Error("Signup was not saved");
    $(".form-view").hidden = true;
    $(".success-view").hidden = false;
    dialog.setAttribute("aria-labelledby", "success-title");
    form.reset();
    if (dialog.open) $("#success-title").focus();
  } catch {
    formStatus.textContent =
      "Your request couldn’t be saved. Please try again.";
  } finally {
    submitting = false;
    submit.disabled = false;
  }
});

const motion = gsap.matchMedia();
motion.add("(prefers-reduced-motion: no-preference)", () => {
  const hero = $(".hero");
  gsap
    .timeline({ defaults: { ease: "power4.out" } })
    .from(
      ".hero-art picture",
      { scale: 0.88, x: 45, opacity: 0, duration: 1.24 },
      0,
    )
    .from(
      ".hero-line > span",
      { yPercent: 112, rotate: 3, duration: 0.93, stagger: 0.11 },
      0.12,
    )
    .from(
      ".hero-label, .hero-action",
      { y: 13, opacity: 0, duration: 0.65, stagger: 0.27 },
      0.14,
    )
    .from(".hero-orbit", { scale: 1.12, opacity: 0, duration: 1.35 }, 0);

  gsap.to(".hero-art", {
    y: 58,
    scale: 1.055,
    ease: "none",
    scrollTrigger: {
      trigger: hero,
      start: "top top",
      end: "bottom top",
      scrub: 0.75,
    },
  });
  gsap.to(".frequency-track", {
    xPercent: -37,
    ease: "none",
    scrollTrigger: {
      trigger: hero,
      start: "top top",
      endTrigger: ".frequency-strip",
      end: "bottom top",
      scrub: 0.55,
    },
  });
  gsap.from(".culture-title > *", {
    opacity: 0.25,
    y: 22,
    stagger: 0.24,
    ease: "none",
    scrollTrigger: {
      trigger: ".culture",
      start: "top 88%",
      end: "center 58%",
      scrub: 0.4,
    },
  });
  gsap.to(radarSweep, {
    rotation: 220,
    ease: "none",
    scrollTrigger: {
      trigger: ".radar-shell",
      start: "top bottom",
      end: "bottom top",
      scrub: 0.6,
    },
  });
  gsap.from(".bounty-ticket", {
    y: 24,
    rotation: 8,
    scale: 0.92,
    ease: "none",
    scrollTrigger: {
      trigger: ".bounty-visual",
      start: "top 95%",
      end: "center 55%",
      scrub: 0.5,
    },
  });
  gsap.to(".access-spark", {
    rotation: 27,
    scale: 1.13,
    ease: "none",
    scrollTrigger: {
      trigger: ".access",
      start: "top bottom",
      end: "bottom top",
      scrub: 0.8,
    },
  });

  $$("[data-reveal]").forEach((element) => {
    gsap.from(element, {
      y: 27,
      opacity: 0,
      duration: 0.8,
      ease: "power3.out",
      clearProps: "transform,opacity",
      scrollTrigger: { trigger: element, start: "top 94%", once: true },
    });
  });
});

motion.add(
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
  () => {
    const cursor = $(".custom-cursor");
    const hero = $(".hero");
    const art = $(".hero-art picture");
    const moveX = gsap.quickTo(art, "x", {
      duration: 0.55,
      ease: "power3.out",
    });
    const moveY = gsap.quickTo(art, "y", {
      duration: 0.55,
      ease: "power3.out",
    });
    const turn = gsap.quickTo(art, "rotationY", {
      duration: 0.65,
      ease: "power3.out",
    });

    function onPointerMove(event) {
      if (event.pointerType !== "mouse" || dialog.open) {
        cursor.classList.remove("is-visible");
        return;
      }
      cursor.style.transform =
        "translate3d(" + event.clientX + "px," + event.clientY + "px,0)";
      cursor.classList.add("is-visible");
      cursor.classList.toggle(
        "is-active",
        Boolean(event.target.closest("a, button")),
      );
    }
    function hideCursor() {
      cursor.classList.remove("is-visible");
    }
    function tiltArt(event) {
      const { left, top, width, height } = hero.getBoundingClientRect();
      const x = (event.clientX - left) / width - 0.5;
      const y = (event.clientY - top) / height - 0.5;
      moveX(x * 25);
      moveY(y * 18);
      turn(x * 8);
    }
    function resetArt() {
      moveX(0);
      moveY(0);
      turn(0);
    }

    document.addEventListener("pointermove", onPointerMove);
    document.documentElement.addEventListener("pointerleave", hideCursor);
    hero.addEventListener("pointermove", tiltArt);
    hero.addEventListener("pointerleave", resetArt);

    const magnetCleanups = $$(".magnetic").map((button) => {
      const x = gsap.quickTo(button, "x", {
        duration: 0.45,
        ease: "power3.out",
      });
      const y = gsap.quickTo(button, "y", {
        duration: 0.45,
        ease: "power3.out",
      });
      function move(event) {
        const bounds = button.getBoundingClientRect();
        x((event.clientX - bounds.left - bounds.width / 2) * 0.17);
        y((event.clientY - bounds.top - bounds.height / 2) * 0.21);
      }
      function reset() {
        x(0);
        y(0);
      }
      button.addEventListener("pointermove", move);
      button.addEventListener("pointerleave", reset);
      return () => {
        button.removeEventListener("pointermove", move);
        button.removeEventListener("pointerleave", reset);
      };
    });

    return () => {
      hideCursor();
      document.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", hideCursor);
      hero.removeEventListener("pointermove", tiltArt);
      hero.removeEventListener("pointerleave", resetArt);
      magnetCleanups.forEach((cleanup) => cleanup());
    };
  },
);
