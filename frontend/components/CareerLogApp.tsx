"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, MutableRefObject, ReactNode } from "react";
import { askQuestion, deleteDocument, getDocumentStatus, uploadDocuments } from "../lib/api";
import type {
  ChatMessage,
  ChatSession,
  DocumentStatus,
  MultiUploadResult,
  Source,
} from "../lib/types";
import { CareerLogLogo, CareerLogMark } from "./CareerLogLogo";
import { SourceCard } from "./SourceCard";

type AppView = "chat" | "documents";
type UploadState = "idle" | "uploading" | "success" | "error";

const CHAT_SESSIONS_KEY = "careerlog.chatSessions.v1";
const ACTIVE_SESSION_KEY = "careerlog.activeSessionId.v1";
const SIDEBAR_COLLAPSED_KEY = "careerlog.sidebarCollapsed.v1";

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random()}`;
}

function createSession(): ChatSession {
  const now = new Date().toISOString();
  return {
    id: makeId(),
    title: "새 질문",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function createUserMessage(content: string): ChatMessage {
  return {
    id: makeId(),
    role: "user",
    content,
  };
}

function createAssistantMessage(content: string, sources?: Source[]): ChatMessage {
  return {
    id: makeId(),
    role: "assistant",
    content,
    sources,
  };
}

function titleFromQuestion(question: string) {
  const compact = question.replace(/\s+/g, " ").trim();
  if (!compact) {
    return "새 질문";
  }

  return compact.length > 28 ? `${compact.slice(0, 28)}...` : compact;
}

function readStoredSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(CHAT_SESSIONS_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as ChatSession[];
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((session) => session.id && Array.isArray(session.messages));
  } catch {
    return [];
  }
}

function latestSources(messages: ChatMessage[]) {
  const assistantWithSources = [...messages]
    .reverse()
    .find((message) => message.role === "assistant" && message.sources?.length);

  return assistantWithSources?.sources ?? [];
}

function formatDocumentDate(value: string | null) {
  if (!value) {
    return "저장됨";
  }

  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name:
    | "chevron"
    | "file"
    | "history"
    | "message"
    | "new"
    | "panel"
    | "send"
    | "source"
    | "upload";
  className?: string;
}) {
  const common = {
    className,
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 2,
    viewBox: "0 0 24 24",
    xmlns: "http://www.w3.org/2000/svg",
  };

  switch (name) {
    case "chevron":
      return (
        <svg {...common}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case "file":
      return (
        <svg {...common}>
          <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v5h5" />
          <path d="M9 13h6M9 17h4" />
        </svg>
      );
    case "history":
      return (
        <svg {...common}>
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "message":
      return (
        <svg {...common}>
          <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
        </svg>
      );
    case "new":
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "panel":
      return (
        <svg {...common}>
          <rect height="16" rx="2" width="18" x="3" y="4" />
          <path d="M9 4v16" />
        </svg>
      );
    case "send":
      return (
        <svg {...common}>
          <path d="m22 2-7 20-4-9-9-4Z" />
          <path d="M22 2 11 13" />
        </svg>
      );
    case "source":
      return (
        <svg {...common}>
          <path d="M7 7h10M7 12h10M7 17h6" />
          <rect height="18" rx="2" width="18" x="3" y="3" />
        </svg>
      );
    case "upload":
      return (
        <svg {...common}>
          <path d="M12 16V4" />
          <path d="m7 9 5-5 5 5" />
          <path d="M20 16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3" />
        </svg>
      );
  }
}

export function CareerLogApp() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<AppView>("chat");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState("");
  const [question, setQuestion] = useState("");
  const [isAnswering, setIsAnswering] = useState(false);
  const [documentStatus, setDocumentStatus] = useState<DocumentStatus | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [isStatusLoading, setIsStatusLoading] = useState(true);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadResult, setUploadResult] = useState<MultiUploadResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingFilename, setDeletingFilename] = useState<string | null>(null);
  const [sourcePanelOpen, setSourcePanelOpen] = useState(false);

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) ?? sessions[0],
    [activeSessionId, sessions],
  );
  const activeSources = useMemo(
    () => latestSources(activeSession?.messages ?? []),
    [activeSession?.messages],
  );

  useEffect(() => {
    const storedSessions = readStoredSessions();
    const nextSessions = storedSessions.length > 0 ? storedSessions : [createSession()];
    const storedActiveId = localStorage.getItem(ACTIVE_SESSION_KEY);
    const nextActiveId =
      storedActiveId && nextSessions.some((session) => session.id === storedActiveId)
        ? storedActiveId
        : nextSessions[0].id;

    setSessions(nextSessions);
    setActiveSessionId(nextActiveId);
    setSidebarCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true");
    setHydrated(true);
    void refreshDocumentStatus();
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(sessions));
  }, [hydrated, sessions]);

  useEffect(() => {
    if (!hydrated || !activeSessionId) {
      return;
    }

    localStorage.setItem(ACTIVE_SESSION_KEY, activeSessionId);
  }, [activeSessionId, hydrated]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed));
  }, [hydrated, sidebarCollapsed]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages, isAnswering]);

  async function refreshDocumentStatus() {
    setIsStatusLoading(true);
    setDocumentError(null);

    try {
      const status = await getDocumentStatus();
      setDocumentStatus(status);
    } catch (err) {
      setDocumentError(
        err instanceof Error ? err.message : "문서 정보를 불러오지 못했습니다.",
      );
    } finally {
      setIsStatusLoading(false);
    }
  }

  function startNewChat() {
    const session = createSession();
    setSessions((current) => [session, ...current]);
    setActiveSessionId(session.id);
    setView("chat");
    setQuestion("");
  }

  function selectSession(sessionId: string) {
    setActiveSessionId(sessionId);
    setView("chat");
  }

  function updateSession(sessionId: string, updater: (session: ChatSession) => ChatSession) {
    setSessions((current) =>
      current.map((session) => (session.id === sessionId ? updater(session) : session)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedQuestion = question.trim();

    if (!cleanedQuestion || isAnswering) {
      return;
    }

    const session = activeSession ?? createSession();
    const userMessage = createUserMessage(cleanedQuestion);
    const now = new Date().toISOString();
    setSessions((current) => {
      const base = current.some((item) => item.id === session.id)
        ? current
        : [session, ...current];

      return base.map((item) =>
        item.id === session.id
          ? {
              ...item,
              title:
                item.messages.length === 0
                  ? titleFromQuestion(cleanedQuestion)
                  : item.title,
              updatedAt: now,
              messages: [...item.messages, userMessage],
            }
          : item,
      );
    });
    setActiveSessionId(session.id);
    setQuestion("");
    setIsAnswering(true);
    setView("chat");

    try {
      const response = await askQuestion(cleanedQuestion);
      updateSession(session.id, (current) => ({
        ...current,
        updatedAt: new Date().toISOString(),
        messages: [
          ...current.messages,
          createAssistantMessage(response.answer, response.sources),
        ],
      }));
      setSourcePanelOpen(response.sources.length > 0);
    } catch (err) {
      updateSession(session.id, (current) => ({
        ...current,
        updatedAt: new Date().toISOString(),
        messages: [
          ...current.messages,
          createAssistantMessage(
            err instanceof Error ? err.message : "답변을 가져오지 못했습니다.",
          ),
        ],
      }));
    } finally {
      setIsAnswering(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) {
      return;
    }

    if (files.some((file) => !file.name.toLowerCase().endsWith(".pdf"))) {
      setUploadState("error");
      setUploadError("PDF 파일만 업로드할 수 있습니다.");
      event.target.value = "";
      return;
    }

    setUploadState("uploading");
    setUploadError(null);
    setDeleteError(null);

    try {
      const result = await uploadDocuments(files);
      setUploadResult(result);
      setUploadState("success");
      await refreshDocumentStatus();
    } catch (err) {
      setUploadState("error");
      setUploadError(err instanceof Error ? err.message : "업로드에 실패했습니다.");
    } finally {
      event.target.value = "";
    }
  }

  async function handleDeleteDocument(filename: string) {
    const confirmed = window.confirm(
      `${filename} 문서와 벡터DB chunk를 삭제할까요? 이 작업은 되돌릴 수 없습니다.`,
    );
    if (!confirmed) {
      return;
    }

    setDeletingFilename(filename);
    setDeleteError(null);

    try {
      await deleteDocument(filename);
      await refreshDocumentStatus();
      if (activeSources.some((source) => source.filename === filename)) {
        setSourcePanelOpen(false);
      }
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "문서 삭제에 실패했습니다.");
    } finally {
      setDeletingFilename(null);
    }
  }

  const hasMessages = (activeSession?.messages.length ?? 0) > 0;

  return (
    <main className="flex min-h-screen bg-[#f8faf9] text-neutral-950">
      <aside
        className={`flex min-h-screen shrink-0 flex-col border-r border-neutral-200 bg-white transition-all duration-200 ${
          sidebarCollapsed ? "w-[76px]" : "w-[292px]"
        }`}
      >
        <div className="flex h-20 items-center justify-between px-4">
          <CareerLogLogo collapsed={sidebarCollapsed} />
          <button
            aria-label="사이드바 접기"
            className="grid h-9 w-9 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950"
            type="button"
            onClick={() => setSidebarCollapsed((value) => !value)}
          >
            <Icon
              className={`h-5 w-5 transition ${sidebarCollapsed ? "rotate-180" : ""}`}
              name="chevron"
            />
          </button>
        </div>

        <nav className="space-y-1 px-3">
          <SidebarButton
            active={view === "chat"}
            collapsed={sidebarCollapsed}
            icon={<Icon name="new" />}
            label="새 질문"
            onClick={startNewChat}
          />
          <SidebarButton
            active={view === "documents"}
            collapsed={sidebarCollapsed}
            icon={<Icon name="file" />}
            label="문서 업로드"
            meta={documentStatus?.document_count ? `${documentStatus.document_count}` : undefined}
            onClick={() => setView("documents")}
          />
        </nav>

        <div className="mt-7 min-h-0 flex-1 px-3">
          {!sidebarCollapsed && (
            <div className="mb-3 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
              <Icon className="h-4 w-4" name="history" />
              최근 기록
            </div>
          )}
          <div className="space-y-1 overflow-y-auto">
            {sessions.map((session) => (
              <button
                key={session.id}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  session.id === activeSessionId && view === "chat"
                    ? "bg-emerald-50 font-semibold text-emerald-900"
                    : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
                }`}
                title={session.title}
                type="button"
                onClick={() => selectSession(session.id)}
              >
                <Icon className="h-4 w-4 shrink-0" name="message" />
                {!sidebarCollapsed && (
                  <span className="truncate">{session.title}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-neutral-200 p-3">
          <div
            className={`rounded-lg border border-neutral-200 bg-neutral-50 p-3 ${
              sidebarCollapsed ? "grid place-items-center" : ""
            }`}
          >
            {sidebarCollapsed ? (
              <CareerLogMark />
            ) : (
              <>
                <div className="text-sm font-semibold">문서 저장소</div>
                <div className="mt-1 text-xs leading-5 text-neutral-500">
                  {isStatusLoading
                    ? "확인 중..."
                    : documentStatus?.has_documents
                      ? `${documentStatus.document_count}개 PDF, ${documentStatus.chunk_count}개 chunk`
                      : "저장된 문서 없음"}
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-5">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-neutral-950">
              {view === "documents" ? "문서 업로드" : activeSession?.title ?? "새 질문"}
            </div>
            <div className="truncate text-xs text-neutral-500">
              {documentStatus?.has_documents
                ? `현재 문서: ${documentStatus.filenames.join(", ")}`
                : "PDF를 업로드하면 질문에 맞는 경험 근거를 찾을 수 있습니다."}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="hidden rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 sm:inline-flex"
              type="button"
              onClick={() => setView("documents")}
            >
              문서 관리
            </button>
            <button
              className="grid h-10 w-10 place-items-center rounded-lg border border-neutral-200 text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:text-neutral-300"
              disabled={activeSources.length === 0}
              title="출처 패널"
              type="button"
              onClick={() => setSourcePanelOpen((value) => !value)}
            >
              <Icon name="source" />
            </button>
          </div>
        </header>

        {view === "documents" ? (
          <DocumentView
            deleteError={deleteError}
            deletingFilename={deletingFilename}
            documentError={documentError}
            documentStatus={documentStatus}
            fileInputRef={fileInputRef}
            isStatusLoading={isStatusLoading}
            onDelete={handleDeleteDocument}
            onFileChange={handleFileChange}
            onRefresh={() => void refreshDocumentStatus()}
            uploadError={uploadError}
            uploadResult={uploadResult}
            uploadState={uploadState}
          />
        ) : (
          <div className="flex min-h-0 flex-1">
            <section className="relative flex min-w-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8">
                {!hasMessages ? (
                  <EmptyChat
                    onAsk={(prompt) => setQuestion(prompt)}
                    onOpenDocuments={() => setView("documents")}
                  />
                ) : (
                  <div className="mx-auto max-w-3xl space-y-8 pb-28">
                    {activeSession?.messages.map((message) => (
                      <MessageBlock key={message.id} message={message} />
                    ))}
                    {isAnswering && (
                      <div className="mr-auto max-w-xl rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-500">
                        문서에서 근거를 찾는 중...
                      </div>
                    )}
                    <div ref={scrollRef} />
                  </div>
                )}
              </div>

              <form
                className="sticky bottom-0 border-t border-neutral-200 bg-white/95 px-5 py-4 backdrop-blur"
                onSubmit={handleSubmit}
              >
                <div className="mx-auto flex max-w-3xl items-end gap-3 rounded-[28px] border border-neutral-200 bg-white p-2 shadow-sm">
                  <button
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-neutral-200 text-neutral-600 transition hover:bg-neutral-50"
                    title="문서 업로드"
                    type="button"
                    onClick={() => setView("documents")}
                  >
                    <Icon name="upload" />
                  </button>
                  <textarea
                    className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-6 outline-none placeholder:text-neutral-400"
                    placeholder="개인 경험 문서에 대해 질문하세요"
                    rows={1}
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                  />
                  <button
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-700 text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
                    disabled={!question.trim() || isAnswering}
                    title="전송"
                    type="submit"
                  >
                    <Icon className="h-4 w-4" name="send" />
                  </button>
                </div>
                <div className="mt-2 text-center text-xs text-neutral-400">
                  제공된 문서에 포함된 내용만 답변합니다.
                </div>
              </form>
            </section>

            {sourcePanelOpen && activeSources.length > 0 && (
              <SourcePanel
                sources={activeSources}
                onClose={() => setSourcePanelOpen(false)}
              />
            )}
          </div>
        )}
      </section>
    </main>
  );
}

function SidebarButton({
  active,
  collapsed,
  icon,
  label,
  meta,
  onClick,
}: {
  active: boolean;
  collapsed: boolean;
  icon: ReactNode;
  label: string;
  meta?: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
        active
          ? "bg-emerald-50 text-emerald-900"
          : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
      }`}
      title={label}
      type="button"
      onClick={onClick}
    >
      <span className="shrink-0">{icon}</span>
      {!collapsed && (
        <>
          <span className="flex-1 text-left">{label}</span>
          {meta && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500">
              {meta}
            </span>
          )}
        </>
      )}
    </button>
  );
}

function EmptyChat({
  onAsk,
  onOpenDocuments,
}: {
  onAsk: (prompt: string) => void;
  onOpenDocuments: () => void;
}) {
  const suggestions = [
    "나의 강점을 근거를 들어 설명하세요",
    "실패 경험에 참고할 만한 자료를 찾아줘",
    "협업 경험 중 자기소개서에 쓸 수 있는 부분을 정리해줘",
  ];

  return (
    <div className="flex min-h-full items-center justify-center">
      <div className="w-full max-w-3xl px-4 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-lg bg-emerald-50">
          <CareerLogMark />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">
          경험 기록에서 답변 근거를 찾으세요
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-neutral-500">
          CareerLog는 업로드한 개인 경험 PDF에서 면접과 자기소개서 문항에
          활용할 수 있는 근거, 요약, 출처 페이지를 찾아줍니다.
        </p>
        <div className="mx-auto mt-8 grid max-w-2xl gap-3">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              className="rounded-lg border border-neutral-200 bg-white px-4 py-3 text-left text-sm font-medium text-neutral-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
              type="button"
              onClick={() => onAsk(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
        <button
          className="mt-5 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
          type="button"
          onClick={onOpenDocuments}
        >
          PDF 업로드하기
        </button>
      </div>
    </div>
  );
}

function MessageBlock({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-2xl rounded-lg bg-emerald-700 px-4 py-3 text-sm leading-6 text-white">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <article className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50">
          <CareerLogMark />
        </div>
        <div className="min-w-0 flex-1">
          <div className="whitespace-pre-wrap text-[15px] leading-7 text-neutral-800">
            {message.content}
          </div>
          {message.sources && message.sources.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                출처
              </div>
              <div className="grid gap-3">
                {message.sources.map((source) => (
                  <SourceCard
                    key={`${message.id}-${source.filename}-${source.page}`}
                    source={source}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function SourcePanel({
  onClose,
  sources,
}: {
  onClose: () => void;
  sources: Source[];
}) {
  return (
    <aside className="hidden w-[380px] shrink-0 border-l border-neutral-200 bg-white xl:block">
      <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-5">
        <div>
          <div className="font-semibold">출처</div>
          <div className="text-xs text-neutral-500">총 {sources.length}개</div>
        </div>
        <button
          className="grid h-9 w-9 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950"
          type="button"
          onClick={onClose}
        >
          <span className="text-xl leading-none">x</span>
        </button>
      </div>
      <div className="space-y-4 overflow-y-auto p-5">
        {sources.map((source, index) => (
          <div key={`${source.filename}-${source.page}-${index}`} className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-neutral-100 text-xs text-neutral-500">
                {index + 1}
              </span>
              <span className="truncate">{source.filename}</span>
            </div>
            <SourceCard source={source} />
          </div>
        ))}
      </div>
    </aside>
  );
}

function DocumentView({
  deleteError,
  deletingFilename,
  documentError,
  documentStatus,
  fileInputRef,
  isStatusLoading,
  onDelete,
  onFileChange,
  onRefresh,
  uploadError,
  uploadResult,
  uploadState,
}: {
  deleteError: string | null;
  deletingFilename: string | null;
  documentError: string | null;
  documentStatus: DocumentStatus | null;
  fileInputRef: MutableRefObject<HTMLInputElement | null>;
  isStatusLoading: boolean;
  onDelete: (filename: string) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRefresh: () => void;
  uploadError: string | null;
  uploadResult: MultiUploadResult | null;
  uploadState: UploadState;
}) {
  return (
    <section className="min-h-0 flex-1 overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <div className="text-sm font-semibold text-emerald-700">Source Collection</div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">문서 업로드</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-500">
            PDF를 업로드하면 CareerLog가 페이지별 텍스트를 chunk로 나누고
            ChromaDB에 저장합니다. 새로고침 후에도 저장된 문서 정보를 다시
            불러옵니다.
          </p>
        </div>

        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={onFileChange}
        />

        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-lg border border-neutral-200 bg-white p-5">
            <div className="flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-5 py-8 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                <Icon name="upload" />
              </div>
              <h2 className="mt-4 text-lg font-semibold">PDF 파일 추가</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                개인 경험, 프로젝트 회고, 자기소개서 소재가 담긴 PDF를 업로드하세요.
                Finder에서 여러 PDF를 한 번에 선택할 수 있습니다.
              </p>
              <button
                className="mt-5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
                disabled={uploadState === "uploading"}
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadState === "uploading" ? "업로드 중..." : "PDF 선택"}
              </button>
            </div>

            {uploadState === "success" && uploadResult && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
                <div className="font-semibold">업로드 완료</div>
                <div>
                  {uploadResult.document_count}개 문서, {uploadResult.chunk_count}개
                  chunk 생성
                </div>
                <div className="mt-3 space-y-2">
                  {uploadResult.documents.map((document) => (
                    <div
                      key={`${document.filename}-${document.chunk_count}`}
                      className="rounded-md bg-white/70 px-3 py-2"
                    >
                      <div className="font-medium">{document.filename}</div>
                      <div className="text-xs text-emerald-900">
                        {document.page_count} pages · {document.chunk_count} chunks
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {uploadState === "error" && uploadError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                {uploadError}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-neutral-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">저장된 문서</h2>
                <p className="mt-1 text-sm text-neutral-500">
                  백엔드 ChromaDB 기준으로 복원됩니다.
                </p>
              </div>
              <button
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
                type="button"
                onClick={onRefresh}
              >
                새로고침
              </button>
            </div>

            <div className="mt-5">
              {deleteError && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {deleteError}
                </div>
              )}

              {isStatusLoading ? (
                <div className="rounded-lg bg-neutral-50 p-4 text-sm text-neutral-500">
                  문서 정보를 확인하는 중...
                </div>
              ) : documentError ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {documentError}
                </div>
              ) : documentStatus?.has_documents ? (
                <div className="space-y-3">
                  {documentStatus.documents.map((document) => (
                    <article
                      key={`${document.filename}-${document.uploaded_at ?? "stored"}`}
                      className="rounded-lg border border-neutral-200 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {document.filename}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-neutral-500">
                            <span>{document.page_count} pages</span>
                            <span>{document.chunk_count} chunks</span>
                            <span>{formatDocumentDate(document.uploaded_at)}</span>
                          </div>
                        </div>
                        <button
                          className="shrink-0 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-neutral-200 disabled:text-neutral-300"
                          disabled={deletingFilename === document.filename}
                          type="button"
                          onClick={() => onDelete(document.filename)}
                        >
                          {deletingFilename === document.filename ? "삭제 중" : "삭제"}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-neutral-50 p-4 text-sm leading-6 text-neutral-500">
                  아직 저장된 문서가 없습니다. PDF를 업로드하면 이곳에 표시됩니다.
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
