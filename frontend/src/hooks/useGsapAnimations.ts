import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
gsap.registerPlugin(useGSAP);
export function useGsapAnimations(root: RefObject<HTMLElement>, token: string) {
  useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from("[data-reveal]", {
        opacity: 0,
        y: 7,
        duration: 0.38,
        stagger: 0.055,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
      gsap.from(".approval-card", { x: 16, opacity: 0, duration: 0.28 });
      const frame = root.current;
      const highlight = (e: Event) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>(
          ".pill,.dock,.panel-switch,.mic",
        );
        if (el)
          gsap.to(el, {
            borderColor: "#4A4A4F",
            duration: 0.18,
            overwrite: "auto",
          });
      };
      const reset = (e: Event) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>(
          ".pill,.dock,.panel-switch,.mic",
        );
        if (el) gsap.to(el, { clearProps: "borderColor", duration: 0.2 });
      };
      for (const type of ["focusin", "pointerover"])
        frame?.addEventListener(type, highlight);
      for (const type of ["focusout", "pointerout"])
        frame?.addEventListener(type, reset);
      return () => {
        for (const type of ["focusin", "pointerover"])
          frame?.removeEventListener(type, highlight);
        for (const type of ["focusout", "pointerout"])
          frame?.removeEventListener(type, reset);
      };
    },
    { scope: root, dependencies: [token], revertOnUpdate: true },
  );
}
