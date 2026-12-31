type Props<T> = {
  label: string;
  options: readonly { value: T; name: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of buttons of which one is on. */
export function Choice<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-ink-soft" aria-hidden>
        {label}
      </p>
      <div className="flex overflow-hidden rounded-lg border border-line bg-surface">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className="min-h-12 flex-1 px-2 font-medium -outline-offset-4 transition-colors hover:bg-line aria-pressed:bg-ink aria-pressed:text-white"
          >
            {option.name}
          </button>
        ))}
      </div>
    </div>
  );
}
