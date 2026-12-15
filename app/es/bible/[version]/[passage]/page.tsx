import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getVerses } from "@/lib/bible"
import { assertBibleAccess } from "@/lib/bible-access"
import { buildHomeReaderQuery, parseBiblePassageLink, selectPassage } from "@/lib/bible-url"

type PageProps = {
  params: Promise<{ version: string; passage: string }>
}

async function getPassage(params: PageProps["params"]) {
  const { version, passage } = await params
  return parseBiblePassageLink(`/bible/${version}/${passage}`)
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const link = await getPassage(params)
  if (!link) return { title: "BibliaAPP" }

  try {
    // La vista previa es pública, aunque la persona que abre el enlace tenga sesión.
    const anonymous = new Request("https://biblia2.dvguzman.com/")
    const bible = await assertBibleAccess(anonymous, link.bibleId, "canShare")
    const chapter = await getVerses(link.bibleId, link.bookId, link.chapter)
    const [first] = selectPassage(chapter, link.verse)
    if (!first) return { title: "BibliaAPP" }

    const ref = `${first.bookName} ${link.chapter}${link.verse ? `:${link.verse}` : ""}`
    const title = `${ref} (${bible.abbr}) — BibliaAPP`
    const description = first.text
    return { title, description, openGraph: { title, description, images: ["/logo.png"] } }
  } catch {
    return { title: "BibliaAPP" }
  }
}

export default async function DeepLinkRedirect({ params }: PageProps) {
  const link = await getPassage(params)
  redirect(link ? buildHomeReaderQuery(link) : "/")
}
