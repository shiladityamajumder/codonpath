import type { ButtonHTMLAttributes } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type"> & {
  /** For buttons that stay down. */
  isOn?: boolean;
};

/** A button with a thin border, for dark sections. */
export function NightButton({ isOn, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border px-4 transition-colors disabled:opacity-50 ${isOn ? "border-on-night bg-on-night text-ink" : "border-night-line hover:border-on-night-soft"}`}
      {...rest}
    />
  );
}
