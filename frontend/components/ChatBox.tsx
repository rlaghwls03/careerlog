"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { askQuestion } from "../lib/api";
import type { ChatMessage, UploadResult } from "../lib/types";
import { SourceCard } from "./SourceCard";

type ChatBoxProps = {
  documentInfo: UploadResult | null;
};

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random()}`;
}

export function ChatBox({ documentInfo }: ChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanedQuestion = question.trim();
    if (!cleanedQuestion || isLoading) {
      return;
    }

    const userMessage: ChatMessage = {
      id: makeId(),
      role: "user",
      content: cleanedQuestion,
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setIsLoading(true);

    try {
      const response = await askQuestion(cleanedQuestion);
      setMessages((current) => [
        ...current,
        {
          id: makeId(),
          role: "assistant",
          content: response.answer,
          sources: response.sources,
        },
      ]);
    } catch (err) {
      setMessages((current) => [
        ...current,
        {
          id: makeId(),
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "답변을 가져오는 중 오류가 발생했습니다.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="border-b border-line px-5 py-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">질문하기</h2>
            <p className="text-sm text-neutral-600">
              문서 내용에 근거한 경험 소재와 활용 포인트만 답변합니다.
            </p>
          </div>
          {documentInfo && (
            <div className="text-sm text-neutral-600">
              현재 문서:{" "}
              <span className="font-medium text-ink">{documentInfo.filename}</span>
            </div>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="flex min-h-full items-center justify-center">
            <div className="max-w-md rounded-lg border border-dashed border-line bg-white p-5 text-center">
              <h3 className="font-semibold">면접 질문이나 자소서 문항을 입력하세요</h3>
              <p className="mt-2 text-sm leading-6 text-neutral-600">
                예: 실패 경험에 참고할 만한 자료 찾아줘
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-2xl rounded-lg bg-emerald-700 px-4 py-3 text-sm leading-6 text-white"
                    : "mr-auto max-w-3xl rounded-lg border border-line bg-white px-4 py-3 text-sm leading-6 text-ink"
                }
              >
                <div className="whitespace-pre-wrap">{message.content}</div>
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-4 grid gap-3">
                    {message.sources.map((source) => (
                      <SourceCard
                        key={`${message.id}-${source.filename}-${source.page}`}
                        source={source}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="mr-auto max-w-xl rounded-lg border border-line bg-white px-4 py-3 text-sm text-neutral-600">
                문서에서 근거를 찾는 중...
              </div>
            )}
            <div ref={scrollRef} />
          </div>
        )}
      </div>

      <form
        className="border-t border-line bg-paper px-5 py-4"
        onSubmit={handleSubmit}
      >
        <div className="flex gap-3">
          <textarea
            className="min-h-12 flex-1 resize-none rounded-lg border border-line bg-white px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-neutral-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
            rows={2}
            value={question}
            placeholder="질문을 입력하세요"
            onChange={(event) => setQuestion(event.target.value)}
          />
          <button
            className="self-end rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
            disabled={!question.trim() || isLoading}
            type="submit"
          >
            전송
          </button>
        </div>
      </form>
    </section>
  );
}

