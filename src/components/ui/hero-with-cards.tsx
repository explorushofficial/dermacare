"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { OrbButton } from "@/components/ui/hero-with-cards-utils/orb-button";
import { cn } from "@/lib/utils";

export interface FannedHeroCard {
  src: string;
  alt: string;
  rotate: number;
  delay: number;
  z: number;
  label?: string;
}

export interface HeroWithCardsProps {
  badge?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: string;
  primaryAction?: {
    text: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  secondaryAction?: {
    text: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  notice?: React.ReactNode;
  stats?: { value: string; label: string; icon?: React.ReactNode }[];
  cards?: FannedHeroCard[];
  className?: string;
}

const DEFAULT_CARDS: FannedHeroCard[] = [
  {
    src: "/images/bento-seamless-care.jpg",
    alt: "Patient-centered dermatology care",
    rotate: -22,
    delay: 0.75,
    z: 10,
    label: "Guided Care",
  },
  {
    src: "/images/skincare-care.jpg",
    alt: "Personalized AM/PM skincare routines",
    rotate: -11,
    delay: 0.62,
    z: 20,
    label: "Daily Routines",
  },
  {
    src: "/images/bento-before-after.jpg",
    alt: "Visual skin progress documentation",
    rotate: 0,
    delay: 0.5,
    z: 30,
    label: "Skin Journey",
  },
  {
    src: "/images/bento-laser-treatment.jpg",
    alt: "Evidence-guided clinical procedures",
    rotate: 11,
    delay: 0.62,
    z: 20,
    label: "Laser & Peels",
  },
  {
    src: "/images/hero-dermatology.jpg",
    alt: "Dermacare Indiranagar consultation room",
    rotate: 22,
    delay: 0.75,
    z: 10,
    label: "Indiranagar Clinic",
  },
];

export const HeroSectionwithCards: React.FC<HeroWithCardsProps> = ({
  badge,
  title = (
    <>
      Healthy Skin Begins <br />
      With <em className="font-serif italic text-[#1F4D3A]">Expert Care.</em>
    </>
  ),
  subtitle = "Consult directly with Dr. Meera Patil (MD Dermatology), explore personalized skin and hair treatments, and manage your appointments online.",
  primaryAction,
  secondaryAction,
  notice,
  stats,
  cards = DEFAULT_CARDS,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = "true";
      img.src = "/images/hero-dermatology.jpg";
    }
  };

  return (
    <section
      className={cn(
        "relative flex min-h-[calc(100svh-4.5rem)] w-full flex-col justify-between overflow-hidden border-b border-[#E6E2D9] bg-[#FAF8F4] pt-6 pb-0 text-center sm:pt-8",
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col items-center justify-between px-4 sm:px-6">
        {/* Top Centered Editorial Content */}
        <div className="flex flex-col items-center">
          {badge && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="mb-4"
            >
              {badge}
            </motion.div>
          )}

          <motion.h1
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: "easeOut" }}
            className="max-w-[750px] font-heading text-[clamp(40px,10vw,52px)] font-bold leading-[1.08] tracking-[-0.035em] text-[#202520] md:text-[clamp(56px,5.5vw,84px)] md:tracking-[-0.045em]"
          >
            {title}
          </motion.h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.25, ease: "easeOut" }}
            className="mt-5 max-w-[640px] text-[16px] font-normal leading-[1.6] text-[#727A73] sm:text-[18px]"
          >
            {subtitle}
          </motion.p>

          {(primaryAction || secondaryAction) && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.35 }}
              className="mt-7 flex flex-wrap items-center justify-center gap-3.5"
            >
              {primaryAction && (
                <OrbButton size="lg" className="text-[15px] font-semibold" onClick={primaryAction.onClick}>
                  {primaryAction.icon}
                  {primaryAction.text}
                </OrbButton>
              )}
              {secondaryAction && (
                <button
                  type="button"
                  onClick={secondaryAction.onClick}
                  className="inline-flex h-13 items-center justify-center gap-2 rounded-full border border-[#A9C3B0] bg-white/85 px-7 text-[15px] font-semibold text-[#202520] shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#DCEAE2]/60"
                >
                  {secondaryAction.icon}
                  {secondaryAction.text}
                </button>
              )}
            </motion.div>
          )}

          {notice && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.42 }}
              className="mt-3.5"
            >
              {notice}
            </motion.div>
          )}

          {stats && stats.length > 0 && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.48 }}
              className="mt-5 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[13.5px] font-medium text-[#727A73]"
            >
              {stats.map((st, idx) => (
                <span key={idx} className="inline-flex items-center gap-2">
                  {st.icon}
                  <strong className="font-semibold text-[#202520]">
                    {st.value}
                  </strong>
                  <span>· {st.label}</span>
                </span>
              ))}
            </motion.div>
          )}
        </div>

        {/* Bottom Fanned 5-Card Cascade */}
        <div className="relative mt-5 flex h-[230px] w-full items-end justify-center sm:h-[275px] lg:h-[295px]">
          {cards.map((card, i) => {
            const offset = i - 2;
            return (
              <motion.div
                key={card.alt}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 56 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.6,
                  delay: shouldReduceMotion ? 0 : card.delay,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : { y: -14, transition: { duration: 0.2 } }
                }
                className={cn(
                  "absolute bottom-0 origin-bottom",
                  Math.abs(offset) === 2 && "hidden sm:block"
                )}
                style={{
                  rotate: card.rotate,
                  zIndex: card.z,
                  translateX: `${offset * 120}px`,
                }}
              >
                <Card className="relative h-56 w-40 overflow-hidden rounded-t-2xl rounded-b-none border-0 p-0 shadow-elevated ring-2 ring-white/80 sm:h-68 sm:w-48 lg:h-72 lg:w-52">
                  <CardContent className="h-full w-full p-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.src}
                      alt={card.alt}
                      onError={handleImgError}
                      className="h-full w-full object-cover"
                    />
                    {card.label && (
                      <span className="absolute bottom-3 left-3 right-3 rounded-lg bg-[#1F2421]/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                        {card.label}
                      </span>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HeroSectionwithCards;
