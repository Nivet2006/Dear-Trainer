"use client";

import React from "react";
import { TOPICS, TopicItem } from "../data/knowledge";
import { ArrowRight } from "lucide-react";

interface TopicsSectionProps {
  onSelectTopic: (topicName: string) => void;
  featuredOnly?: boolean;
  topics?: TopicItem[];
}

export const TopicsSection: React.FC<TopicsSectionProps> = ({
  onSelectTopic,
  featuredOnly = false,
  topics,
}) => {
  const allTopics = topics && topics.length > 0 ? topics : TOPICS;
  const displayTopics = featuredOnly ? allTopics.slice(0, 3) : allTopics;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
            {featuredOnly ? "What would you like to improve?" : "Explore Soft-Skills Topics"}
          </h2>
          <p className="text-brand-muted text-sm sm:text-base mt-1">
            Choose an area and start building confidence, one micro-habit at a time.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {displayTopics.map((topic) => (
          <div
            key={topic.id}
            onClick={() => onSelectTopic(topic.name)}
            className="group bg-white p-5 sm:p-6 rounded-2xl border border-brand-line hover:border-brand-primary hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-brand-secondary text-brand-primary flex items-center justify-center text-2xl group-hover:scale-105 transition-transform mb-4">
                {topic.icon}
              </div>

              <h3 className="font-extrabold text-brand-ink text-lg tracking-tight mb-2 group-hover:text-brand-primary transition-colors">
                {topic.name}
              </h3>

              <p className="text-brand-muted text-xs sm:text-sm leading-relaxed mb-4">
                {topic.summary}
              </p>

              {/* Sub-bullet items if available */}
              {!featuredOnly && topic.details && topic.details.length > 0 && (
                <div className="space-y-1 mb-4 pt-2 border-t border-brand-line/60">
                  {topic.details.slice(0, 3).map((detail, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[11px] text-brand-muted">
                      <span className="w-1 h-1 rounded-full bg-brand-primary/50" />
                      <span>{detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-xs font-black text-brand-primary group-hover:text-brand-accent transition-colors pt-2"
            >
              <span>Ask about this</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
};
