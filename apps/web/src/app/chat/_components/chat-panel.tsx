"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { Button, cn } from "@zchat/ui";
import { ArrowUpIcon, FileIcon, PaperclipIcon, PlusIcon } from "./icons";
import { panelClasses } from "./panel";

type Source = { title: string; page: number };

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
};

// Shown until the chat is connected to the API.
const previewReply: Omit<Message, "id"> = {
  role: "assistant",
  text: "This is a preview. Once the chat is connected, answers from your documents will appear here, with the pages they came from.",
  sources: [
    { title: "Employee handbook", page: 4 },
    { title: "Leave policy 2026", page: 2 },
  ],
};

type ChatPanelProps = {
  docCount: number;
  suggestions: string[];
};

export function ChatPanel({ docCount, suggestions }: ChatPanelProps) {
  const hasDocs = docCount > 0;
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMessage: Message = { id: nextId.current++, role: "user", text: trimmed };
    const reply: Message = { id: nextId.current++, ...previewReply };
    setMessages((current) => [...current, userMessage, reply]);
    setInput("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(input);
  }

  // Enter sends, Shift+Enter adds a new line.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send(input);
    }
  }

  const isEmpty = messages.length === 0;

  return (
    <main className="relative z-10 mx-auto flex h-full max-w-xl flex-col px-4 pb-6">
      {!hasDocs ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Start your library.</h1>
            <p className="text-balance text-muted-foreground">
              Upload PDFs (policies, manuals, reports, contacts) and ask anything about them. Every answer shows the
              pages it came from.
            </p>
          </div>
          {/* Not wired up yet. */}
          <Button size="lg">
            <PlusIcon />
            Upload PDFs
          </Button>
          {/* Temporary, until uploads work. */}
          <Link href="/chat?sample=1" className="text-sm text-muted-foreground underline underline-offset-4">
            Preview with sample documents
          </Link>
        </div>
      ) : isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Ask your library anything.</h1>
            <p className="text-muted-foreground">
              {docCount} documents in your library. Answers come with the pages they came from.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {suggestions.map((question) => (
              <Button key={question} variant="secondary" size="sm" onClick={() => send(question)}>
                {question}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="-mx-4 flex flex-1 flex-col gap-6 overflow-y-auto px-4 pt-16 pb-4">
          {messages.map((message) =>
            message.role === "user" ? (
              <p key={message.id} className="max-w-[85%] self-end rounded-xl bg-muted px-4 py-2.5 text-sm whitespace-pre-wrap">
                {message.text}
              </p>
            ) : (
              <div key={message.id} className="flex flex-col gap-3">
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.text}</p>
                {message.sources && (
                  <ul className="flex flex-wrap gap-2" aria-label="Sources">
                    {message.sources.map((source) => (
                      <li
                        key={`${source.title}-${source.page}`}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-2 py-1 text-xs text-muted-foreground"
                      >
                        <FileIcon className="size-3.5" />
                        {source.title} · p. {source.page}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ),
          )}
          <div ref={endRef} />
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={cn(panelClasses, "mt-4 p-2 transition focus-within:ring-4 focus-within:ring-ring")}
      >
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-input"
          rows={1}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!hasDocs}
          placeholder={hasDocs ? "Ask about your documents…" : "Upload a PDF to start asking…"}
          className="field-sizing-content max-h-40 min-h-10 w-full resize-none bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-subtle-foreground focus:outline-none disabled:cursor-not-allowed"
        />
        <div className="flex items-center justify-between">
          {/* Not wired up yet. */}
          <Button variant="ghost" size="icon" aria-label="Attach a PDF">
            <PaperclipIcon />
          </Button>
          <Button type="submit" size="icon" aria-label="Send" disabled={!input.trim()}>
            <ArrowUpIcon />
          </Button>
        </div>
      </form>
    </main>
  );
}
