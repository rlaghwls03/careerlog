type CareerLogLogoProps = {
  collapsed?: boolean;
};

export function CareerLogMark() {
  return (
    <svg
      aria-hidden="true"
      className="h-8 w-8 shrink-0"
      fill="none"
      height="32"
      viewBox="0 0 32 32"
      width="32"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect fill="#047857" height="32" rx="8" width="32" />
      <path
        d="M9.5 10.2C9.5 9.1 10.4 8 11.7 8h8.6c1.3 0 2.2 1.1 2.2 2.2v11.6c0 1.1-.9 2.2-2.2 2.2h-8.6c-1.3 0-2.2-1.1-2.2-2.2V10.2Z"
        fill="white"
      />
      <path
        d="M13 12h6M13 16h4.8M13 20h3.2"
        stroke="#047857"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <path
        d="M20.1 7.5 21 5.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z"
        fill="#A7F3D0"
      />
    </svg>
  );
}

export function CareerLogLogo({ collapsed = false }: CareerLogLogoProps) {
  return (
    <div className="flex items-center gap-3">
      <CareerLogMark />
      {!collapsed && (
        <div>
          <div className="text-lg font-bold tracking-tight text-neutral-950">
            CareerLog
          </div>
          <div className="text-xs font-medium text-neutral-500">
            Experience RAG
          </div>
        </div>
      )}
    </div>
  );
}
