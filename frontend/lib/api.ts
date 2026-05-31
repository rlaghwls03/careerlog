import type {
  ChatResponse,
  DeleteDocumentResult,
  DocumentStatus,
  MultiUploadResult,
  UploadResult,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

async function apiError(response: Response): Promise<Error> {
  const data = await response.json().catch(() => null);
  const detail = data?.detail;

  if (Array.isArray(detail)) {
    return new Error(detail.map((item) => item.msg).join("\n"));
  }

  if (typeof detail === "string") {
    return new Error(detail);
  }

  return new Error("요청을 처리하지 못했습니다.");
}

export async function uploadDocument(file: File): Promise<UploadResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/documents/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw await apiError(response);
  }

  return response.json();
}

export async function uploadDocuments(files: File[]): Promise<MultiUploadResult> {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const response = await fetch(`${API_BASE_URL}/api/documents/upload-many`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw await apiError(response);
  }

  return response.json();
}

export async function getDocumentStatus(): Promise<DocumentStatus> {
  const response = await fetch(`${API_BASE_URL}/api/documents/status`);

  if (!response.ok) {
    throw await apiError(response);
  }

  return response.json();
}

export async function deleteDocument(filename: string): Promise<DeleteDocumentResult> {
  const response = await fetch(
    `${API_BASE_URL}/api/documents/${encodeURIComponent(filename)}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    throw await apiError(response);
  }

  return response.json();
}

export async function askQuestion(question: string): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question }),
  });

  if (!response.ok) {
    throw await apiError(response);
  }

  return response.json();
}
