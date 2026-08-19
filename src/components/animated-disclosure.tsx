"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { cn } from "@/lib/utils";

export function AnimatedDisclosure({
  label,
  children,
  className,
  buttonClassName,
  openEvent,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  openEvent?: string;
}) {
  const id = useId();
  const content = useRef<HTMLDivElement>(null);
  const chevron = useRef<SVGSVGElement>(null);
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!openEvent) return;
    const handleOpen = () => { setRendered(true); setOpen(true); };
    window.addEventListener(openEvent, handleOpen);
    return () => window.removeEventListener(openEvent, handleOpen);
  }, [openEvent]);

  useLayoutEffect(() => {
    if (!rendered || !content.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      gsap.set(content.current, { height: open ? "auto" : 0, autoAlpha: open ? 1 : 0 });
      gsap.set(chevron.current, { rotate: open ? 180 : 0 });
      return;
    }
    const timeline = gsap.timeline({ defaults: { ease: "power2.out", duration: 0.24 } });
    if (open) {
      timeline.fromTo(content.current, { height: 0, autoAlpha: 0 }, { height: "auto", autoAlpha: 1 });
      timeline.to(chevron.current, { rotate: 180 }, 0);
    } else {
      timeline.to(content.current, { height: 0, autoAlpha: 0, onComplete: () => setRendered(false) });
      timeline.to(chevron.current, { rotate: 0 }, 0);
    }
    return () => { timeline.kill(); };
  }, [open, rendered]);

  function toggle() {
    const next = !open;
    if (next) setRendered(true);
    else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setRendered(false);
    setOpen(next);
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-card", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className={cn("flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm font-semibold outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", buttonClassName)}
      >
        <span>{label}</span>
        <ChevronDown ref={chevron} className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </button>
      {rendered && (
        <div ref={content} id={id} aria-hidden={!open} className="h-0 overflow-hidden opacity-0">
          <div className="border-t border-border px-4 py-4">{children}</div>
        </div>
      )}
    </div>
  );
}
