"use client";

import React from "react";


export const Footer: React.FC = () => {
  return (
    <footer className="mt-12 sm:mt-20 border-t border-brand-line/80 py-6 sm:py-8 bg-white/60">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs text-brand-muted text-center sm:text-left">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-brand-primary text-white flex items-center justify-center font-black text-xs flex-shrink-0">
            DT
          </div>
          <div>
            <strong className="text-brand-ink">Dear Trainer</strong> · A GCEM Soft-Skills Support Initiative
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-medium">
          <span>Ask without hesitation. Learn through practice.</span>
        </div>
      </div>
    </footer>
  );
};
