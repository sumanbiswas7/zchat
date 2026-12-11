import { cn } from "../lib/cn";

type TypingDotsProps = {
  /** Read by screen readers, e.g. "Thinking". The dots themselves are hidden from them. */
  label?: string;
  className?: string;
};

/** Three dots that rise one after another: "something is being written". Takes its colour from the text. */
export function TypingDots({ label, className }: TypingDotsProps) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="size-1.5 rounded-full bg-current opacity-35 motion-safe:animate-typing"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
