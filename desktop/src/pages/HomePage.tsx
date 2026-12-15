import { useEffect, useState } from "react";
import { VerseOfDayCard } from "@/components/VerseOfDayCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/context/AuthContext";
import * as api from "@/lib/api";
import { COMMUNITY_ENABLED } from "@/lib/config";
import {
  dismissOnboarding,
  getHomeActions,
  getLastPassage,
  HOME_ACTION_CATALOG,
  isOnboardingDismissed,
  saveHomeActions,
  type HomeActionKey,
  type LastPassage,
} from "@/lib/preferences";
import * as repo from "@/lib/repo";
import { cacheChurchName, getCachedChurchName } from "@/lib/offline/appCache";
import type { RecentNotebookNote } from "@/lib/repo";
import type { AppTab } from "@/lib/nav";
import { Icon } from "@/components/ui/Icon";
import { parseAllowedSections } from "@/lib/nav";
import type {
  BibleTarget,
  ChurchEvent,
  Favorite,
  FeedAnnouncement,
  HighlightItem,
} from "@/lib/types";

type Props = {
  onOpenBible: (target: BibleTarget) => void;
  onOpenBibleTool: (mode: "search" | "dictionary") => void;
  onNavigate: (tab: AppTab) => void;
  onOpenNote: (notebookId: number, noteId: number) => void;
};

const HOME_ACTION_SECTIONS: Partial<Record<HomeActionKey, string>> = {
  read: "reading",
  search: "search",
  universalSearch: "search",
  note: "notebook",
  community: "feed",
  stats: "statistics",
  activity: "activity",
  downloads: "reading",
  image: "reading",
  dictionary: "dictionary",
};

export function HomePage({
  onOpenBible,
  onOpenBibleTool,
  onNavigate,
  onOpenNote,
}: Props) {
  const { user } = useAuth();
  const allowedSections = parseAllowedSections(user?.allowedSections);
  const allows = (section: string) =>
    user?.role === "admin" ||
    !allowedSections ||
    allowedSections.includes(section);
  const [churchName, setChurchName] = useState(getCachedChurchName);
  const [lastPassage, setLastPassage] = useState<LastPassage | null>(
    getLastPassage,
  );
  const [notes, setNotes] = useState<RecentNotebookNote[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [events, setEvents] = useState<ChurchEvent[]>([]);
  const [announcements, setAnnouncements] = useState<FeedAnnouncement[]>([]);
  const [counts, setCounts] = useState({
    notebooks: 0,
    favorites: 0,
    highlights: 0,
    devotionals: 0,
  });
  const [actions, setActions] = useState<HomeActionKey[]>(getHomeActions);
  const [verseImageRequest, setVerseImageRequest] = useState(0);
  const [customizing, setCustomizing] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !isOnboardingDismissed(),
  );

  useEffect(() => {
    setLastPassage(getLastPassage());
    Promise.allSettled([
      api.getChurchSettings().then(({ settings }) => {
        const name = settings.church_name || "BibliaAPP";
        setChurchName(name);
        cacheChurchName(name);
      }),
      repo.repoListRecentNotebookNotes(6).then((r) => setNotes(r.notes)),
      repo.repoListFavorites().then((r) => {
        const sorted = [...r.favorites].sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
        setFavorites(sorted.slice(0, 6));
        setCounts((c) => ({ ...c, favorites: sorted.length }));
      }),
      repo.repoListRecentHighlights(6).then((r) => {
        setHighlights(r.highlights);
      }),
      repo
        .repoListRecentHighlights(Number.MAX_SAFE_INTEGER)
        .then((r) =>
          setCounts((c) => ({ ...c, highlights: r.highlights.length })),
        ),
      api
        .listDevotionals()
        .then((r) =>
          setCounts((c) => ({ ...c, devotionals: r.devotionals.length })),
        ),
      repo
        .repoListNotebooks()
        .then((r) =>
          setCounts((c) => ({ ...c, notebooks: r.notebooks.length })),
        ),
      api
        .listChurchEvents()
        .then((r) =>
          setEvents(
            r.events
              .filter(
                (event) => new Date(event.start_time).getTime() >= Date.now(),
              )
              .slice(0, 6),
          ),
        ),
      api
        .getFeedAnnouncements()
        .then((r) => setAnnouncements(r.announcements.slice(0, 6))),
    ]);
  }, []);

  const firstName = user?.name?.split(" ")[0] ?? "hermano";
  const availableActions = HOME_ACTION_CATALOG.filter((item) => {
    const section = HOME_ACTION_SECTIONS[item.key];
    if (item.key === "community" && !COMMUNITY_ENABLED) return false;
    return !section || allows(section);
  });

  function runAction(key: HomeActionKey) {
    if (key === "read") {
      if (lastPassage)
        onOpenBible({
          bibleId: lastPassage.bibleId,
          bookId: lastPassage.bookId,
          chapter: lastPassage.chapter,
        });
      else onNavigate("bible");
    } else if (key === "search") onOpenBibleTool("search");
    else if (key === "universalSearch") onNavigate("search");
    else if (key === "note") onNavigate("notes");
    else if (key === "downloads") onNavigate("downloads");
    else if (key === "dictionary") onOpenBibleTool("dictionary");
    else if (key === "image") setVerseImageRequest((current) => current + 1);
    else if (key === "stats") onNavigate("statistics");
    else if (key === "activity") onNavigate("activity");
    else if (key === "community") onNavigate("feed");
  }

  return (
    <div className="desktop-page home-page space-y-8 p-5 sm:p-6 lg:p-9">
      <header className="home-heading">
        <div>
          <p className="home-eyebrow">
            {new Date().toLocaleDateString("es", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1>Un momento para la Palabra</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Hola, {firstName}. Bienvenido a tu espacio de lectura en{" "}
            {churchName}.
          </p>
        </div>
        {allows("reading") && (
          <Button
            variant="outline"
            onClick={() => onNavigate("bible")}
            className="gap-2"
          >
            <Icon name="bible" size={17} />
            Abrir la Biblia
          </Button>
        )}
      </header>
      <div className="home-reading-grid">
        <section className="reading-resume">
          <span className="reading-bookmark" aria-hidden="true">
            <Icon name="bookmark" size={20} />
          </span>
          <p className="home-eyebrow">
            {lastPassage ? "Donde te quedaste" : "Tu lectura de hoy"}
          </p>
          <div className="my-6">
            <h2 className="font-serif text-4xl font-medium tracking-tight">
              {lastPassage
                ? `${lastPassage.bookName} ${lastPassage.chapter}`
                : "Abre un nuevo capítulo"}
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {lastPassage
                ? `Continúa tu lectura en ${lastPassage.bibleAbbr}. Hay algo nuevo por descubrir en cada pasaje.`
                : "Encuentra un momento de calma. Lee, escucha y guarda lo que habla a tu corazón."}
            </p>
          </div>
          {allows("reading") && (
            <Button
              onClick={() => runAction("read")}
              className="gap-6 self-start"
            >
              {lastPassage ? "Continuar lectura" : "Comenzar a leer"}
              <Icon name="arrow-right" size={17} />
            </Button>
          )}
          <dl className="home-reading-stats">
            {[
              {
                value: counts.notebooks,
                label: "Libretas",
                tab: "notes" as AppTab,
                section: "notebook",
              },
              {
                value: counts.highlights,
                label: "Subrayados",
                tab: "highlights" as AppTab,
                section: "highlights",
              },
              {
                value: counts.favorites,
                label: "Favoritos",
                tab: "profile" as AppTab,
                section: "favorites",
              },
              {
                value: counts.devotionals,
                label: "Devocionales",
                tab: "notes" as AppTab,
                section: "devotionals",
              },
            ]
              .filter((item) => allows(item.section))
              .map((item) => (
                <div key={item.label}>
                  <dt className="text-[11px] text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd>
                    <button
                      className="mt-1 text-2xl font-medium tabular-nums hover:text-primary"
                      aria-label={`${item.value} ${item.label}`}
                      onClick={() => onNavigate(item.tab)}
                    >
                      {item.value}
                    </button>
                  </dd>
                </div>
              ))}
          </dl>
        </section>
        <VerseOfDayCard
          onReadInBible={onOpenBible}
          imageRequest={verseImageRequest}
        />
      </div>
      {showOnboarding && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-5 py-4">
          <Icon name="book" className="text-primary" size={20} />
          <p className="min-w-48 flex-1 text-sm text-muted-foreground">
            <b className="font-medium text-foreground">
              Haz de este espacio tuyo.
            </b>{" "}
            Lee un capítulo, guarda un versículo y escribe tu primera reflexión.
          </p>
          <button
            aria-label="Cerrar bienvenida"
            className="icon-button"
            onClick={() => {
              dismissOnboarding();
              setShowOnboarding(false);
            }}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      )}

      {/* 2. ACCIONES RÁPIDAS */}
      <HomeSection
        title="Acciones rápidas"
        action="Personalizar →"
        onAction={() => setCustomizing(true)}
      >
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {actions.map((key) => {
            const item = availableActions.find((entry) => entry.key === key);
            return item ? (
              <button
                key={key}
                onClick={() => runAction(key)}
                className="home-shortcut"
              >
                <span className="inline-flex shrink-0 rounded-lg bg-primary/8 p-2.5 text-primary">
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm font-medium text-foreground">
                    {item.title}
                  </b>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {item.description}
                  </span>
                </span>
                <Icon
                  name="chevron-right"
                  size={16}
                  className="text-muted-foreground"
                />
              </button>
            ) : null;
          })}
        </div>
      </HomeSection>

      {/* 3. RECENT NOTES */}
      {allows("notebook") && notes.length ? (
        <HomeSection
          title="Notas recientes"
          action="Ver todas las libretas →"
          onAction={() => onNavigate("notes")}
        >
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {notes.map((note) => (
              <Card
                key={note.id}
                className="hover:border-primary/40 hover:shadow-md transition-all p-4 cursor-pointer"
              >
                <button
                  className="w-full text-left space-y-1.5"
                  onClick={() => onOpenNote(note.notebookId, note.id)}
                >
                  <b className="block truncate text-sm font-bold text-foreground">
                    {note.title || "Sin título"}
                  </b>
                  <span className="inline-block text-xs font-semibold text-primary/90">
                    {note.notebookName}
                  </span>
                  <p className="line-clamp-3 text-xs text-muted-foreground leading-relaxed">
                    {plain(note.content)}
                  </p>
                </button>
              </Card>
            ))}
          </div>
        </HomeSection>
      ) : null}

      {/* 4. SAVED VERSES (FAVORITES) */}
      {allows("favorites") && favorites.length ? (
        <HomeSection
          title="Versículos guardados"
          action="Ver todos →"
          onAction={() => onNavigate("profile")}
        >
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {favorites.map((item) => (
              <Card
                key={item.id}
                className="hover:border-primary/40 hover:shadow-md transition-all p-4 border-border/80"
              >
                <button
                  className="w-full text-left space-y-1.5"
                  onClick={() =>
                    onOpenBible({
                      bibleId: item.bible_id,
                      bookId: item.book_id,
                      chapter: item.chapter,
                    })
                  }
                >
                  <b className="text-xs font-bold text-primary block">
                    {item.book_name} {item.chapter}:{item.verse}
                  </b>
                  <p className="line-clamp-4 text-xs text-foreground/90 italic">
                    «{item.verse_text || "Abrir pasaje guardado"}»
                  </p>
                </button>
              </Card>
            ))}
          </div>
        </HomeSection>
      ) : null}

      {/* 5. RECENT HIGHLIGHTS */}
      {allows("highlights") && highlights.length ? (
        <HomeSection
          title="Subrayados recientes"
          action="Ver todos →"
          onAction={() => onNavigate("highlights")}
        >
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {highlights.map((item) => (
              <Card
                key={item.id}
                className="p-4 transition-all hover:shadow-md"
                style={{
                  borderLeft: `4px solid ${highlightColor(item.color)}`,
                }}
              >
                <button
                  className="w-full text-left space-y-1.5"
                  onClick={() =>
                    onOpenBible({
                      bibleId: item.bible_id,
                      bookId: item.book_id,
                      chapter: item.chapter,
                    })
                  }
                >
                  <b className="text-xs font-bold text-primary block">
                    {item.book_name} {item.chapter}:{item.verse}
                  </b>
                  <p className="line-clamp-3 text-xs text-foreground/90">
                    {item.text}
                  </p>
                </button>
              </Card>
            ))}
          </div>
        </HomeSection>
      ) : null}

      {/* 6. ANNOUNCEMENTS & EVENTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {announcements.length ? (
          <HomeSection title="Anuncios oficiales">
            <div className="space-y-3">
              {announcements.map((item) => (
                <Card
                  key={item.id}
                  className="border-amber-500/25 bg-amber-500/[0.04] p-4"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Anuncio · {item.user_name}
                  </span>
                  <p className="mt-1 text-xs text-foreground leading-relaxed">
                    {item.content}
                  </p>
                </Card>
              ))}
            </div>
          </HomeSection>
        ) : null}

        {allows("calendar") && events.length ? (
          <HomeSection
            title="Próximos eventos"
            action="Ver calendario →"
            onAction={() => onNavigate("events")}
          >
            <div className="space-y-3">
              {events.map((event) => (
                <Card
                  key={`${event.source}-${event.id}`}
                  className="cursor-pointer hover:bg-accent/40 p-4 transition-colors"
                  onClick={() => onNavigate("events")}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                        {event.category || event.source}
                      </span>
                      <b className="mt-0.5 block text-sm text-foreground">
                        {event.title}
                      </b>
                    </div>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                      {new Date(event.start_time).toLocaleString("es", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          </HomeSection>
        ) : null}
      </div>

      {/* Customizing Modal */}
      {customizing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <Card className="max-h-[85vh] w-full max-w-xl overflow-auto p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-border pb-3">
              <h2 className="text-lg font-bold text-foreground">
                Personalizar accesos rápidos
              </h2>
              <button
                onClick={() => setCustomizing(false)}
                className="text-muted-foreground hover:text-foreground text-lg p-1"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Selecciona qué accesos deseas ver en la pantalla de inicio:
            </p>
            <div className="space-y-2">
              {availableActions.map((entry) => {
                const active = actions.includes(entry.key);
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? actions.filter((k) => k !== entry.key)
                        : [...actions, entry.key];
                      setActions(next);
                      saveHomeActions(next);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon name={entry.icon} size={18} />
                      <div>
                        <b className="text-xs text-foreground block">
                          {entry.title}
                        </b>
                        <span className="text-[11px] text-muted-foreground">
                          {entry.description}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-bold">
                      {active ? "✓" : "+"}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={() => setCustomizing(false)}>
                Listo
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function HomeSection({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        {action && onAction ? (
          <button
            onClick={onAction}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {action}
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function plain(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function highlightColor(color?: string) {
  switch (color) {
    case "yellow":
      return "#FACC15";
    case "green":
      return "#34D399";
    case "blue":
      return "#38BDF8";
    case "orange":
      return "#FB923C";
    case "pink":
      return "#F472B6";
    default:
      return "var(--primary)";
  }
}
