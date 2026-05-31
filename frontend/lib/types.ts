export type UploadResult = {
  filename: string;
  page_count: number;
  chunk_count: number;
  message: string;
};

export type MultiUploadResult = {
  documents: UploadResult[];
  document_count: number;
  chunk_count: number;
  message: string;
};

export type DeleteDocumentResult = {
  filename: string;
  deleted_chunk_count: number;
  deleted_file_count: number;
  message: string;
};

export type DocumentSummary = {
  filename: string;
  page_count: number;
  chunk_count: number;
  uploaded_at: string | null;
};

export type DocumentStatus = {
  has_documents: boolean;
  document_count: number;
  chunk_count: number;
  filenames: string[];
  documents: DocumentSummary[];
  message: string;
};

export type Source = {
  filename: string;
  page: number;
  preview: string;
};

export type ChatResponse = {
  answer: string;
  sources: Source[];
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
};

export type ChatSession = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
};
