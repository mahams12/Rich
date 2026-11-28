"use client";

import { Button } from "@/components/ui/Button";
import { TiltCard } from "@/components/ui/TiltCard";
import { Icon } from "@/components/ui/Icon";

function HeroCopy() {
  return (
    <>
      <p className="font-display text-lg font-semibold uppercase tracking-[0.2em] text-white/80 sm:text-xl">NovexaHub</p>
      <h1 className="mt-2 max-w-xl text-[1.75rem] font-extrabold leading-[1.1] tracking-tight text-white sm:mt-3 sm:text-4xl md:text-6xl">
        Find it. Customize it. Build it.
      </h1>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/75 sm:mt-5 sm:text-base md:text-lg">
        Websites, apps and custom digital solutions built to help your business grow.
      </p>
      <div className="mt-5 flex w-full flex-col gap-2.5 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
        <Button href="/portfolio" variant="light" className="w-full justify-center sm:w-auto">
          See our work
          <Icon name="arrow" className="h-4 w-4" />
        </Button>
        <Button href="/contact" variant="outline" className="w-full justify-center sm:w-auto">
          Talk to the studio
        </Button>
      </div>
    </>
  );
}

export function HeroStage() {
  return (
    <section className="relative bg-[#ece7e0] p-2 sm:p-3">
      {/* One card — <picture> picks the right crop per viewport, so each device
          downloads exactly one hero image (previously both downloaded and the
          display:none variant still cost ~300KB). */}
      <div className="sm:h-[calc(100svh-5.5rem)] sm:min-h-[520px]">
        <TiltCard
          className="h-full rounded-2xl bg-[#1a1410] shadow-[0_20px_60px_rgba(0,0,0,0.18)] ring-1 ring-black/10 sm:rounded-[1.35rem] sm:bg-black"
          max={8}
          smoke
        >
          <div className="relative aspect-[9/16] max-h-[min(72svh,40rem)] w-full sm:aspect-auto sm:h-full sm:max-h-none">
            <picture>
              <source media="(max-width: 639px)" srcSet="/brand/hero-studio-mobile.webp" type="image/webp" />
              <source media="(max-width: 639px)" srcSet="/brand/hero-studio-mobile.jpg" />
              <source srcSet="/brand/hero-studio.webp" type="image/webp" />
              <img
                src="/brand/hero-studio.jpg"
                alt="NovexaHub digital studio showcasing software and web services"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-center sm:object-[78%_center]"
              />
            </picture>
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/10 sm:bg-gradient-to-r sm:from-black sm:via-black/55 sm:to-transparent" />
            <div className="absolute inset-x-0 bottom-0 z-30 px-4 pb-6 pt-24 sm:relative sm:flex sm:h-full sm:max-w-3xl sm:flex-col sm:justify-center sm:px-10 sm:py-16 lg:px-16">
              <HeroCopy />
            </div>
          </div>
        </TiltCard>
      </div>
    </section>
  );
}
