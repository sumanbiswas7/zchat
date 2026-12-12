"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { Button, cn, TypingDots } from "@zchat/ui";
import { askQuestion, type ChatSource, type ChatStep, type ChatTurn, type DocumentSummary } from "./api";
import { ChatSteps } from "./chat-steps";
import { DOC_PICKER_ID, DocPicker } from "./doc-picker";
import { ArrowUpIcon, AtIcon, FileIcon, ImageIcon, PlusIcon, XIcon } from "./icons";
import { panelClasses } from "./panel";
import { SourceDialog } from "./source-dialog";

type Message =
  /** `scope`: titles of the documents the question was limited to (empty = all). */
  | { id: number; role: "user"; text: string; scope: string[] }
  /** `found` is false when the documents don't contain the answer. `steps` is empty for small talk. */
  | { id: number; role: "assistant"; text: string; found: boolean; sources: ChatSource[]; steps: ChatStep[] }
  | { id: number; role: "error"; text: string };

/** An "@" being typed: where it starts in the input and the text after it. */
type Mention = { start: number; query: string };

/** Finds an "@word" right before the cursor (the "@" at the start or after a space). */
function findMention(text: string, cursor: number): Mention | null {
  const match = /(^|\s)@([^\s@]*)$/.exec(text.slice(0, cursor));
  if (!match) return null;
  const query = match[2] ?? "";
  return { start: cursor - query.length - 1, query };
}

type ChatPanelProps = {
  documents: DocumentSummary[];
  /** Opens the file picker. */
  onUpload: () => void;
  isUploading: boolean;
};

export function ChatPanel({ documents, onUpload, isUploading }: ChatPanelProps) {
  const docCount = documents.length;
  const hasDocs = docCount > 0;
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  /** The source whose passages are shown in the dialog, if any. */
  const [openSource, setOpenSource] = useState<ChatSource | null>(null);
  // The reply on its way (its steps so far and the text written so far), or null when nothing is being asked.
  const [pending, setPending] = useState<{ steps: ChatStep[]; text: string } | null>(null);
  const isAsking = pending !== null;
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Documents picked with "@". Questions only search these; none picked = search everything.
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // Ignore picks that have since been deleted.
  const selectedDocs = documents.filter((doc) => selectedIds.includes(doc.id));

  // The "@" menu opens from the @ button or by typing "@" in the message.
  const [isPickerOpenByButton, setPickerOpenByButton] = useState(false);
  const [mention, setMention] = useState<Mention | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isPickerOpen = hasDocs && (isPickerOpenByButton || mention !== null);
  const pickerDocs = mention
    ? documents.filter((doc) => doc.title.toLowerCase().includes(mention.query.toLowerCase()))
    : documents;

  // Keep the newest message in view. Scrolls only the message list: scrollIntoView would also
  // scroll the page around it, pushing the top bar off screen.
  useEffect(() => {
    const list = listRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  // Clicking outside the message box closes the menu.
  useEffect(() => {
    if (!isPickerOpen) return;
    function handleMouseDown(event: MouseEvent) {
      if (event.target instanceof Node && !formRef.current?.contains(event.target)) closePicker();
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [isPickerOpen]);

  function closePicker() {
    setPickerOpenByButton(false);
    setMention(null);
  }

  /** Picks or un-picks a document. A typed "@word" is removed from the message. */
  function toggleDoc(id: string) {
    setSelectedIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
    if (mention) {
      setInput(input.slice(0, mention.start) + input.slice(mention.start + 1 + mention.query.length));
      setMention(null);
    }
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const { value, selectionStart } = event.target;
    setInput(value);
    // Typing closes a menu opened with the @ button; typing "@" opens the filtered one.
    setPickerOpenByButton(false);
    setMention(findMention(value, selectionStart));
    setActiveIndex(0);
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || isAsking) return;

    // Earlier questions and answers, so follow-ups like "and for managers?" make sense.
    const history: ChatTurn[] = messages.flatMap((message) =>
      message.role === "error" ? [] : [{ role: message.role, text: message.text }],
    );
    const userMessage: Message = {
      id: nextId.current++,
      role: "user",
      text: question,
      scope: selectedDocs.map((doc) => doc.title),
    };
    setMessages((current) => [...current, userMessage]);
    setInput("");
    closePicker();
    setPending({ steps: [], text: "" });

    let reply: Message;
    // Collected here too, to keep them on the finished answer.
    const steps: ChatStep[] = [];
    try {
      const answer = await askQuestion(
        question,
        selectedDocs.map((doc) => doc.id),
        history,
        (step) => {
          steps.push(step);
          setPending((current) => current && { ...current, steps: [...steps] });
        },
        (piece) => setPending((current) => current && { ...current, text: current.text + piece }),
      );
      reply = {
        id: nextId.current++,
        role: "assistant",
        text: answer.answer,
        found: answer.found,
        sources: answer.sources,
        steps,
      };
    } catch (error) {
      reply = { id: nextId.current++, role: "error", text: error instanceof Error ? error.message : "Something went wrong." };
    }
    setMessages((current) => [...current, reply]);
    setPending(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // While the "@" menu is open: arrows move, Enter picks, Escape closes.
    if (isPickerOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        closePicker();
        return;
      }
      if (pickerDocs.length > 0) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveIndex((index) => (index + 1) % pickerDocs.length);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveIndex((index) => (index - 1 + pickerDocs.length) % pickerDocs.length);
          return;
        }
        const activeDoc = pickerDocs[activeIndex];
        if (event.key === "Enter" && activeDoc) {
          event.preventDefault();
          toggleDoc(activeDoc.id);
          return;
        }
      }
    }

    // Enter sends, Shift+Enter adds a new line.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(input);
    }
  }

  const isEmpty = messages.length === 0;

  return (
    <main className="relative z-10 mx-auto flex h-full max-w-xl flex-col px-4 pb-6">
      {/* Once there's a conversation: a soft-edged surface behind the column, so the library's lines don't run through the text. */}
      {!isEmpty && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -right-16 -left-16 -z-10 bg-surface/90 mask-[linear-gradient(to_right,transparent,black_4rem,black_calc(100%-4rem),transparent)]"
        />
      )}
      {!hasDocs ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Start your library.</h1>
            <p className="text-balance text-muted-foreground">
              Upload PDFs, photos and screenshots (contacts, routines, notes, anything about you) and ask anything about
              them. Every answer shows where it came from.
            </p>
          </div>
          <Button size="lg" onClick={onUpload} disabled={isUploading}>
            <PlusIcon />
            Upload files
          </Button>
        </div>
      ) : isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Ask your library anything.</h1>
          <p className="text-muted-foreground">
            {docCount} documents in your library. Answers show where they came from.
          </p>
        </div>
      ) : (
        // Starts below the floating top bar; messages fade out as they scroll under it and above the message box.
        <div
          ref={listRef}
          className="-mx-4 flex flex-1 flex-col gap-6 overflow-y-auto [scrollbar-width:none] px-4 [&::-webkit-scrollbar]:hidden pt-28 pb-6 mask-[linear-gradient(to_bottom,transparent_4.5rem,black_7rem,black_calc(100%-1.5rem),transparent)]"
        >
          {messages.map((message) => {
            if (message.role === "user") {
              return (
                <div key={message.id} className="flex max-w-[85%] flex-col items-end gap-1 self-end">
                  <p className="rounded-xl bg-accent px-4 py-2.5 text-sm text-accent-foreground shadow-raised-subtle whitespace-pre-wrap">{message.text}</p>
                  {message.scope.length > 0 && (
                    <p className="text-xs text-subtle-foreground">Asked about: {message.scope.join(", ")}</p>
                  )}
                </div>
              );
            }
            if (message.role === "error") {
              return (
                <p key={message.id} className="text-sm text-danger">
                  {message.text}
                </p>
              );
            }
            return (
              <div key={message.id} className="flex flex-col gap-3">
                {message.steps.length > 0 && <ChatSteps steps={message.steps} isWorking={false} />}
                <p
                  className={cn(
                    "text-sm leading-relaxed whitespace-pre-wrap",
                    !message.found && "text-muted-foreground",
                  )}
                >
                  {message.text}
                </p>
                {message.sources.length > 0 && (
                  <ul className="flex flex-wrap gap-2" aria-label="Sources">
                    {message.sources.map((source) => (
                      <li key={`${source.documentId}-${source.page}`}>
                        <button
                          type="button"
                          onClick={() => setOpenSource(source)}
                          title="Show the passages this answer used"
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-border bg-background px-2 py-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          {source.kind === "image" ? (
                            <ImageIcon className="size-3.5" />
                          ) : (
                            <FileIcon className="size-3.5" />
                          )}
                          {source.kind === "image" ? source.title : `${source.title} · p. ${source.page}`}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {pending && (
            <div className="flex flex-col gap-3" role="status" aria-live="polite">
              {pending.steps.length === 0 && pending.text === "" ? (
                // Nothing to show yet: the question is being looked at.
                <TypingDots label="Thinking" className="h-5 text-muted-foreground" />
              ) : (
                <>
                  {pending.steps.length > 0 && <ChatSteps steps={pending.steps} isWorking={pending.text === ""} />}
                  {pending.text && <p className="text-sm leading-relaxed whitespace-pre-wrap">{pending.text}</p>}
                </>
              )}
            </div>
          )}
        </div>
      )}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className={cn(panelClasses, "relative mt-4 p-2 transition focus-within:ring-4 focus-within:ring-ring")}
      >
        {isPickerOpen && (
          <DocPicker
            documents={pickerDocs}
            selectedIds={selectedIds}
            activeIndex={activeIndex}
            onToggle={toggleDoc}
          />
        )}

        {/* Picked documents. Questions only search these until they're removed. */}
        {selectedDocs.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 px-1 pt-1" aria-label="Asking about">
            {selectedDocs.map((doc) => (
              <li
                key={doc.id}
                className="inline-flex max-w-full items-center gap-1 rounded-sm border border-border bg-surface py-0.5 pr-0.5 pl-2 text-xs text-foreground"
              >
                <FileIcon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{doc.title}</span>
                <button
                  type="button"
                  aria-label={`Stop asking about ${doc.title}`}
                  onClick={() => toggleDoc(doc.id)}
                  className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          ref={textareaRef}
          id="chat-input"
          rows={1}
          value={input}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={!hasDocs}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isPickerOpen}
          aria-controls={DOC_PICKER_ID}
          aria-activedescendant={
            isPickerOpen && pickerDocs[activeIndex] ? `${DOC_PICKER_ID}-${pickerDocs[activeIndex].id}` : undefined
          }
          placeholder={hasDocs ? "Ask about your documents… type @ to pick files" : "Upload a PDF or photo to start asking…"}
          className="field-sizing-content max-h-40 min-h-10 w-full resize-none bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-subtle-foreground focus:outline-none disabled:cursor-not-allowed"
        />
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Pick documents to ask about"
            aria-pressed={isPickerOpenByButton}
            disabled={!hasDocs}
            onClick={() => {
              setMention(null);
              setPickerOpenByButton(!isPickerOpenByButton);
              setActiveIndex(0);
              textareaRef.current?.focus();
            }}
          >
            <AtIcon />
          </Button>
          <Button type="submit" size="icon" aria-label="Send" disabled={!input.trim() || isAsking}>
            <ArrowUpIcon />
          </Button>
        </div>
      </form>

      <SourceDialog source={openSource} onClose={() => setOpenSource(null)} />
    </main>
  );
}
