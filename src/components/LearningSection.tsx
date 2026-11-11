"use client";

import React, { useState } from "react";
import { LEARNING_MODULES, LearningModule } from "../data/knowledge";
import { Clock, Copy, Check, X } from "lucide-react";

interface LearningSectionProps {
  modules?: LearningModule[];
}

export const LearningSection: React.FC<LearningSectionProps> = ({ modules }) => {
  const [selectedModule, setSelectedModule] = useState<LearningModule | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const displayModules = modules && modules.length > 0 ? modules : LEARNING_MODULES;

  const handleCopyFramework = (mod: LearningModule) => {
    const textToCopy = `${mod.title} (${mod.category})\n\nSummary: ${mod.summary}\n\nKey Steps:\n${mod.steps
      .map((s) => `${s.label}: ${s.detail}`)
      .join("\n")}`;

    navigator.clipboard.writeText(textToCopy);
    setCopiedId(mod.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="section-head">
        <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
          Learning Corner
        </h2>
        <p className="text-brand-muted text-sm sm:text-base mt-1">
          Practical, foundational blueprints you can apply today to improve communication, presentations, and interviews.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {displayModules.map((module) => (
          <div
            key={module.id}
            className="bg-white rounded-2xl border border-brand-line p-5 sm:p-6 flex flex-col justify-between hover:shadow-md hover:border-brand-primary transition-all group"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider bg-brand-secondary text-brand-primary uppercase">
                  {module.category}
                </span>
                {module.timeGuideline && (
                  <span className="text-[11px] font-bold text-brand-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{module.timeGuideline}</span>
                  </span>
                )}
              </div>

              <h3 className="font-extrabold text-brand-ink text-base tracking-tight mb-2 group-hover:text-brand-primary transition-colors">
                {module.title}
              </h3>

              <p className="text-brand-muted text-xs leading-relaxed mb-4">
                {module.summary}
              </p>
            </div>

            <div className="pt-4 border-t border-brand-line/60 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedModule(module)}
                className="text-xs font-black text-brand-primary hover:text-brand-accent transition-colors flex items-center gap-1"
              >
                <span>Read Blueprint</span>
                <span>→</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopyFramework(module)}
                className="text-xs text-brand-muted hover:text-brand-ink p-1 rounded-lg transition-colors"
                title="Copy framework template"
              >
                {copiedId === module.id ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl bg-brand-surfaceSoft border border-brand-line text-brand-muted text-xs leading-relaxed">
        <strong>Trainer note:</strong> These starter frameworks provide quick mental models. Future platform updates will feature downloadable practice sheets, seminar slides, and placement video walkthroughs.
      </div>

      {/* Blueprint Detail Modal */}
      {selectedModule && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-8 shadow-2xl border border-brand-line relative max-h-[92dvh] overflow-y-auto">
            <button
              onClick={() => setSelectedModule(null)}
              className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-full hover:bg-brand-surfaceSoft text-brand-muted"
              aria-label="Close blueprint"
            >
              <X className="w-5 h-5" />
            </button>

            <span className="px-3 py-1 rounded-full text-[10px] font-black tracking-wider bg-brand-secondary text-brand-primary uppercase">
              {selectedModule.category}
            </span>

            <h3 className="text-lg sm:text-xl font-black text-brand-ink mt-3 mb-2 pr-8">
              {selectedModule.title}
            </h3>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed mb-5 sm:mb-6">
              {selectedModule.summary}
            </p>

            <div className="space-y-3 sm:space-y-3.5 mb-6">
              <h4 className="text-xs font-black uppercase tracking-wider text-brand-ink">
                Execution Framework
              </h4>
              {selectedModule.steps.map((step, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-brand-surfaceSoft border border-brand-line/60">
                  <div className="font-extrabold text-xs text-brand-primary mb-1">
                    {step.label}
                  </div>
                  <div className="text-xs text-brand-ink/80 leading-relaxed">
                    {step.detail}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-4 border-t border-brand-line">
              <button
                type="button"
                onClick={() => handleCopyFramework(selectedModule)}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl border border-brand-line bg-white hover:bg-brand-secondary/40 text-brand-primary font-bold text-xs flex items-center gap-2 transition-all"
              >
                {copiedId === selectedModule.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Template</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSelectedModule(null)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-primary text-white font-bold text-xs hover:bg-brand-primary/90 transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
