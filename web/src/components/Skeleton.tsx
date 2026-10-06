/** Ghost cards while a search runs. */
export function Skeleton() {
  return (
    <div className="grid animate-pulse grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6" aria-label="Buscando cartas" role="status">
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i}>
          <div className="aspect-[63/88] rounded-[5%/3.6%] bg-placeholder" />
          <div className="mt-1.5 h-3 w-3/4 rounded bg-placeholder" />
        </div>
      ))}
    </div>
  )
}
