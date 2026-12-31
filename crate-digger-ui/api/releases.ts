export const API_BASE_URL = "http://localhost:8000";
export const PAGE_SIZE = 10;

export interface SearchResponse {
    items: DiscogsAlbum[];
    total: number;
    page: number;
    limit: number;
}

export interface DiscogsAlbum {
    release_id: number;
    title: string;
    year: string | null;
    label: string | null;
    formats: string[];
    thumb: string | null;
}

export async function searchReleases(
    q: string,
    page: number,
    signal: AbortSignal,
): Promise<SearchResponse> {
    const response = await fetch(
        `${API_BASE_URL}/api/search?q=${encodeURIComponent(q)}&page=${page}&limit=${PAGE_SIZE}`,
        { signal },
    );
    if (!response.ok) throw new Error(`Search returned ${response.status}`);
    return response.json();
}

export async function askMcp(message: string) {
    const messages = [
        {
            role: "user",
            content: message,
        },
    ];
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ messages }),
    });
    console.log(response);
    if (!response.ok) throw new Error(`Server failed to respond, ${response.status}`);
    return response.json();
}
