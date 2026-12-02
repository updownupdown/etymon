import { useEffect, useState } from "react";

/**
 * Hash-based routes (#/roots/loqu) so deep links work on GitHub Pages
 * without server rewrites.
 */

export type Route =
  | { name: "today" }
  | { name: "explore" }
  | { name: "word"; id: string }
  | { name: "roots" }
  | { name: "root"; id: string }
  | { name: "capture" }
  | { name: "settings" };

export function parseRoute(hash: string): Route {
  const [first = "", second] = hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  switch (first) {
    case "":
    case "today":
      return { name: "today" };
    case "explore":
      return { name: "explore" };
    case "word":
      return second ? { name: "word", id: second } : { name: "explore" };
    case "roots":
      return { name: "roots" };
    case "root":
      return second ? { name: "root", id: second } : { name: "roots" };
    case "capture":
      return { name: "capture" };
    case "settings":
    case "about":
      return { name: "settings" };
    default:
      return { name: "today" };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case "word":
    case "root":
      return `#/${route.name}/${encodeURIComponent(route.id)}`;
    default:
      return `#/${route.name}`;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
