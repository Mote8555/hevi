"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { equipmentCategorySlides } from "@/lib/catalogue";

const slideInterval = 2000;

export function HeroSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let intervalId: number | undefined;

    const synchronizeInterval = () => {
      if (mediaQuery.matches) {
        if (intervalId !== undefined) {
          window.clearInterval(intervalId);
          intervalId = undefined;
        }
        return;
      }

      if (intervalId === undefined && equipmentCategorySlides.length > 1) {
        intervalId = window.setInterval(() => {
          setActiveIndex((index) => (index + 1) % equipmentCategorySlides.length);
        }, slideInterval);
      }
    };

    mediaQuery.addEventListener("change", synchronizeInterval);
    synchronizeInterval();
    return () => {
      mediaQuery.removeEventListener("change", synchronizeInterval);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, []);

  const slide = equipmentCategorySlides[activeIndex];

  return (
    <div
      aria-label="Construction equipment"
      aria-roledescription="carousel"
      className="hero-slideshow"
      role="group"
    >
      <Image
        key={slide.image}
        alt={slide.imageAlt}
        className="hero-slideshow-image"
        fill
        priority={activeIndex === 0}
        sizes="(max-width: 760px) 100vw, 48vw"
        src={slide.image}
        unoptimized
      />
    </div>
  );
}
