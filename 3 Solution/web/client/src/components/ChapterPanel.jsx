import { chapters } from '../data/chapters'

// The left-hand panel: progress through the current chapter, and the list of chapters
// (open, locked, skipped or completed).

/**
 * Render the chapter panel.
 *
 * @param {object} props
 * @param {boolean} props.open Whether the panel is expanded.
 * @param {object} props.chapter The chapter being played.
 * @param {number} props.chapterIndex Its position in the chapter list.
 * @param {number[]} props.unlockedChapters Chapters the player can enter.
 * @param {number[]} props.skippedChapters Chapters closed because their favour requirement can't be met.
 * @param {number} props.furthestChapterIndex The furthest chapter reached.
 * @param {number} props.progressCount Questions asked in this chapter.
 * @param {number} props.chapterLength Questions needed to finish it.
 * @param {number} props.chapterProgress Progress as a percentage.
 * @param {boolean} props.chapterComplete Whether this chapter is finished.
 * @param {boolean} props.isFinalChapter Whether this is the last chapter.
 * @param {object|null} props.transition The chapter being moved to, during the transition.
 * @returns {import('react').JSX.Element}
 */
function ChapterPanel({
  open,
  onToggle,
  chapter,
  chapterIndex,
  unlockedChapters,
  skippedChapters,
  furthestChapterIndex,
  progressCount,
  chapterLength,
  chapterProgress,
  chapterComplete,
  isFinalChapter,
  transition,
  onGoToChapter,
}) {
  return (
    <aside
      id="chapter-select"
      data-tour="chapters"
      className={`side-panel chapter-panel ${open ? 'is-open' : ''}`}
      aria-label="Chapter selection"
    >
      <div className="panel-heading">
        <div>
          <p className="eyebrow">YOUR JOURNEY</p>
          <h2>Chapters</h2>
        </div>
        <button
          type="button"
          className="icon-toggle"
          aria-label={open ? 'Hide chapters' : 'Show chapters'}
          aria-expanded={open}
          onClick={onToggle}
        >
          {open ? '‹' : '›'}
        </button>
      </div>

      <section className={`progress-card${chapterComplete ? ' is-complete' : ''}`}>
        <div className="progress-header">
          <div>
            <p className="eyebrow">CHAPTER {chapter.numeral} PROGRESS</p>
            <p className="progress-title">{chapter.title}</p>
          </div>
          <strong className="progress-percent">{chapterProgress}%</strong>
        </div>
        <div
          className="progress-segments"
          role="progressbar"
          aria-label="Chapter progress"
          aria-valuemin={0}
          aria-valuemax={chapterLength}
          aria-valuenow={progressCount}
          aria-valuetext={`${progressCount} of ${chapterLength} questions`}
        >
          {Array.from({ length: chapterLength }, (_, index) => (
            <span
              key={index}
              className={`progress-segment${index < progressCount ? ' is-filled' : ''}${
                index === progressCount ? ' is-next' : ''
              }`}
            />
          ))}
        </div>
        <p className="progress-caption">
          {chapterComplete
            ? 'Chapter complete'
            : `${progressCount} of ${chapterLength} ${isFinalChapter ? 'final ' : ''}questions · ${
                chapterLength - progressCount
              } to go`}
        </p>
      </section>

      {open && (
        <>
          <nav className="chapter-navigation" aria-label="Chapters">
            <p className="eyebrow">THE STORY</p>
            <ol className="chapter-list">
              {chapters.map((item, index) => {
                const isCurrent = index === chapterIndex
                const isSkipped = skippedChapters.includes(index)
                const isLocked = !unlockedChapters.includes(index)
                const isDone = !isLocked && index < furthestChapterIndex
                const isInProgress = index === furthestChapterIndex && !isCurrent
                const rowClass = `chapter-link${isCurrent ? ' is-current' : ''}${isDone ? ' is-done' : ''}${
                  isLocked ? ' is-locked' : ''
                }${isSkipped ? ' is-skipped' : ''}`
                const rowContent = (
                  <>
                    <span className="chapter-number">{item.numeral}</span>
                    <span className="chapter-text">
                      <strong>{item.title}</strong>
                      <small>
                        {isSkipped
                          ? 'Closed to you: Augustus was not won over'
                          : isLocked
                            ? `Complete Chapter ${chapters[index - 1].numeral}${
                                item.minFavour ? ` with ${item.minFavour}% favour` : ''
                              }`
                            : item.tagline}
                      </small>
                    </span>
                    {isCurrent && <span className="chapter-status" aria-label="Current chapter">●</span>}
                    {isDone && !isCurrent && (
                      <span className="chapter-status is-done" aria-label="Completed">✓</span>
                    )}
                    {isInProgress && <span className="chapter-status" aria-label="In progress">○</span>}
                    {isLocked && !isSkipped && <span className="lock-icon" aria-label="Locked">⌑</span>}
                    {isSkipped && <span className="lock-icon" aria-label="Closed">✕</span>}
                  </>
                )
                return (
                  <li key={item.id}>
                    {isLocked ? (
                      <div className={rowClass} aria-disabled="true">
                        {rowContent}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={rowClass}
                        onClick={() => onGoToChapter(index)}
                        aria-current={isCurrent ? 'page' : undefined}
                        disabled={isCurrent || Boolean(transition)}
                        title={isCurrent ? undefined : `Go to Chapter ${item.numeral}`}
                      >
                        {rowContent}
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
          </nav>
          <p className="panel-footnote">Your choices shape the fate of Rome.</p>
        </>
      )}
    </aside>
  )
}

export default ChapterPanel
