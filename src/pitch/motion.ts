import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import type { RefObject } from "react";
import type { PitchWorld } from "./world";

gsap.registerPlugin(ScrollTrigger, Flip);

export { Flip, gsap };

export function connectMotion(
  root: HTMLElement,
  world: RefObject<PitchWorld | null>,
  onScene: (index: number) => void,
  onBountyChange: (index: number | null) => void,
) {
  const chapters = [...root.querySelectorAll<HTMLElement>("[data-scene]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const input = { x: 0, y: 0 };
  let lenis: Lenis | undefined;
  let paused = false;
  let active = -1;
  let bountyFrame: number | null = null;
  let tops: number[] = [];
  let viewport = innerHeight;
  let ranges: { top: number; height: number }[] = [];
  const updateLayout = () => {
    viewport = innerHeight;
    tops = chapters.map((chapter) => chapter.offsetTop);
    ranges = chapters.map((chapter, i) => ({
      top: tops[i],
      height: chapter.offsetHeight,
    }));
  };
  const measure = new ResizeObserver(updateLayout);
  chapters.forEach((chapter) => measure.observe(chapter));
  updateLayout();
  let context: gsap.Context | undefined;

  function setup() {
    context?.revert();
    lenis?.destroy();
    lenis = undefined;
    if (reduced.matches) return;
    lenis = new Lenis({
      duration: 0.95,
      smoothWheel: true,
      anchors: false,
      stopInertiaOnNavigate: true,
    });
    lenis.on("scroll", ScrollTrigger.update);

    context = gsap.context(() => {
      const noise = chapters[1];
      if (noise && innerWidth > 800) {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: noise,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.28,
            },
          })
          .to(
            noise.querySelectorAll("[data-fragment]"),
            {
              xPercent: (i) => (3 - i) * 28,
              y: (i) => (2.5 - i) * 46,
              opacity: 0,
              stagger: 0.04,
              duration: 0.6,
            },
            0.35,
          )
          .fromTo(
            noise.querySelector(".p-noise-resolved"),
            { clipPath: "inset(0 100% 0 0)" },
            { clipPath: "inset(0)", duration: 0.33 },
            0.8,
          );
      }
      chapters.slice(1).forEach((chapter, index) => {
        const heading = chapter.querySelectorAll(".p-word");
        if (heading.length) {
          gsap.fromTo(
            heading,
            { yPercent: 107, rotation: 4 },
            {
              yPercent: 0,
              rotation: 0,
              ease: "power3.out",
              stagger: 0.045,
              duration: 0.72,
              scrollTrigger: {
                trigger: chapter,
                start: "top 76%",
                toggleActions: "play complete play complete",
              },
            },
          );
        }
        const parallax = chapter.querySelectorAll("[data-parallax]");
        if (parallax.length) {
          gsap.fromTo(
            parallax,
            { y: 36 },
            {
              y: -21,
              ease: "none",
              scrollTrigger: {
                trigger: chapter,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.35,
              },
            },
          );
        }

        const scrub = gsap.timeline({
          scrollTrigger: {
            trigger: chapter,
            start: "top 69%",
            end: "top 4%",
            scrub: 0.33,
          },
          defaults: { ease: "power3.out" },
        });
        if (index === 0)
          scrub.fromTo(
            chapter.querySelectorAll("[data-fragment]"),
            {
              x: (i) => (i % 2 ? -1 : 1) * (75 + i * 19),
              y: (i) => (i - 3) * 55,
              rotation: (i) => (i % 2 ? -14 : 16),
              opacity: 0.04,
            },
            { x: 0, y: 0, rotation: 0, opacity: 1, duration: 1, stagger: 0.08 },
          );
        const signals = chapter.querySelectorAll(
          "[data-signal], [data-pipeline], [data-audience]",
        );
        if (signals.length)
          scrub.fromTo(
            signals,
            {
              xPercent: (i) => (i % 2 ? 18 : -16),
              opacity: 0.16,
            },
            { xPercent: 0, opacity: 1, duration: 1, stagger: 0.15 },
          );
        const paths = chapter.querySelectorAll("[data-draw]");
        if (paths.length)
          scrub.fromTo(
            paths,
            { strokeDasharray: "1", strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 1.2 },
            0,
          );
      });
    }, root);
  }

  function tick(time: number, delta: number) {
    lenis?.raf(time * 1000);
    const y = window.scrollY;
    const next = tops.findIndex((top) => top > y + viewport * 0.37);
    const sceneIndex = next < 0 ? chapters.length - 1 : Math.max(0, next - 1);
    if (active !== sceneIndex) {
      active = sceneIndex;
      onScene(sceneIndex);
    }
    const currentRange = ranges[sceneIndex];
    const distance = currentRange.height - viewport;
    const nextBounty =
      sceneIndex === 5 && distance > 25 && innerWidth > 800 && !reduced.matches
        ? Math.max(
            0,
            Math.min(6, Math.floor(((y - currentRange.top) / distance) * 7)),
          )
        : null;
    if (bountyFrame !== nextBounty) {
      bountyFrame = nextBounty;
      onBountyChange(nextBounty);
    }
    if (world.current && !paused) {
      world.current.render({
        index: sceneIndex,
        progress: (y - currentRange.top) / currentRange.height,
        pointer: input,
        reduced: reduced.matches,
        time,
        delta,
      });
    }
  }

  const pointer = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    input.x = (event.clientX / innerWidth) * 2 - 1;
    input.y = -(event.clientY / innerHeight) * 2 + 1;
  };
  const resetPointer = () => {
    input.x = 0;
    input.y = 0;
  };
  const magnet = gsap.matchMedia();
  magnet.add(
    "(hover: hover) and (prefers-reduced-motion: no-preference)",
    () => {
      const listeners = [
        ...root.querySelectorAll<HTMLElement>(".p-magnetic"),
      ].map((element) => {
        const x = gsap.quickTo(element, "x", {
          duration: 0.42,
          ease: "power3",
        });
        const y = gsap.quickTo(element, "y", {
          duration: 0.42,
          ease: "power3",
        });
        const move = (event: PointerEvent) => {
          const rect = element.getBoundingClientRect();
          x((event.clientX - rect.x - rect.width / 2) * 0.13);
          y((event.clientY - rect.y - rect.height / 2) * 0.2);
        };
        const leave = () => {
          x(0);
          y(0);
        };
        element.addEventListener("pointermove", move);
        element.addEventListener("pointerleave", leave);
        return () => {
          element.removeEventListener("pointermove", move);
          element.removeEventListener("pointerleave", leave);
          gsap.killTweensOf(element);
          gsap.set(element, { clearProps: "transform" });
        };
      });
      return () => listeners.forEach((remove) => remove());
    },
  );

  setup();
  ScrollTrigger.refresh();
  gsap.ticker.add(tick);
  root.addEventListener("pointermove", pointer);
  root.addEventListener("pointerleave", resetPointer);
  reduced.addEventListener("change", setup);

  return {
    go(index: number, focus = false) {
      const chapter = chapters[index];
      if (!chapter) return;
      if (lenis) lenis.scrollTo(chapter, { duration: 0.82, force: true });
      else chapter.scrollIntoView({ behavior: "instant" });
      if (focus)
        chapter
          .querySelector<HTMLElement>("h1,h2")
          ?.focus({ preventScroll: true });
    },
    pause(value: boolean) {
      paused = value;
      if (paused) lenis?.stop();
      else lenis?.start();
    },
    dispose() {
      context?.revert();
      magnet.revert();
      lenis?.destroy();
      measure.disconnect();
      gsap.ticker.remove(tick);
      root.removeEventListener("pointermove", pointer);
      root.removeEventListener("pointerleave", resetPointer);
      reduced.removeEventListener("change", setup);
    },
  };
}
