import { Suspense, lazy, useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { AppLayout } from "@/components/AppLayout";
import { LegalAcceptanceGate } from "@/components/LegalAcceptanceGate";
import { DesktopReminders } from "@/components/DesktopReminders";
import { LoginPage } from "@/pages/LoginPage";
import { HomePage } from "@/pages/HomePage";
import { BiblePage, type BibleMode } from "@/pages/BiblePage";
import { FeedPage } from "@/pages/FeedPage";
import { GroupsPage } from "@/pages/GroupsPage";
import { NotesPage } from "@/pages/NotesPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { UniversalSearchPage } from "@/pages/UniversalSearchPage";
import { InsightsPage } from "@/pages/InsightsPage";
import { AdminUsersPage } from "@/pages/AdminUsersPage";
import { LegalPage } from "@/pages/LegalPage";
import { EventsPage } from "@/pages/EventsPage";
import { getChurchSettings } from "@/lib/api";
import { initOffline } from "@/lib/repo";
import { cacheChurchName, getCachedChurchName } from "@/lib/offline/appCache";
import { canOpenTab, type AppTab } from "@/lib/nav";
import type { BibleTarget } from "@/lib/types";
import { DownloadsPage } from "@/pages/DownloadsPage";
import { PrayersPage } from "@/pages/PrayersPage";
import { FriendsPage } from "@/pages/FriendsPage";
import { PublicProfilePage } from "@/pages/PublicProfilePage";
import { DiscipleshipPage } from "@/pages/DiscipleshipPage";
import { hydrateOfflineDownloads } from "@/lib/offlineDownloadManager";
import { isSqliteAvailable } from "@/lib/offline/db";
import { SWRConfig } from "swr";
const BibleGames = lazy(() =>
  import("@/components/games").then((module) => ({
    default: module.BibleGames,
  })),
);

type OpenGroup = {
  id: number;
  tab?: "prayers" | "events" | "activity";
};

function MainApp() {
  const { user, isLoading } = useAuth();
  const [profileUsername, setProfileUsername] = useState("");
  const [profileReturnTab, setProfileReturnTab] = useState<AppTab>("friends");
  const [tab, setTab] = useState<AppTab>("home");
  const [churchName, setChurchName] = useState(getCachedChurchName);
  const [bibleMode, setBibleMode] = useState<BibleMode>("reader");
  const [bibleTarget, setBibleTarget] = useState<BibleTarget | undefined>();
  const [openGroup, setOpenGroup] = useState<OpenGroup | null>(null);
  const [noteTarget, setNoteTarget] = useState<
    { notebookId: number; noteId: number } | undefined
  >();

  useEffect(() => {
    if (!user) return;
    initOffline()
      .then(() => {
        if (isSqliteAvailable()) return hydrateOfflineDownloads();
      })
      .catch(() => {});
    getChurchSettings()
      .then(({ settings }) => {
        const name = settings.church_name || "BibliaAPP";
        setChurchName(name);
        cacheChurchName(name);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || canOpenTab(tab, user)) return;
    if (canOpenTab("home", user)) setTab("home");
    else if (canOpenTab("profile", user)) setTab("profile");
    else setTab("legal");
  }, [tab, user]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Cargando sesión…</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  function openBible(target: BibleTarget) {
    if (!canOpenTab("bible", user)) return;
    setBibleMode("reader");
    setBibleTarget(target);
    setTab("bible");
  }

  function openProfile(username: string) {
    if (!canOpenTab("public-profile", user)) return;
    setProfileUsername(username);
    setProfileReturnTab(tab);
    setTab("public-profile");
  }

  function navigate(next: AppTab) {
    if (canOpenTab(next, user)) {
      if (next === "bible") setBibleMode("reader");
      setTab(next);
    }
  }

  function navigateToGroup(groupId: number, groupTab?: "prayers" | "events") {
    if (!canOpenTab("groups", user)) return;
    setOpenGroup({ id: groupId, tab: groupTab });
    setTab("groups");
  }

  return (
    <SWRConfig key={user.id} value={{ provider: () => new Map() }}>
      <AppLayout
        tab={tab}
        onTabChange={navigate}
        churchName={churchName}
        onNavigateToFeed={() => navigate("feed")}
        onNavigateToGroups={() => navigate("groups")}
        onNavigateToGroup={navigateToGroup}
      >
        {tab === "home" && (
          <HomePage
            onOpenBible={openBible}
            onOpenBibleTool={(mode) => {
              if (canOpenTab("bible", user)) {
                setBibleMode(mode);
                setBibleTarget(undefined);
                setTab("bible");
              }
            }}
            onNavigate={navigate}
            onOpenNote={(notebookId, noteId) => {
              setNoteTarget({ notebookId, noteId });
              navigate("notes");
            }}
          />
        )}
        {tab === "bible" && (
          <BiblePage
            initialMode={bibleMode}
            target={bibleTarget}
            onTargetConsumed={() => setBibleTarget(undefined)}
          />
        )}
        {tab === "search" && (
          <UniversalSearchPage
            onOpenBible={openBible}
            onOpenNote={(notebookId, noteId) => {
              setNoteTarget({ notebookId, noteId });
              navigate("notes");
            }}
          />
        )}
        {tab === "notes" && (
          <NotesPage
            targetNote={noteTarget}
            onTargetConsumed={() => setNoteTarget(undefined)}
            onOpenBible={openBible}
          />
        )}
        {tab === "feed" && <FeedPage onOpenProfile={openProfile} />}
        {tab === "downloads" && <DownloadsPage />}
        {tab === "prayers" && <PrayersPage />}
        {tab === "friends" && <FriendsPage onOpenProfile={openProfile} />}
        {tab === "public-profile" && (
          <PublicProfilePage
            username={profileUsername}
            onBack={() => navigate(profileReturnTab)}
          />
        )}
        {tab === "discipleship" && (
          <DiscipleshipPage onOpenProfile={openProfile} />
        )}
        {tab === "games" && (
          <div className="desktop-page p-6 lg:p-8">
            <Suspense fallback={<p role="status">Cargando juegos…</p>}>
              <BibleGames
                userId={user.id}
                isAdmin={user.role === "admin"}
                onOpenPassage={(bookId, chapter, verse, bibleId) =>
                  openBible({ bookId, chapter, verse, bibleId })
                }
              />
            </Suspense>
          </div>
        )}
        {tab === "groups" && (
          <GroupsPage
            openGroup={openGroup}
            onOpenGroupConsumed={() => setOpenGroup(null)}
          />
        )}
        {tab === "events" && <EventsPage />}
        {tab === "profile" && (
          <ProfilePage onOpenBible={openBible} onNavigate={navigate} />
        )}
        {tab === "statistics" && <InsightsPage mode="statistics" />}
        {tab === "activity" && <InsightsPage mode="activity" />}
        {tab === "highlights" && <InsightsPage mode="highlights" />}
        {tab === "admin" && <AdminUsersPage />}
        {tab === "legal" && <LegalPage />}
        <LegalAcceptanceGate />
        <DesktopReminders />
      </AppLayout>
    </SWRConfig>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <MainApp />
      </ThemeProvider>
    </AuthProvider>
  );
}
