import { TypingDots } from "@zchat/ui";
import type { ChatStep } from "./api";
import { CheckIcon } from "./icons";

type ChatStepsProps = {
  steps: ChatStep[];
  /** true while the last step is still going: it gets typing dots instead of a tick. */
  isWorking: boolean;
};

function stepLabel(step: ChatStep): string {
  switch (step.type) {
    case "searching":
      return `Searching your documents for "${step.query}"`;
    case "found":
      return step.matches.length === 0
        ? "No passages found in your documents"
        : // The search always returns the closest passages, relevant or not, so this doesn't claim a match.
          // The answer itself says when none of them were relevant.
          "Reading the closest passages";
    case "answering":
      return "Writing the answer";
  }
}

/** What happened on the way to an answer: searching, what was found, answering. */
export function ChatSteps({ steps, isWorking }: ChatStepsProps) {
  return (
    <ol className="flex flex-col gap-1.5" aria-label="Steps">
      {steps.map((step, index) => {
        const isCurrent = isWorking && index === steps.length - 1;
        return (
          <li key={index} className="flex items-start gap-2 text-xs text-muted-foreground">
            {!isCurrent && <CheckIcon className="mt-px size-3.5 shrink-0 text-subtle-foreground" />}
            <span className={isCurrent ? "text-foreground" : undefined}>
              {stepLabel(step)}
              {isCurrent && <TypingDots className="ml-1.5" />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
