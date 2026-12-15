// Adaptado con npm run sync:shared; fuente: components/games/quiz-game.tsx
import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/Button"
import type { QuizId } from "@/lib/games/content"
import { useQuizGame, type OnGameComplete } from "@/lib/games/hooks"
import type { RoundContext } from "@/lib/games/round"
import { AnswerChoices, GameResultPanel, PassageButton, type OpenPassage } from "./game-ui"

export function QuizGame({ kind, onComplete, onOpen, onRestart, ...context }: RoundContext & { kind: QuizId; onComplete: OnGameComplete; onOpen: OpenPassage; onRestart: () => void }) {
  const game = useQuizGame(kind, onComplete, context)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [game.index])
  if (!game.questions.length) return <div role="alert" className="space-y-4"><p>No hay suficientes personajes distintos para esta partida. Actualiza el contenido y vuelve a intentarlo.</p><Button onClick={onRestart}>Reintentar</Button></div>
  if (game.finished) return <GameResultPanel title={`${game.correctCount} de ${game.questions.length} respuestas correctas`} score={game.score} onRestart={onRestart}>
    <p className="text-sm text-muted-foreground">Vuelve a las historias de esta partida.</p>
    <div className="divide-y divide-border">{game.questions.map((question, index) => <div key={question.pair.id} className="space-y-2 py-4">
      <p className="text-sm font-semibold">{game.answers[index] === question.answer ? "Correcta" : `Tu respuesta: ${game.answers[index]} · Respuesta correcta: ${question.answer}`}</p>
      {question.character && <p className="text-sm text-muted-foreground">Personaje propuesto: {question.character}</p>}
      <p><strong>{question.pair.left}</strong> · {question.pair.right}</p>
      <PassageButton passage={question.pair} onOpen={onOpen} />
    </div>)}</div>
  </GameResultPanel>

  const question = game.question
  const correct = game.answers[game.index] === question.answer
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"><span>Pregunta {game.index + 1} de {game.questions.length}</span><span>{game.correctCount} aciertos · {question.options.length} opciones</span></div>
    <progress aria-label="Progreso de la partida" value={game.index} max={game.questions.length} className="block h-2 w-full accent-[var(--primary)]" />
    <section className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-8">
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">{kind === "identity" ? "¿De quién habla esta historia?" : "¿Este personaje corresponde a la historia?"}</h2>
      {question.character && <p className="text-xl font-bold text-primary">{question.character}</p>}
      <p className="font-serif text-2xl leading-relaxed sm:text-3xl">{question.pair.right}</p>
      <AnswerChoices options={question.options} answer={question.answer} selected={game.answers[game.index]} answered={game.answered} onAnswer={game.answer} />
      {game.answered && <div className="space-y-4">
        <p role="status" className="font-semibold">{correct ? "¡Correcto!" : `La respuesta es «${question.answer}».`} {question.pair.left}: {question.pair.right}.</p>
        <PassageButton passage={question.pair} onOpen={onOpen} />
        <Button className="min-h-12 w-full" onClick={game.next}>{game.index === game.questions.length - 1 ? "Ver resultado" : "Siguiente pregunta"}</Button>
      </div>}
    </section>
  </div>
}
