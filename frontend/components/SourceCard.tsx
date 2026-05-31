import type { Source } from "../lib/types";

type SourceCardProps = {
  source: Source;
};

export function SourceCard({ source }: SourceCardProps) {
  return (
    <article className="rounded-lg border border-neutral-200 bg-white p-3">
      <div className="text-sm font-semibold text-neutral-950">
        {source.filename} p.{source.page}
      </div>
      <p className="mt-2 text-sm leading-6 text-neutral-700">{source.preview}</p>
    </article>
  );
}
