import {
  AudioLines,
  BookmarkPlus,
  CalendarDays,
  Compass,
  LayoutGrid,
  RefreshCw,
  Settings2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DataProvider, useData } from "./data";
import { applyUpdate, useUpdateState } from "./pwa";
import { href, useRoute, type Route } from "./router";
import { Capture } from "./screens/Capture";
import { Explore } from "./screens/Explore";
import { RootPage } from "./screens/RootPage";
import { RootTable } from "./screens/RootTable";
import { Settings } from "./screens/Settings";
import { Sounds } from "./screens/Sounds";
import { Today } from "./screens/Today";
import { Word } from "./screens/Word";

const TABS: { route: Route; label: string; Icon: LucideIcon }[] = [
  { route: { name: "today" }, label: "Today", Icon: CalendarDays },
  { route: { name: "explore" }, label: "Explore", Icon: Compass },
  { route: { name: "roots" }, label: "Roots", Icon: LayoutGrid },
  { route: { name: "sounds" }, label: "Sounds", Icon: AudioLines },
  { route: { name: "capture" }, label: "Capture", Icon: BookmarkPlus },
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
          <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" width={26} height={26} />
          Etymon
        </a>
        <a
          className="icon-button"
          href={href({ name: "settings" })}
          aria-label="Settings"
          aria-current={active === "settings" ? "page" : undefined}
        >
          <Settings2 size={22} strokeWidth={1.75} />
        </a>
      </header>
      <UpdateBanner />
      <main className="content">
        <DataProvider>
          <SampleBanner />
          <Screen route={route} />
        </DataProvider>
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ route: r, label, Icon }) => (
          <a
            key={r.name}
            href={href(r)}
            className="tab"
            aria-current={active === r.name ? "page" : undefined}
          >
            <Icon size={22} strokeWidth={active === r.name ? 2.25 : 1.75} aria-hidden />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

function UpdateBanner() {
  const state = useUpdateState();
  if (state !== "ready") return null;
  return (
    <div className="update-banner" role="status">
      <span>A new version of Etymon is ready.</span>
      <button className="button small" onClick={applyUpdate}>
        <RefreshCw size={16} aria-hidden /> Reload
      </button>
    </div>
  );
}

function SampleBanner() {
  const { index } = useData();
  if (!index.bundle.sample) return null;
  return (
    <p className="sample-note">Sample data · a dozen words while the real dictionary is built</p>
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
    case "sounds":
      return <Sounds word={route.word} />;
    case "capture":
      return <Capture />;
    case "settings":
      return <Settings />;
  }
}
