import "../../globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Editor",
  description: "Edit model",
};

export default function EditorLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      {children}
    </>
  );
}
