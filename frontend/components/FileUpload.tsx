"use client";

import { ChangeEvent, useRef, useState } from "react";
import { uploadDocument } from "../lib/api";
import type { UploadResult } from "../lib/types";

type UploadState = "idle" | "uploading" | "success" | "error";

type FileUploadProps = {
  onUploaded: (result: UploadResult) => void;
};

export function FileUpload({ onUploaded }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [state, setState] = useState<UploadState>("idle");
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setState("error");
      setError("PDF 파일만 업로드할 수 있습니다.");
      event.target.value = "";
      return;
    }

    setState("uploading");
    setError(null);

    try {
      const uploadResult = await uploadDocument(file);
      setResult(uploadResult);
      setState("success");
      onUploaded(uploadResult);
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "업로드에 실패했습니다.");
    } finally {
      event.target.value = "";
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">PDF 업로드</h2>
        <p className="mt-1 text-sm leading-6 text-neutral-600">
          개인 경험이 담긴 PDF를 올리면 페이지와 chunk 정보를 벡터 DB에 저장합니다.
        </p>
      </div>

      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleChange}
      />

      <button
        className="w-full rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
        disabled={state === "uploading"}
        type="button"
        onClick={() => inputRef.current?.click()}
      >
        {state === "uploading" ? "업로드 중..." : "PDF 선택"}
      </button>

      {state === "idle" && (
        <div className="rounded-lg border border-dashed border-line bg-white p-4 text-sm leading-6 text-neutral-600">
          아직 업로드된 문서가 없습니다.
        </div>
      )}

      {state === "success" && result && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
          <div className="font-semibold">업로드 완료</div>
          <div>파일명: {result.filename}</div>
          <div>페이지 수: {result.page_count}</div>
          <div>생성된 chunk 수: {result.chunk_count}</div>
        </div>
      )}

      {state === "error" && error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">
          {error}
        </div>
      )}
    </section>
  );
}

