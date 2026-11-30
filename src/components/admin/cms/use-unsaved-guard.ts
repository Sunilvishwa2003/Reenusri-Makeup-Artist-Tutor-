"use client";

import { useEffect, type RefObject } from "react";

export function useUnsavedGuard(dirty: boolean, editor: RefObject<HTMLFormElement | null>) {
  useEffect(() => {
    if (!dirty) return;

    function preventClose(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function intercept(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      confirmNavigation(event);
    }

    function interceptSubmit(event: SubmitEvent) {
      if (event.target !== editor.current) confirmNavigation(event);
    }

    function confirmNavigation(event: Event) {
      if (!window.confirm("Continue without saving your changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", preventClose);
    document.addEventListener("click", intercept, true);
    document.addEventListener("submit", interceptSubmit, true);
    return () => {
      window.removeEventListener("beforeunload", preventClose);
      document.removeEventListener("click", intercept, true);
      document.removeEventListener("submit", interceptSubmit, true);
    };
  }, [dirty, editor]);
}
