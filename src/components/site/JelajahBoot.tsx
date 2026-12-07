"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

/* Boots the /jelajah 3D journey: decides live vs static, wires Lenis + ScrollTrigger to the #hari section,
 * feeds scroll progress and pointer energy into window.__madya, and loads public/jelajah/scene.js
 * (an ES module that imports "three" through an import map). Everything is undone on unmount. */

type MadyaState = {
  progress: number;
  pointer: { x: number; y: number };
  energy: number;
  sceneVisible: boolean;
  token?: object | null;
  glReady?: boolean;
};

declare global {
  interface Window {
    __madya?: MadyaState;
    __madyaImportMap?: boolean;
  }
}

const THREE_VERSION = "0.160.0";
const IMPORT_MAP = {
  imports: {
    three: `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js`,
    "three/addons/": `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/`,
  },
};

/** Scroll progress at which each story card (index 1..6) takes over; 0 = hero sign. */
const BREAKS = [0, 0.07, 0.22, 0.4, 0.58, 0.76, 0.92];

let loads = 0;

function ensureImportMap() {
  if (window.__madyaImportMap) return;
  const s = document.createElement("script");
  s.type = "importmap";
  s.textContent = JSON.stringify(IMPORT_MAP);
  document.head.appendChild(s);
  window.__madyaImportMap = true;
}

function canUseWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function JelajahBoot() {
  const lenisRef = useRef<Lenis | null>(null);
  // Leaving the page: stop smooth scrolling in the navigation commit. Passive-effect cleanups are
  // deferred until the page view transition finishes (~0.4s), and a still-easing Lenis would keep
  // scrolling the next page away from the top that Next just scrolled to.
  useLayoutEffect(() => () => {
    lenisRef.current?.stop();
    document.documentElement.classList.remove("live");
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !canUseWebGL()) {
      root.classList.add("static");
      return () => root.classList.remove("static");
    }

    const M: MadyaState = (window.__madya = Object.assign(window.__madya ?? {}, {
      progress: 0,
      pointer: { x: 0, y: 0 },
      energy: 0,
      sceneVisible: true,
    }));

    const prevRestore = history.scrollRestoration;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    gsap.registerPlugin(ScrollTrigger);
    root.classList.add("live");

    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenisRef.current = lenis;
    lenis.on("scroll", (e: Lenis) => {
      ScrollTrigger.update();
      M.energy = Math.min(1, M.energy + Math.abs(e.velocity) * 0.004);
    });
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const hari = document.getElementById("hari");
    // Selector strings inside a scoped gsap.context are resolved with hari.querySelectorAll, which never
    // matches hari itself, so the ScrollTrigger gets the element, not "#hari".
    const ctx = gsap.context(() => {
      if (!hari) return;
      const cards = gsap.utils.toArray<HTMLElement>("#cards .card", hari);
      const sign = hari.querySelector<HTMLElement>(".sign");
      const lis = gsap.utils.toArray<HTMLElement>("#railList li", hari);
      const clockEl = document.getElementById("clock");
      const rf = document.getElementById("railfill");
      const bf = document.getElementById("barfill");
      let cur = -1;

      const show = (i: number) => {
        if (i === cur) return;
        const prev = cur;
        cur = i;
        cards.forEach((c, k) => {
          if (k !== i - 1 && k !== prev - 1) {
            gsap.killTweensOf(c);
            gsap.set(c, { autoAlpha: 0 });
          }
        });
        if (prev > 0) {
          gsap.killTweensOf(cards[prev - 1]);
          gsap.to(cards[prev - 1], { autoAlpha: 0, y: -20, rotate: 1.5, duration: 0.22, ease: "power2.in" });
        }
        if (i > 0 && cards[i - 1]) {
          const c = cards[i - 1];
          gsap.fromTo(
            c,
            { autoAlpha: 0, y: 34, rotate: -2.5, scale: 0.97 },
            { autoAlpha: 1, y: 0, rotate: 0, scale: 1, duration: 0.5, ease: "back.out(1.5)", delay: prev > 0 ? 0.1 : 0 },
          );
          c.querySelector(".time svg")?.animate(
            [{ transform: "rotate(0) scale(1)" }, { transform: "rotate(-14deg) scale(1.2)" }, { transform: "rotate(10deg) scale(1.1)" }, { transform: "rotate(0) scale(1)" }],
            { duration: 700 },
          );
        }
        if (sign) gsap.to(sign, { autoAlpha: i === 0 ? 1 : 0, y: i === 0 ? 0 : -24, duration: 0.4, ease: "power2.out" });
        lis.forEach((l, k) => l.classList.toggle("on", k === i - 1));
      };

      ScrollTrigger.create({
        trigger: hari,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (s) => {
          const p = s.progress;
          M.progress = p;
          let i = 0;
          BREAKS.forEach((b, k) => {
            if (p >= b) i = k;
          });
          show(i);
          const hr = 8 + 14 * p;
          const hh = Math.floor(hr);
          const mm = Math.floor((hr - hh) * 6) * 10;
          if (clockEl) clockEl.textContent = String(hh).padStart(2, "0") + "." + String(mm).padStart(2, "0");
          if (rf) rf.style.transform = `scaleY(${p})`;
          if (bf) bf.style.transform = `scaleX(${p})`;
        },
      });
      show(0);

      gsap.from(".sign", { y: 40, autoAlpha: 0, duration: 0.9, ease: "power3.out", delay: 0.15 });
      gsap.from(".sign .logo", { clipPath: "inset(0 100% 0 0)", duration: 0.9, ease: "power2.out", delay: 0.35 });
      gsap.from(".rail", { autoAlpha: 0, x: -20, duration: 0.8, delay: 0.6 });
    }, hari ?? undefined);
    // Measure again once fonts/images have settled so start/end match the final layout.
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());

    const io = new IntersectionObserver(([en]) => {
      M.sceneVisible = en.isIntersecting;
    }, { threshold: 0 });
    if (hari) io.observe(hari);

    // Pointer movement feeds the scene (the fans spin faster).
    let lx = 0;
    let ly = 0;
    const onMove = (e: PointerEvent) => {
      const x = (e.clientX / innerWidth) * 2 - 1;
      const y = (e.clientY / innerHeight) * 2 - 1;
      M.energy = Math.min(1, M.energy + Math.hypot(x - lx, y - ly) * 1.6);
      lx = x;
      ly = y;
      M.pointer.x = x;
      M.pointer.y = y;
    };
    addEventListener("pointermove", onMove, { passive: true });

    ensureImportMap();
    const script = document.createElement("script");
    script.type = "module";
    // A fresh URL per mount re-runs the module (and its boot()) after client-side navigation.
    script.src = `/jelajah/scene.js?run=${++loads}`;
    document.body.appendChild(script);

    return () => {
      M.token = null; // tells the running scene to dispose its renderer
      M.sceneVisible = false;
      M.progress = 0;
      removeEventListener("pointermove", onMove);
      io.disconnect();
      cancelAnimationFrame(raf);
      ctx.revert();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      lenisRef.current = null;
      script.remove();
      root.classList.remove("live");
      history.scrollRestoration = prevRestore;
    };
  }, []);

  return null;
}
