import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SciWrite — escrita científica",
  description: "Um espaço guiado para organizar sua escrita científica.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
