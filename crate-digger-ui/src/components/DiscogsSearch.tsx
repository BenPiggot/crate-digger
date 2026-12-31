import { useEffect, useState } from "react";
import { searchReleases, PAGE_SIZE, type DiscogsAlbum } from "../../api/releases";

export function DiscogsSearch() {
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState(query);
    const [results, setResults] = useState<DiscogsAlbum[]>([]);
    const [page, setPage] = useState<number>(1);
    const [total, setTotal] = useState<number>(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [retryCount, setRetryCount] = useState<number>(0);

    type Status = "idle" | "loading" | "error" | "empty" | "results";

    useEffect(() => {
        if (!debouncedQuery.length) {
            setResults([] as DiscogsAlbum[]);
            setError(null);
            setLoading(false);
            return;
        }
        const controller = new AbortController();
        async function fetchAlbums() {
            setLoading(true);
            setError(null);
            try {
                const data = await searchReleases(debouncedQuery, page, controller.signal);
                setResults(data.items);
                setTotal(data.total);
            } catch (error: any) {
                if (controller.signal.aborted) return; // if not a real error
                console.error("Error fetching search results:", error);
                setError(error.message);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        fetchAlbums();

        return () => controller.abort();
    }, [debouncedQuery, page, retryCount]);

    useEffect(() => {
        const handler = setTimeout(() => {
            setPage(1);
            setDebouncedQuery(query.trim());
        }, 300);
        return () => clearTimeout(handler);
    }, [query]);

    const status: Status = !debouncedQuery
        ? "idle"
        : loading
          ? "loading"
          : error
            ? "error"
            : results.length === 0
              ? "empty"
              : "results";

    return (
        <>
            <input
                aria-label="Search releases"
                type="text"
                placeholder="Search releases..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />
            <div className="mt-4 mb-4">
                {status === "idle" && <div>Please enter a search term in the input above</div>}
                {status === "loading" && <div>Loading...</div>}
                {status === "error" && (
                    <div role="alert">
                        <p>Error fetching results</p>
                        <button onClick={() => setRetryCount(retryCount + 1)}>Try Again</button>
                    </div>
                )}
                {status === "empty" && <div>No results for {debouncedQuery}</div>}
                {status === "results" && (
                    <>
                        <div className="mt-4 mb-4">
                            {results.map((result) => {
                                return (
                                    <div key={result.release_id}>
                                        <strong>Title: </strong>
                                        <span>{result.title}</span>
                                        <strong>Year: </strong>
                                        <span>{result.year ?? "Unknown Year"}</span>
                                        <strong>Label: </strong>
                                        <span>{result.label ?? "N/A"}</span>
                                        <strong>Formats: </strong>
                                        <span>{result.formats.join(", ")}</span>
                                    </div>
                                );
                            })}
                        </div>
                        <div>
                            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                                Prev
                            </button>
                            <button
                                disabled={page >= Math.ceil(total / PAGE_SIZE)}
                                onClick={() => setPage(page + 1)}
                            >
                                Next
                            </button>
                        </div>
                        <div>
                            Page {page} of {Math.ceil(total / PAGE_SIZE)}
                        </div>
                    </>
                )}
            </div>
        </>
    );
}
