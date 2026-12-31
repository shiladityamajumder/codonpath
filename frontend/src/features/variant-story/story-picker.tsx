"use client";

import { useState } from "react";

import type { VariantEffect } from "@/lib/api/client";
import { VariantStory } from "./variant-story";

type Props = { title: string; stories: { id: string; name: string; effect: VariantEffect }[] };

/** Several variants to choose from, each with its own steps. */
export function StoryPicker({ title, stories }: Props) {
  const [chosen, setChosen] = useState(stories[0]);
  return (
    <div>
      <div role="group" aria-label="Choose an example" className="mb-10 flex flex-wrap gap-2">
        {stories.map((story) => (
          <button
            key={story.id}
            type="button"
            aria-pressed={story.id === chosen.id}
            onClick={() => setChosen(story)}
            className="min-h-11 rounded-lg border border-night-line px-4 transition-colors hover:border-on-night aria-pressed:border-on-night aria-pressed:bg-on-night aria-pressed:text-night"
          >
            {story.name}
          </button>
        ))}
      </div>
      {/* The key makes each example begin at its first step. */}
      <VariantStory key={chosen.id} effect={chosen.effect} title={title} />
    </div>
  );
}
