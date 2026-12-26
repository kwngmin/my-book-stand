"use client";

import { useState, type ReactNode } from "react";
import { AddBooksContext, createLink } from "./add-books";

export function AddBooksProvider({ children }: { children: ReactNode }) {
  const [link] = useState(createLink);
  return <AddBooksContext value={link}>{children}</AddBooksContext>;
}
