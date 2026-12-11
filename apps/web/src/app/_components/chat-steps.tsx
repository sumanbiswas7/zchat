import { TypingDots } from "@zchat/ui";
import type { ChatMatch, ChatStep } from "./api";
import { CheckIcon } from "./icons";

type ChatStepsProps = {
  steps: ChatStep[];
  /** true while the last step is still going: it gets typing dots instead of a tick. */
  isWorking: boolean;
};

/** Documents listed by name in the "found" step; the rest are counted. */
const MAX_NAMED_MATCHES = 3;

/** "Policies (p. 1, 2), Handbook (p. 4) and 2 more" */
function describeMatches(matches: ChatMatch[]): string {
  const named = matches
    .slice(0, MAX_NAMED_MATCHES)
    .map((match) => `${match.title} (p. ${match.pages.join(", ")})`)
    .join(", ");
  const others = matches.length - MAX_NAMED_MATCHES;
  return others > 0 ? `${named} and ${others} more` : named;
}

function stepLabel(step: ChatStep): string {
  switch (step.type) {
    case "searching":
      return `Searching your documents for "${step.query}"`;
    case "found":
      return step.matches.length === 0
        ? "Nothing relevant found in your documents"
        : `Found matches in ${describeMatches(step.matches)}`;
    case "answering":
      return "Reading the matches and writing the answer";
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
