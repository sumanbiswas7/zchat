import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Z-Chat",
  description: "Upload your docs and chat with them.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
