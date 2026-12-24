import { ChromaClient } from "chromadb";
import { chromaEmbeddingFunction, generateEmbedding } from "@/lib/singletons/gemini";

export const chromaClient = new ChromaClient({
    path: process.env.CHROMA_PATH,
    tenant: "acmeassist_docs",
    database: "acmeassist_docs_db",
});

export const genericChatChromaClient = new ChromaClient({
    path: "http://localhost:8082",
    tenant: "acmeassist_docs",
    database: "acmeassist_docs_db_generic",
});
export const collections = {
    genericDocs: async (chatId: string) => genericChatChromaClient.getCollection({
        name: `chat_${chatId}`,
        // @ts-ignore
        embeddingFunction: chromaEmbeddingFunction
    }),

}

export async function createCollection(collectionName: string){
    try {
        return await genericChatChromaClient.getOrCreateCollection({
            name: collectionName,
        })
    } catch (error) {
        if (error instanceof Error && error.name == 'ChromaUniqueError'){
            throw new Error(`Collection '${collectionName}' already exists.`);
        } else {
            console.error('Error creating collection:', error)
            throw error;
        }
    }
}
