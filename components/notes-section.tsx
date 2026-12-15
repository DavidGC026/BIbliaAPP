"use client"

import { useState } from "react"
import type { NoteSelection } from "@/lib/note-drafts"
import { SegmentTabs } from "@/components/ui/segment-tabs"
import { NotebookSidebar } from "@/components/notebook-sidebar"
import { Devotionals } from "@/components/devotionals"
import { PersonalLibrary } from "@/components/personal-library"
import { PrayerRequests } from "@/components/prayer-requests"
import { ReadingPlans } from "@/components/reading-plans"


type NotesSectionTab = "libretas" | "diario" | "libros" | "planes" | "oracion"

const TABS: { key: NotesSectionTab; label: string }[] = [
  { key: "libretas", label: "Notas" },
  { key: "diario", label: "Diario" },
  { key: "libros", label: "Biblioteca" },
  { key: "planes", label: "Planes" },
  { key: "oracion", label: "Oración" },
]

interface NotesSectionProps {
  userId: number
  editingNote: NoteSelection | null
  setEditingNote: (note: NoteSelection | null) => void
  onSessionExpired: () => void
  allowedSections?: string[]
  onSelectReading?: (bookId: number, chapter: number) => void
  streakCount?: number
}

export function NotesSection({
  userId,
  editingNote,
  setEditingNote,
  onSessionExpired,
  allowedSections,
  onSelectReading = () => {},
  streakCount = 0,
}: NotesSectionProps) {
  const [section, setSection] = useState<NotesSectionTab>("libretas")
  const tabs = TABS.filter((tab) => (
    tab.key === "libretas" ||
    (tab.key === "diario" && (!allowedSections || allowedSections.includes("devotionals"))) ||
    (tab.key === "libros" && (!allowedSections || allowedSections.includes("library"))) ||
    (tab.key === "planes" && (!allowedSections || allowedSections.includes("plans"))) ||
    (tab.key === "oracion" && (!allowedSections || allowedSections.includes("prayers")))
  ))
  const activeSection = !editingNote && tabs.some((tab) => tab.key === section) ? section : "libretas"

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      {!editingNote && <SegmentTabs tabs={tabs} active={activeSection} onChange={setSection} ariaLabel="Herramientas de notas" />}

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeSection === "libretas" ? (
          <NotebookSidebar
            userId={userId}
            editingNote={editingNote}
            setEditingNote={setEditingNote}
            onSessionExpired={onSessionExpired}
            embedded
            immersiveOnMobile
          />
        ) : null}
        {activeSection === "diario" ? (
          <div className="h-full overflow-y-auto">
            <Devotionals />
          </div>
        ) : null}
        {activeSection === "libros" ? (
          <div className="h-full overflow-y-auto p-4">
            <PersonalLibrary />
          </div>
        ) : null}
        {activeSection === "planes" ? (
          <div className="h-full overflow-y-auto p-3 md:p-0">
            <ReadingPlans onSelectReading={onSelectReading} streakCount={streakCount} />
          </div>
        ) : null}
        {activeSection === "oracion" ? (
          <div className="h-full overflow-y-auto">
            <PrayerRequests />
          </div>
        ) : null}
      </div>
    </div>
  )
}
