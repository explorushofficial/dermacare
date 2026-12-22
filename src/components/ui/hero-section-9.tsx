"use client";

import React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface HeroStatProps {
  value: string;
  label: string;
  icon: React.ReactNode;
}

export interface HeroActionProps {
  text: string;
  onClick?: () => void;
  href?: string;
  variant?: ButtonProps["variant"];
  className?: string;
  icon?: React.ReactNode;
}

export interface HeroSectionProps {
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle: string;
  actions: HeroActionProps[];
  ctaNotice?: React.ReactNode;
  stats: HeroStatProps[];
  images: string[];
  imageAlts?: [string, string, string];
  fallbackImage?: string;
  className?: string;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.14,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
    },
  },
};

const imageVariants: Variants = {
  hidden: { opacity: 0, scale: 0.88 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.45,
      ease: "easeOut",
    },
  },
};

const floatingVariants: Variants = {
  animate: {
    y: [0, -8, 0],
    transition: {
      duration: 3.2,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

export function HeroSection({
  badge,
  title,
  subtitle,
  actions,
  ctaNotice,
  stats,
  images,
  imageAlts = [
    "Dermatology clinic consultation",
    "Personalized skincare care",
    "Clinical skin assessment",
  ],
  fallbackImage = "/images/hero-dermatology.jpg",
  className,
}: HeroSectionProps) {
  const shouldReduceMotion = useReducedMotion();

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = "true";
      img.src = fallbackImage;
    }
  };

  return (
    <section
      className={cn(
        "flex min-h-[calc(100svh-4.5rem)] w-full items-center overflow-hidden border-b border-border bg-background py-8 sm:py-12 lg:py-14",
        className
      )}
    >
      <div className="mx-auto grid w-full max-w-[1480px] grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 xl:px-14">
        {/* Left Column: Text Content */}
        <motion.div
          className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left"
          variants={shouldReduceMotion ? undefined : containerVariants}
          initial={shouldReduceMotion ? "visible" : "hidden"}
          animate="visible"
        >
          {badge && (
            <motion.div
              variants={shouldReduceMotion ? undefined : itemVariants}
              className="mb-6"
            >
              {badge}
            </motion.div>
          )}

          <motion.h1
            className="text-4xl font-semibold tracking-tight text-foreground sm:text-6xl lg:text-[64px] xl:text-[74px] lg:leading-[1.06]"
            variants={shouldReduceMotion ? undefined : itemVariants}
          >
            {title}
          </motion.h1>

          <motion.p
            className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl lg:text-[22px]"
            variants={shouldReduceMotion ? undefined : itemVariants}
          >
            {subtitle}
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap justify-center gap-3.5 lg:justify-start"
            variants={shouldReduceMotion ? undefined : itemVariants}
          >
            {actions.map((action, index) => (
              <Button
                key={index}
                type="button"
                onClick={action.onClick}
                variant={action.variant}
                size="lg"
                className={cn(
                  "h-13 px-7 text-base transition-all duration-150",
                  index === 0
                    ? "shadow-card hover:-translate-y-0.5 hover:shadow-elevated"
                    : "border-[#A9C3B0] bg-white/80 hover:bg-[#E3EEE8]/50",
                  action.className
                )}
              >
                {action.icon}
                {action.text}
              </Button>
            ))}
          </motion.div>

          {ctaNotice && (
            <motion.div
              className="mt-4"
              variants={shouldReduceMotion ? undefined : itemVariants}
            >
              {ctaNotice}
            </motion.div>
          )}

          <motion.div
            className="mt-10 grid w-full grid-cols-1 gap-6 border-t border-border pt-7 sm:grid-cols-3"
            variants={shouldReduceMotion ? undefined : itemVariants}
          >
            {stats.map((stat, index) => (
              <div
                key={index}
                className="flex items-center justify-center gap-3.5 lg:justify-start"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  {stat.icon}
                </div>
                <div className="text-left">
                  <p className="text-base font-semibold text-foreground">
                    {stat.value}
                  </p>
                  {stat.label && (
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                  )}
                </div>
              </div>
            ))}
          </motion.div>
        </motion.div>

        {/* Right Column: Staggered 3-Photo Collage */}
        <motion.div
          className="relative mx-auto h-[420px] w-full max-w-[660px] sm:h-[540px] lg:col-span-6 lg:h-[620px] xl:h-[660px]"
          variants={shouldReduceMotion ? undefined : containerVariants}
          initial={shouldReduceMotion ? "visible" : "hidden"}
          animate="visible"
        >
          {/* Decorative Floating Shapes */}
          <motion.div
            className="absolute -top-4 left-[20%] h-20 w-20 rounded-full bg-[#A9C3B0]/40"
            variants={shouldReduceMotion ? undefined : floatingVariants}
            animate={shouldReduceMotion ? undefined : "animate"}
          />
          <motion.div
            className="absolute bottom-4 right-[22%] h-16 w-16 rounded-2xl bg-[#3E8E8A]/25"
            variants={shouldReduceMotion ? undefined : floatingVariants}
            animate={shouldReduceMotion ? undefined : "animate"}
          />
          <motion.div
            className="absolute bottom-[28%] left-3 h-9 w-9 rounded-full bg-[#1F4D3A]/20"
            variants={shouldReduceMotion ? undefined : floatingVariants}
            animate={shouldReduceMotion ? undefined : "animate"}
          />

          {/* Top Center Image */}
          <motion.div
            className="absolute left-[46%] top-0 h-52 w-52 -translate-x-1/2 rounded-3xl border border-border bg-card p-2.5 shadow-elevated sm:h-72 sm:w-72 lg:h-80 lg:w-80 xl:h-[340px] xl:w-[340px]"
            style={{ transformOrigin: "bottom center" }}
            variants={shouldReduceMotion ? undefined : imageVariants}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[0] || fallbackImage}
              alt={imageAlts[0]}
              onError={handleImgError}
              className="h-full w-full rounded-2xl object-cover"
            />
          </motion.div>

          {/* Middle Right Image */}
          <motion.div
            className="absolute right-0 top-[28%] h-48 w-48 rounded-3xl border border-border bg-card p-2.5 shadow-elevated sm:h-64 sm:w-64 lg:h-72 lg:w-72 xl:h-[310px] xl:w-[310px]"
            style={{ transformOrigin: "left center" }}
            variants={shouldReduceMotion ? undefined : imageVariants}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[1] || fallbackImage}
              alt={imageAlts[1]}
              onError={handleImgError}
              className="h-full w-full rounded-2xl object-cover"
            />
          </motion.div>

          {/* Bottom Left Image */}
          <motion.div
            className="absolute bottom-0 left-0 h-44 w-44 rounded-3xl border border-border bg-card p-2.5 shadow-elevated sm:h-56 sm:w-56 lg:h-64 lg:w-64 xl:h-[270px] xl:w-[270px]"
            style={{ transformOrigin: "top right" }}
            variants={shouldReduceMotion ? undefined : imageVariants}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[2] || fallbackImage}
              alt={imageAlts[2]}
              onError={handleImgError}
              className="h-full w-full rounded-2xl object-cover"
            />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

export default HeroSection;
