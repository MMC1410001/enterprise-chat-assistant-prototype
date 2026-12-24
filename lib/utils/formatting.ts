// Formatting utilities
export function formatWebResults(results?: any[]): string {
    if (!results || results.length === 0) return "No web search results.";
    return "Web Search Results: " + results
        .map((r, i) => {
            return `(${i + 1}) [${r.title ?? "Untitled"}](${r.url ?? ""})  \nTitle: ${r.title ?? "unknown"}  \nSnippet: ${r.snippet ?? r.content}\nContent: ${r.articleContent ?? "No content"}\nURL: ${r.url}\n`;
        })
        .join("\n\n");
}

export function formatRAGResults(ragResults?: any): string {
    if (!ragResults) return "No knowledge base results.";
    const rag = ragResults.knowledge_base;
    let docs = "Knowledge Base Results: ";
    if (Array.isArray(rag)) {
        docs = docs + rag
            .map((doc: any, i: any) => {
                const content = doc.payload?.text ?? "No content available.";
                const fileName = doc.payload?.file_name ?? "No file name available.";
                return `File Name: ${fileName}:\nContent: ${content}`;
            })
            .join("\n\n");
    }
    let web = "";
    if (ragResults.web_search.search_results) {
        web = "\n\nKnowledge Base " + formatWebResults(ragResults.web_search.search_results);
    }
    if (docs.length === 0) return "No knowledge base results.";
    return docs + "\n\n" + web;
}

export function formatSonarResults(result?: string): string {
    if (!result || result.trim().length === 0) return "No sonar results available.";
    return `🔍 Sonar Results:\n${result}`;
}
