"use server"

import { collections } from "@/lib/singletons/chroma";
import { chromaEmbeddingFunction, generateEmbedding } from "@/lib/singletons/gemini";

enum IncludeEnum {
    Embeddings = "embeddings",
    Metadatas = "metadatas",
    Documents = "documents",
}

export async function retrieveChroma(currentQuestion: string, chatId: string) {
    const collection = await collections.genericDocs(chatId);

    const queryEmbedding = await chromaEmbeddingFunction(currentQuestion.split(' ').join(' ').split('\n'));

    const queryResult = await collection.query({
        queryEmbeddings: queryEmbedding,
        nResults: 1,
        include: [IncludeEnum.Embeddings, IncludeEnum.Metadatas, IncludeEnum.Documents]
    });

    // console.log(queryResult.embeddings, ' queryResult after searching chrome')

    return queryResult.documents?.[0] || "No context found";
}