import { OpenAIEmbeddings } from "@langchain/openai";

export function cosineSimilarity(a: number[], b: number[]) {
    const dot = a.reduce((sum, ai, i) => sum + ai * b[i], 0)
    const normA = Math.sqrt(a.reduce((sum, ai) => sum + ai * ai, 0))
    const normB = Math.sqrt(b.reduce((sum, bi) => sum + bi * bi, 0))
    return dot / (normA * normB)
}

/**
 * Embeds text into a vector.
 * @param text The text to embed.
 * @returns The embedding vector.
 */
async function embed(text: string, embedder: OpenAIEmbeddings): Promise<number[]> {
    return await embedder.embedQuery(text);
}

/**
 * Computes cosine similarity between two texts.
 * @param a First text.
 * @param b Second text.
 * @returns Cosine similarity score.
 */
export async function embedSimilarity(a: string, b: string, embedder: OpenAIEmbeddings): Promise<number> {
    const [v1, v2] = await Promise.all([embed(a, embedder), embed(b, embedder)]);
    return cosineSimilarity(v1, v2);
}

/**
 * Picks top K documents most similar to the query.
 * @param q The query string.
 * @param docs Array of documents.
 * @param k Number of top docs to return.
 * @returns Top K docs.
 */
export async function pickTopK(q: string, docs: any[], k = 3, embedder: OpenAIEmbeddings): Promise<any[]> {
    const qVec = await embed(q, embedder);
    const scored = await Promise.all(
        docs.map(async (d) => ({
            d,
            score: cosineSimilarity(qVec, await embed(d.content ?? d.snippet ?? "", embedder)),
        }))
    );
    return scored.sort((a, b) => b.score - a.score).slice(0, k).map((s) => s.d);
}
