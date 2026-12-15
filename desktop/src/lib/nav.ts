import { COMMUNITY_ENABLED } from "@/lib/config";
import type { IconName } from "@/components/ui/Icon";

export type AppTab =
  | "home"
  | "bible"
  | "search"
  | "notes"
  | "feed"
  | "groups"
  | "events"
  | "profile"
  | "statistics"
  | "activity"
  | "highlights"
  | "admin"
  | "legal"
  | "games"
  | "prayers"
  | "friends"
  | "discipleship"
  | "downloads"
  | "public-profile";

export const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: IconName;
  section: string;
  group: "Tu estudio" | "Vida en comunidad";
}[] = [
  {
    id: "home",
    label: "Inicio",
    icon: "home",
    section: "dashboard",
    group: "Tu estudio",
  },
  {
    id: "bible",
    label: "Biblia",
    icon: "bible",
    section: "reading",
    group: "Tu estudio",
  },
  {
    id: "search",
    label: "Buscar pasajes",
    icon: "search",
    section: "search",
    group: "Tu estudio",
  },
  {
    id: "notes",
    label: "Mis notas",
    icon: "notes",
    section: "notebook",
    group: "Tu estudio",
  },
  {
    id: "games",
    label: "Juegos bíblicos",
    icon: "trophy",
    section: "games",
    group: "Tu estudio",
  },
  {
    id: "downloads",
    label: "Descargas",
    icon: "download",
    section: "reading",
    group: "Tu estudio",
  },
  {
    id: "prayers",
    label: "Oración",
    icon: "heart",
    section: "prayers",
    group: "Vida en comunidad",
  },
  {
    id: "feed",
    label: "Comunidad",
    icon: "community",
    section: "feed",
    group: "Vida en comunidad",
  },
  {
    id: "friends",
    label: "Amigos",
    icon: "users",
    section: "feed",
    group: "Vida en comunidad",
  },
  {
    id: "groups",
    label: "Grupos",
    icon: "groups",
    section: "groups",
    group: "Vida en comunidad",
  },
  {
    id: "discipleship",
    label: "Discipulado",
    icon: "reading-plan",
    section: "discipleship",
    group: "Vida en comunidad",
  },
  {
    id: "events",
    label: "Calendario",
    icon: "calendar",
    section: "calendar",
    group: "Vida en comunidad",
  },
];

export const TAB_SECTIONS: Partial<Record<AppTab, string>> = {
  home: "dashboard",
  bible: "reading",
  search: "search",
  notes: "notebook",
  feed: "feed",
  groups: "groups",
  events: "calendar",
  profile: "profile",
  statistics: "statistics",
  activity: "activity",
  highlights: "highlights",
  admin: "users",
  games: "games",
  prayers: "prayers",
  friends: "feed",
  "public-profile": "feed",
  discipleship: "discipleship",
  downloads: "reading",
};

export function canOpenTab(
  tab: AppTab,
  user:
    | {
        role?: string;
        allowedSections?: string | string[] | null;
      }
    | null
    | undefined,
) {
  if (
    !COMMUNITY_ENABLED &&
    ["feed", "groups", "friends", "public-profile", "discipleship"].includes(
      tab,
    )
  )
    return false;
  if (tab === "legal" || user?.role === "admin") return true;
  const section = TAB_SECTIONS[tab];
  if (!section) return true;
  const allowed = parseAllowedSections(user?.allowedSections);
  return !allowed || allowed.includes(section);
}

export function parseAllowedSections(
  raw: string | string[] | null | undefined,
): string[] | null {
  if (raw == null) return null;
  if (Array.isArray(raw)) return raw;
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((item) => typeof item === "string")
      : null;
  } catch {
    return null;
  }
}
