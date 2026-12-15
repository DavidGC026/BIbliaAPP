import { useEffect, useState, type ReactNode } from "react";
import { NotificationBell } from "@/components/NotificationBell";
import { SyncStatusBadge } from "@/components/SyncStatusBadge";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeMode } from "@/context/ThemeContext";
import { NAV_ITEMS, canOpenTab, type AppTab } from "@/lib/nav";
import {
  getSidebarCollapsed,
  saveSidebarCollapsed,
} from "@/lib/editorLayoutPreferences";
import {
  getOfflineDownloadSnapshot,
  subscribeOfflineDownloads,
  type OfflineDownloadTask,
} from "@/lib/offlineDownloadManager";

type Props = {
  tab: AppTab;
  onTabChange: (tab: AppTab) => void;
  churchName?: string;
  onNavigateToFeed?: () => void;
  onNavigateToGroups?: () => void;
  onNavigateToGroup?: (groupId: number, tab?: "prayers" | "events") => void;
  children: ReactNode;
};
const THEMES: [ThemeMode, string][] = [
  ["system", "Automático"],
  ["light", "Claro"],
  ["dark", "Oscuro"],
  ["sepia", "Papel sepia"],
  ["sepia-dark", "Sepia oscuro"],
  ["midnight", "Medianoche"],
  ["forest", "Bosque"],
  ["lavender", "Lavanda"],
];
const EXTRA_TITLES: Partial<Record<AppTab, string>> = {
  profile: "Mi perfil",
  statistics: "Estadísticas",
  activity: "Actividad",
  highlights: "Subrayados",
  admin: "Administración",
  legal: "Información legal",
  "public-profile": "Perfil de la comunidad",
};

export function AppLayout({
  tab,
  onTabChange,
  churchName,
  onNavigateToFeed,
  onNavigateToGroups,
  onNavigateToGroup,
  children,
}: Props) {
  const { user, isOffline, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const [collapsed, setCollapsed] = useState(getSidebarCollapsed);
  const [narrow, setNarrow] = useState(
    () => window.matchMedia("(max-width: 1050px)").matches,
  );
  const [tasks, setTasks] = useState<OfflineDownloadTask[]>(
    getOfflineDownloadSnapshot,
  );
  const compact = collapsed || narrow;
  const visibleItems = NAV_ITEMS.filter((item) => canOpenTab(item.id, user));
  const activeItem = NAV_ITEMS.find((item) => item.id === tab);
  const downloadCount = tasks.filter(
    (task) => task.status === "queued" || task.status === "running",
  ).length;
  useEffect(() => subscribeOfflineDownloads(setTasks), []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1050px)");
    const resize = () => setNarrow(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      if (
        element?.isContentEditable ||
        element?.closest("input, textarea, select")
      )
        return;
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        canOpenTab("search", user)
      ) {
        event.preventDefault();
        onTabChange("search");
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [onTabChange, user]);
  return (
    <div className="app-shell">
      <a href="#page-content" className="skip-link">
        Ir al contenido
      </a>
      <aside
        className={`app-sidebar ${compact ? "is-compact" : ""}`}
        aria-label="Menú principal"
      >
        <div className="sidebar-brand">
          <img
            src="/logo.png"
            alt=""
            className="size-10 shrink-0 rounded-xl object-cover"
          />
          {!compact && (
            <div className="min-w-0">
              <p className="text-lg font-semibold tracking-tight">BibliaAPP</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {churchName ?? "Tu espacio de lectura"}
              </p>
            </div>
          )}
        </div>
        <nav className="sidebar-nav">
          {(["Tu estudio", "Vida en comunidad"] as const).map((group) => {
            const items = visibleItems.filter((item) => item.group === group);
            if (!items.length) return null;
            return (
              <div className="nav-group" key={group}>
                {!compact && <p className="nav-group-label">{group}</p>}
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={tab === item.id ? "page" : undefined}
                    className={`sidebar-link ${tab === item.id ? "is-active" : ""}`}
                  >
                    <Icon name={item.icon} size={19} />
                    {!compact && <span className="flex-1">{item.label}</span>}
                    {item.id === "downloads" && downloadCount > 0 && (
                      <span
                        className="download-count"
                        aria-label={`${downloadCount} descargas pendientes`}
                      >
                        {downloadCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          {!compact && <SyncStatusBadge />}
          <div className="flex items-center gap-1">
            {canOpenTab("profile", user) && (
              <button
                onClick={() => onTabChange("profile")}
                aria-label="Mi perfil"
                title="Mi perfil"
                className="profile-link"
              >
                <span className="profile-initial">
                  {user?.name?.charAt(0) ?? "B"}
                </span>
                {!compact && (
                  <span className="min-w-0 text-left">
                    <b className="block truncate text-sm font-medium">
                      {user?.name}
                    </b>
                    <span className="text-[11px] text-muted-foreground">
                      Mi perfil y preferencias
                    </span>
                  </span>
                )}
              </button>
            )}
            {!compact && (
              <button
                className="icon-button"
                onClick={() => void logout()}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
              >
                <Icon name="logout" size={17} />
              </button>
            )}
          </div>
          {compact && (
            <button
              className="icon-button mx-auto"
              onClick={() => void logout()}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <Icon name="logout" size={17} />
            </button>
          )}
          {!narrow && (
            <button
              onClick={() =>
                setCollapsed((value) => {
                  saveSidebarCollapsed(!value);
                  return !value;
                })
              }
              className="sidebar-collapse"
              aria-label={compact ? "Expandir menú" : "Contraer menú"}
              aria-expanded={!compact}
            >
              <Icon
                name={compact ? "sidebar-expand" : "sidebar-collapse"}
                size={16}
              />
              {!compact && "Contraer menú"}
            </button>
          )}
        </div>
      </aside>
      <div className="app-workspace">
        <header className="workspace-bar">
          <div className="min-w-0">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {activeItem?.group ?? "Tu cuenta"}
              <span className="mx-2 opacity-50">/</span>
            </span>
            <span className="text-sm font-medium">
              {activeItem?.label ?? EXTRA_TITLES[tab] ?? "BibliaAPP"}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {isOffline && (
              <span className="flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs text-accent-foreground">
                <Icon name="offline" size={14} />
                <span className="hidden sm:inline">Sin conexión</span>
              </span>
            )}
            {canOpenTab("search", user) && (
              <button
                className="topbar-search"
                onClick={() => onTabChange("search")}
                aria-label="Buscar en la Biblia"
              >
                <Icon name="search" size={16} />
                <span className="hidden lg:inline">Buscar en la Biblia</span>
                <kbd className="hidden xl:inline">Ctrl K</kbd>
              </button>
            )}
            <label className="theme-control">
              <Icon name="sun" size={17} />
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value as ThemeMode)}
                aria-label="Apariencia"
              >
                {[
                  ...THEMES,
                  ...(user?.role === "admin"
                    ? ([
                        ["dvg", "DVG"],
                        ["ubg", "UBG"],
                      ] as [ThemeMode, string][])
                    : []),
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <NotificationBell
              collapsed
              placement="below"
              onNavigateToFeed={onNavigateToFeed}
              onNavigateToGroups={onNavigateToGroups}
              onNavigateToGroup={onNavigateToGroup}
            />
          </div>
        </header>
        <main id="page-content" tabIndex={-1} className="workspace-content">
          {children}
        </main>
      </div>
    </div>
  );
}
