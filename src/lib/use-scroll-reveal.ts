"use client";

import { useEffect, useRef } from "react";

export function useScrollReveal(rootSelector?: string) {
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const root = rootSelector ? document.querySelector(rootSelector) : null;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observerRef.current?.unobserve(entry.target);
          }
        }
      },
      { root: root ?? undefined, threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );

    const elements = document.querySelectorAll(".reveal:not(.visible)");
    elements.forEach((el) => observerRef.current?.observe(el));

    return () => observerRef.current?.disconnect();
  }, [rootSelector]);

  const observe = (el: HTMLElement | null) => {
    if (el && observerRef.current) {
      observerRef.current.observe(el);
    }
  };

  return { observe };
}
