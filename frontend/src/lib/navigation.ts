import { useCallback, useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

/**
 * Client-side navigation helpers. Every in-app move goes through the
 * TanStack router's history, so React keeps running (no full page reload)
 * and the signed-in user, theme and cached state stay in memory.
 */

export type Go = (href: string, options?: { replace?: boolean }) => void;

/** Returns go(href) for programmatic navigation, e.g. after a form submit. */
export function useGo(): Go {
  const router = useRouter();
  return useCallback<Go>(
    (href, options) => {
      if (options?.replace) router.history.replace(href);
      else router.history.push(href);
    },
    [router],
  );
}

/**
 * Lets plain <a href="/..."> links inside the app navigate on the client.
 * Clicks that should stay native are left alone: new-tab/modifier clicks,
 * target/download links, other origins, and same-page #hash anchors.
 */
export function useClientSideLinks() {
  const router = useRouter();

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor || !anchor.hasAttribute("href")) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download") || anchor.dataset.reload !== undefined) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same-page anchors (#main, #search-hud) keep the browser's scrolling.
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;

      event.preventDefault();
      const href = url.pathname + url.search + url.hash;
      if (href !== window.location.pathname + window.location.search + window.location.hash) {
        router.history.push(href);
      }
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);
}

/** Sets the browser tab title; pages share one document now that navigation doesn't reload. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
