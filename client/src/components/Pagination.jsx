export default function Pagination({ page, pages, onPageChange }) {
  if (!pages || pages <= 1) return null;

  const pageNumbers = [];
  for (let i = 1; i <= pages; i += 1) {
    if (i === 1 || i === pages || (i >= page - 2 && i <= page + 2)) {
      pageNumbers.push(i);
    } else if (pageNumbers[pageNumbers.length - 1] !== null) {
      pageNumbers.push(null);
    }
  }

  return (
    <nav className="mt-6 flex justify-center" aria-label="Pagination">
      <ul className="inline-flex items-center gap-1.5">
        {pageNumbers.map((p, idx) =>
          p === null ? (
            <li key={`gap-${idx}`} className="px-2 text-slate-400">
              &hellip;
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                onClick={() => onPageChange(p)}
                className={`h-9 min-w-[36px] rounded-xl px-3 text-sm font-semibold transition ${
                  p === page
                    ? "bg-med-primary text-white shadow-sm"
                    : "bg-white border border-med-border text-med-navy hover:bg-med-light"
                }`}
              >
                {p}
              </button>
            </li>
          )
        )}
      </ul>
    </nav>
  );
}
