"use client";

import { useEffect, useRef, useState } from "react";

import { CloseIcon, SearchIcon } from "@/components/icons";
import { SearchBox } from "./search-box";

/** The search button in the header. The "/" key opens it from anywhere. */
export function SearchDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  function open() {
    setIsOpen(true);
    dialog.current?.showModal();
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const isTyping = (event.target as HTMLElement).closest("input, textarea, select, dialog");
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isTyping) return;
      event.preventDefault();
      open();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="inline-flex min-h-11 items-center gap-2 transition-colors hover:text-crimson"
      >
        <SearchIcon />
        <span className="max-sm:sr-only">Search</span>
        <kbd
          aria-hidden
          className="rounded border border-line px-1.5 font-mono text-sm text-ink-soft max-md:hidden"
        >
          /
        </kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Search"
        onClose={() => setIsOpen(false)}
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
        className="mx-auto mt-[12vh] w-[min(42rem,calc(100vw-2rem))] overflow-visible rounded-xl bg-paper text-ink"
      >
        {isOpen && (
          <div className="relative animate-appear p-5 sm:p-7">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close search"
              className="absolute top-3 right-3 grid size-11 place-items-center"
            >
              <CloseIcon />
            </button>
            <SearchBox autoFocus onLeave={() => dialog.current?.close()} />
          </div>
        )}
      </dialog>
    </>
  );
}
