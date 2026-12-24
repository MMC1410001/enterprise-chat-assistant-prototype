/**
 * @file qdrant-tool.ts
 * @description Provides the QdrantTool for querying the acmefinance knowledge base and company sites/blogs.
 * All methods are fully typed and documented for QA automation and maintainability.
 */

import { generateOpenAIEmbedding } from '@/lib/singletons/openai';
import { connection } from '@/lib/singletons/qdrant';
import { WebTrustedSearchTool } from '@/lib/tools/web-search';
import { Tool } from '@langchain/core/tools';
import { QdrantInput, QdrantOutput, BraveSearchInput, BraveSearchOutput } from './../types/index';

/**
 * Tool for querying the acmefinance knowledge base and company sites/blogs.
 */
export class QdrantTool extends Tool {
    public name = 'QdrantTool';
    public description = 'A tool for querying the acmefinance knowledge base and company sites and blogs.';

    /**
     * Constructs a QdrantTool instance.
     */
    constructor() {
        super();
    }

    /**
     * Queries Qdrant vector DB with retries and exponential backoff.
     * @param embedding - The embedding vector for search
     * @param topK - Number of top results to retrieve
     * @param collectionName - Name of the Qdrant collection
     * @param maxRetries - Maximum number of retries
     * @param baseDelay - Initial delay in ms for backoff
     * @returns Promise resolving to Qdrant search result or error object
     */
    async qdrantTool(
        embedding: number[],
        topK: number,
        collectionName: string,
        maxRetries = 3,
        baseDelay = 3000
    ): Promise<any> {
        if (!collectionName) {
            throw new Error('QDRRANT_COLLECTION_NAME is not found');
        }
        let retries = 0;
        while (retries < maxRetries) {
            try {
                const searchResult = await connection.search(collectionName, {
                    vector: embedding,
                    limit: topK,
                    with_payload: true,
                    params: { hnsw_ef: 75 } 
                });
                return searchResult;
            } catch (err: any) {
                // Log error details if available
                const details = err.response?.data || err.message;
                console.warn(
                    `Qdrant query timeout or error: ${details}. Retrying ${retries + 1}/${maxRetries}...`
                );
                retries++;
                const sleepTime = baseDelay * 2 ** (retries - 1);
                await new Promise((res) => setTimeout(res, sleepTime));
            }
        }
        return {
            error:
                'Qdrant query failed after multiple attempts due to timeout or connectivity issues.',
        };
    }

    /**
     * Calls the Qdrant knowledge base and optionally web search.
     * @param arg - JSON stringified QdrantInput
     * @param runManager - Optional run manager
     * @param parentConfig - Optional parent config
     * @returns Promise resolving to QdrantOutput
     */
    async _call(arg: string | undefined, runManager?: any, parentConfig?: any): Promise<QdrantOutput> {
        if (!arg) {
            return { knowledge_base: null };
        }
        let input: QdrantInput;
        try {
            input = JSON.parse(arg);
        } catch (err) {
            console.error('QdrantTool._call: Failed to parse input:', err);
            return { knowledge_base: null };
        }
        if (!input.question || !Array.isArray(input.selectedDomains) || !input.collectionName) {
            console.error('QdrantTool._call: Missing required input fields.');
            return { knowledge_base: null };
        }
        const { question, selectedDomains, topK = 5, collectionName } = input;
        let embedding: number[];
        try {
            embedding = await generateOpenAIEmbedding({ text: question });
        } catch (err) {
            console.error('QdrantTool._call: Failed to generate embedding:', err);
            return { knowledge_base: null };
        }
        if (!Array.isArray(embedding) || typeof embedding[0] !== 'number') {
            console.error('QdrantTool._call: Invalid embedding shape.');
            return { knowledge_base: null };
        }
        // Qdrant search (vector DB)
        let knowledgeBase: any;
        try {
            knowledgeBase = await this.qdrantTool(embedding, topK, collectionName);
        } catch (err) {
            console.error('QdrantTool._call: Qdrant search failed:', err);
            return { knowledge_base: null };
        }
        if (!Array.isArray(selectedDomains) || selectedDomains.length === 0) {
            return {
                knowledge_base: knowledgeBase,
            };
        }
        // Web search using selectedDomains (chosen by LLM or user, passed in input)
        let webResult: BraveSearchOutput | undefined = undefined;
        try {
            const webSearchResponse = await new WebTrustedSearchTool()._call(
                JSON.stringify({ query: question, read_content: true, top_k: 5, selectedDomains } as BraveSearchInput)
            );
            webResult = webSearchResponse?.search_results;
        } catch (err) {
            console.error('QdrantTool._call: Web search failed:', err);
        }
        return {
            knowledge_base: knowledgeBase,
            ...(webResult ? { web_search: webResult } : {}),
        };
    }
}


// const instanceOfQdrantTool = new QdrantTool()
// const response = await instanceOfQdrantTool._call({question:'What is P2P Lending', topK:5, selectedDomains:["acmefinance.co.in"], collectionName: '1F_KB_BASE_PF'});
// console.log('Qdrant Tool Response:', response);