import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareerLog",
  description: "개인 경험 PDF 기반 면접 및 자기소개서 소재 검색 도우미",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
