import { href, useRoute, type Route } from "./router";
import { Placeholder } from "./screens/Placeholder";
import { About } from "./screens/About";

const TABS: { route: Route; label: string }[] = [
  { route: { name: "today" }, label: "Today" },
  { route: { name: "explore" }, label: "Explore" },
  { route: { name: "roots" }, label: "Roots" },
  { route: { name: "capture" }, label: "Capture" },
];

function tabFor(route: Route): Route["name"] {
  if (route.name === "word") return "explore";
  if (route.name === "root") return "roots";
  return route.name;
}

export function App() {
  const route = useRoute();
  const active = tabFor(route);
  return (
    <div className="shell">
      <header className="topbar">
        <a className="wordmark" href={href({ name: "today" })}>
          Etymon
        </a>
        <a className="topbar-link" href={href({ name: "about" })} aria-label="About and data">
          About
        </a>
      </header>
      <main className="content">
        <Screen route={route} />
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map((tab) => (
          <a
            key={tab.route.name}
            href={href(tab.route)}
            className="tab"
            aria-current={active === tab.route.name ? "page" : undefined}
          >
            {tab.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case "today":
      return (
        <Placeholder
          title="Today"
          note="Your daily review and a suggested root will appear here."
        />
      );
    case "explore":
      return (
        <Placeholder title="Explore" note="Search any word to see its parts, origins and family." />
      );
    case "word":
      return (
        <Placeholder
          title={route.id}
          note="Word page: parts, definition, how it reached English."
        />
      );
    case "roots":
      return (
        <Placeholder title="Roots" note="The root table: fill it in by learning each family." />
      );
    case "root":
      return <Placeholder title={route.id} note="Root family page." />;
    case "capture":
      return (
        <Placeholder title="Capture" note="Add a word you met while reading, with its sentence." />
      );
    case "about":
      return <About />;
  }
}
