"use client";

import React from "react";
import { ArrowUpRight, Compass, MessageSquare, ShieldCheck, HeartHandshake } from "lucide-react";

interface HeroProps {
  onAskClick: () => void;
  onExploreClick: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onAskClick, onExploreClick }) => {
  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-brand-primary text-white p-6 sm:p-10 lg:p-14 shadow-xl">
      {/* Decorative Background Elements */}
      <div className="absolute -right-20 -top-24 w-64 sm:w-80 h-64 sm:h-80 rounded-full border border-white/20 pointer-events-none" />
      <div className="absolute -right-10 -top-14 w-48 sm:w-60 h-48 sm:h-60 rounded-full border border-white/10 pointer-events-none" />
      <div className="absolute right-12 bottom-4 w-32 sm:w-40 h-32 sm:h-40 bg-white/5 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 max-w-2xl">
        {/* Headline */}
        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] mb-4 sm:mb-5">
          Your doubt.<br />
          Your growth.<br />
          <span className="text-brand-accent">Your space.</span>
        </h1>

        {/* Subtitle */}
        <p className="text-white/80 text-sm sm:text-lg leading-relaxed mb-6 sm:mb-8 max-w-xl">
          Have a question about communication, confidence, interview readiness, or professional etiquette? Ask here and get practical, empathetic guidance from your trainers.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5">
          <button
            onClick={onAskClick}
            className="w-full sm:w-auto justify-center px-6 py-3.5 rounded-xl bg-brand-accent text-slate-900 font-extrabold text-sm sm:text-base flex items-center gap-2 hover:brightness-105 hover:-translate-y-0.5 transition-all shadow-md active:translate-y-0"
          >
            <span>Ask your question</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>

          <button
            onClick={onExploreClick}
            className="w-full sm:w-auto justify-center px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white font-bold text-sm sm:text-base flex items-center gap-2 transition-all"
          >
            <Compass className="w-4 h-4" />
            <span>Explore learning topics</span>
          </button>
        </div>

        {/* Badges footer */}
        <div className="mt-8 sm:mt-10 pt-6 sm:pt-7 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-xs font-medium text-white/75">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-accent flex-shrink-0" />
            <span>100% Private by default</span>
          </div>
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-brand-accent flex-shrink-0" />
            <span>Zero-judgment mentoring</span>
          </div>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-brand-accent flex-shrink-0" />
            <span>Personalized feedback</span>
          </div>
        </div>
      </div>
    </div>
  );
};

