import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? (host?.includes("localhost") ? "http" : "https");
  const metadataBase = host ? new URL(`${protocol}://${host}`) : undefined;

  return {
    metadataBase,
    title: "Papermap — Citation-based research library",
    description: "인용 관계로 논문을 연결하고, 읽은 내용과 생각을 기록하는 개인 연구 라이브러리.",
    openGraph: {
      title: "Papermap",
      description: "Read · Connect · Remember",
      type: "website",
      images: [{ url: "/og-projects.png", width: 1746, height: 909, alt: "Papermap project citation graphs" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Papermap",
      description: "Read · Connect · Remember",
      images: ["/og-projects.png"],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
