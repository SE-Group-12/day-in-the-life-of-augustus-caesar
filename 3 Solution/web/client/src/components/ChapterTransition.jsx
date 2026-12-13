// The title card shown while moving between chapters.

/**
 * Render the chapter title card.
 *
 * @param {object} props
 * @param {{numeral: string, title: string, tagline: string}} props.chapter The chapter being entered.
 * @returns {import('react').JSX.Element}
 */
function ChapterTransition({ chapter }) {
  return (
    <div className="chapter-transition" role="status" aria-live="assertive">
      <div className="chapter-transition-card">
        <p className="chapter-transition-eyebrow">CHAPTER {chapter.numeral}</p>
        <h2 className="chapter-transition-title">{chapter.title}</h2>
        <span className="chapter-transition-rule" aria-hidden="true" />
        <p className="chapter-transition-tagline">{chapter.tagline}</p>
      </div>
    </div>
  )
}

export default ChapterTransition
