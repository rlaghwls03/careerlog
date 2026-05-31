from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    filename: str
    page_count: int
    chunk_count: int
    message: str


class MultiUploadResponse(BaseModel):
    documents: list[UploadResponse] = Field(default_factory=list)
    document_count: int
    chunk_count: int
    message: str


class DeleteDocumentResponse(BaseModel):
    filename: str
    deleted_chunk_count: int
    deleted_file_count: int
    message: str


class DocumentSummary(BaseModel):
    filename: str
    page_count: int
    chunk_count: int
    uploaded_at: str | None = None


class DocumentStatusResponse(BaseModel):
    has_documents: bool
    document_count: int
    chunk_count: int
    filenames: list[str] = Field(default_factory=list)
    documents: list[DocumentSummary] = Field(default_factory=list)
    message: str


class Source(BaseModel):
    filename: str
    page: int
    preview: str


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1)


class ChatResponse(BaseModel):
    answer: str
    sources: list[Source] = Field(default_factory=list)
