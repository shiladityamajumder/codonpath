"use client";

import { useState } from "react";

export type Question = {
  text: string;
  answers: { text: string; isRight?: boolean; reply: string }[];
};

/** Questions with an explanation for every answer. Nothing is scored or stored. */
export function Quiz({ questions }: { questions: Question[] }) {
  return (
    <ol className="grid gap-12">
      {questions.map((question) => (
        <li key={question.text}>
          <QuizQuestion {...question} />
        </li>
      ))}
    </ol>
  );
}

function QuizQuestion({ text, answers }: Question) {
  const [chosen, setChosen] = useState<number | null>(null);
  const answer = chosen === null ? null : answers[chosen];

  return (
    <div role="group" aria-label={text}>
      <h3 className="text-xl font-medium tracking-tight">{text}</h3>
      <div className="mt-4 flex flex-wrap gap-2">
        {answers.map((option, index) => (
          <button
            key={option.text}
            type="button"
            aria-pressed={index === chosen}
            onClick={() => setChosen(index)}
            className="min-h-12 rounded-lg border border-line bg-surface px-5 py-2 text-left transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {option.text}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-4 min-h-12 max-w-2xl">
        {answer && (
          <>
            <strong className="font-medium">{answer.isRight ? "Right." : "Not quite."}</strong>{" "}
            <span className="text-ink-soft">{answer.reply}</span>
          </>
        )}
      </p>
    </div>
  );
}
