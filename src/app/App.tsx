import { href, useRoute, type Route } from "./router";
import { DataProvider, useData } from "./data";
import { About } from "./screens/About";
import { Capture } from "./screens/Capture";
import { Explore } from "./screens/Explore";
import { RootPage } from "./screens/RootPage";
import { RootTable } from "./screens/RootTable";
import { Today } from "./screens/Today";
import { Word } from "./screens/Word";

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
        <DataProvider>
          <SampleBanner />
          <Screen route={route} />
        </DataProvider>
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

function SampleBanner() {
  const { index } = useData();
  if (!index.bundle.sample) return null;
  return (
    <p className="banner">
      Sample data for development: a dozen words while the real data is built.
    </p>
  );
}

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case "today":
      return <Today />;
    case "explore":
      return <Explore />;
    case "word":
      return <Word id={route.id} />;
    case "roots":
      return <RootTable />;
    case "root":
      return <RootPage id={route.id} />;
    case "capture":
      return <Capture />;
    case "about":
      return <About />;
  }
}
