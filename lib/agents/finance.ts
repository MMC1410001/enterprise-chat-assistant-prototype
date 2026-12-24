"use server";

import { systemPrompts } from "@/lib/constants/config";
import { financeAgentDomains, trustedDomains } from "@/lib/constants/index";
import { QdrantTool } from "@/lib/tools/qdrant-tool";
import { refineSearchQuery } from "@/lib/tools/refine-search-query";
import { WebTrustedSearchTool } from "@/lib/tools/web-search";
import { compressChatHistory, estimateTokens, summarise, withTimeout } from "@/lib/utils/agent-utils";
import { requireEnv } from "@/lib/utils/env";
import { formatRAGResults, formatSonarResults, formatWebResults } from "@/lib/utils/formatting";
import { log, time } from "@/lib/utils/logging";
import { embedSimilarity, pickTopK } from "@/lib/utils/similarity";
import { extractStringContent, trunc } from "@/lib/utils/string-utils";
import { ChatPerplexity } from "@langchain/community/chat_models/perplexity";
import { END, START, StateGraph } from "@langchain/langgraph";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { ChatXAI } from "@langchain/xai";
import { Message } from "ai";
import { BaseMsg, FinanceAgentConfig, FinanceState, QdrantOutput } from "../types";

const DEBUG: boolean = process.env.NODE_ENV !== "production" || process.env.AGENT_DEBUG === "true";
const CHEAP_MODEL = "gpt-3.5-turbo";
const PREMIUM_MODEL = "grok-3-latest";
const SEARCH_MODEL = "sonar";
const MAX_SUMMARY_WORDS = 50;
const MAX_CHAT_HISTORY_RAW = 4;
const MAX_FINANCE_TERMS = 3;
const SAFE_LEN = 400;
const LAST_N = 6;

// ---------------------------------------------------------------------------
// FINANCE KEYWORD HEURISTICS
// ---------------------------------------------------------------------------

const FINANCE_TERMS: string[] = [
    "sharpe", "alpha", "beta", "jensen", "treynor", "sortino", "irr", "xirr", "cagr", "npv", "roi", "roce", "roa", "eps", "pe", "peg", "sip", "elss", "pms", "mf", "mutual", "fund", "etf", "index", "bond", "g-sec", "tax", "gst", "nps", "pf", "pension", "loan", "emi",
    "interest", "brokerage", "stock", "stocks", "equity", "derivative", "fno", "ipo", "dividend", "yield", "ulip", "insurance", "premium", "annuities"
].sort();

/**
 * Checks if the text contains any finance-related keyword.
 * @param text The input text.
 * @returns True if a finance keyword is found.
 */
function containsFinanceKeyword(text: string): boolean {
    if (!text) return false;
    const lower = text.toLowerCase();
    return FINANCE_TERMS.some((kw) => lower.includes(kw));
}

// ---------------------------------------------------------------------------
// CLIENTS
// ---------------------------------------------------------------------------

const cfg: FinanceAgentConfig = {
    pplxApiKey: requireEnv("PERPLEXITY_API_KEY"),
    openaiApiKey: requireEnv("OPENAI_API_KEY"),
    braveApiKey: requireEnv("BRAVE_API_KEY"),
    googleApiKey: requireEnv("GEMINI_API_KEY"),
    grokApiKey: requireEnv("GROK_API_KEY"),
};

const cheapLLM = new ChatOpenAI({
    model: CHEAP_MODEL,
    apiKey: cfg.openaiApiKey,
    temperature: 0
});

class TokenCountingChatXAI extends ChatXAI {
    getNumTokens(text: string): Promise<number> {
        return estimateTokens(text);
    }
}

let premiumLLMwithoutSearch = new TokenCountingChatXAI({
    model: PREMIUM_MODEL,
    apiKey: cfg.grokApiKey,
    temperature: 0.15,
    streaming: true
});

const premiumLLM = premiumLLMwithoutSearch.withConfig({
    configurable: {
        search_parameters: {
            mode: "always",
            max_search_results: 20,
            return_citations: true
        },
    },
});

const searchLLM = new ChatPerplexity({
    model: SEARCH_MODEL,            // search Sonar model
    apiKey: process.env.PERPLEXITY_API_KEY!,
    temperature: 0.15,
    streaming: false,               // enable streaming tokens
    searchRecencyFilter: "month",   // broaden web search slightly
});
const embedder = new OpenAIEmbeddings({ apiKey: cfg.openaiApiKey, model: "text-embedding-3-small" });

const deepWebTool = new WebTrustedSearchTool();
const qdrant = new QdrantTool();

// ---------------------------------------------------------------------------
// NODES
// ---------------------------------------------------------------------------

const categorise = async (s: FinanceState): Promise<FinanceState> =>
    time("Categorise", async () => {
        const userMsg = (s.messages.at(-1)?.content ?? "").trim();
        const allMessages = s.messages.slice(-LAST_N).map((m) => `${m.role}: ${m.content}`).join("\n");

        if (containsFinanceKeyword(userMsg)) {
            const refined = await refineSearchQuery(s.messages.slice(-LAST_N), cheapLLM)
            log("Heuristic classified as finance", refined);
            return {
                ...s,
                category: "keyword_finance",
                refinedQuery: extractStringContent(refined),
                final_answer: undefined,
            };
        }

        const typeRes = await cheapLLM.invoke([
            {
                role: "system",
                content: `
        Classify the user's message strictly as either "finance", "chitchat" or "summarise.
        Respond ONLY and ONLY with that single word.
        **Prioritize identifying the TOPIC of the user's request.** If the request relates to finance, classify it as "finance" regardless of the wording.
        Examples of summarise intents: "answer in short or one line", "give me a summary", "recap", "can you summarize the above", etc.
        Any query that does not fall into finance or summarise categories, which is simply user having a casual conversation with you would be categorised into chitchat.
        Consider conversation history, but the CURRENT user message is the most important factor.
            `,
            },
            { role: "user", content: allMessages + "\n\n### CURRENT\n" + userMsg },
        ]);

        let kind = String(typeRes.content).toLowerCase().trim().replace(/[^a-z]/g, "");
        if (kind.includes("summarise")) {
            const summary = await summariseLastAnswer(
                s.messages.map((msg, idx) => ({ ...msg, id: (msg as any).id ?? `generated-${idx}` }))
            );
            return {
                ...s,
                category: kind,
                refinedQuery: userMsg,
                final_answer: summary,
            };
        }
        if (!["finance", "chitchat"].includes(kind)) kind = "finance";

        if (kind.includes("chitchat")) {
            const chitRes = await cheapLLM.invoke([
                { role: "system", content: "You are a friendly, witty assistant who is a world class finance teaching agent that can teach anything finance related. Respond warmly in ≤50 words." },
                { role: "user", content: userMsg },
            ]);
            return {
                ...s,
                category: "chitchat",
                refinedQuery: userMsg,
                final_answer: extractStringContent(chitRes.content),
            };
        }

        const [cat, refined] = await Promise.all([
            cheapLLM.invoke([
                { role: "system", content: "Classify the finance query into broad category (tax, loans, stocks, mutual funds, insurance, etc.). Respond with the category name only. DO NOT include any additional text." },
                { role: "user", content: userMsg },
            ]),
            // ↓↓↓ Ensure last message is user role ↓↓↓
            refineSearchQuery(
                s.messages.slice(-LAST_N),
                cheapLLM
            ),
        ]);
        return {
            ...s,
            category: extractStringContent(cat.content).toLowerCase(),
            refinedQuery: extractStringContent(refined) || userMsg,
            final_answer: undefined,
        };
    });

async function summariseLastAnswer(chat: Message[]): Promise<string> {
    // Find the last assistant message
    const lastAssistantMsg = [...chat].reverse().find(m => m.role === "assistant");
    const userMsg = [...chat].reverse().find(m => m.role === "user");
    if (!lastAssistantMsg) return "I don't have anything yet to summarize.";

    const prompt = [
        {
            role: "system",
            content: `You are an expert technical summarizer.

Your job is to rewrite the following assistant response to match the **length and format** requested by the user in their query.

## Instructions:
1. Determine the user's preferred length or format (e.g., one line/sentence, short paragraph, bullet points [using \n-, DO NOT use <br>], table) from their query.
2. Rewrite the assistant's response accordingly, making it **self-contained and complete**.
3. If the format/length allows, preserve:
   - All important facts, names, numbers, technical terms and their citations.
   - Every key point, example, and nuance.
4. If the response covers multiple themes, organize it with **clear sub-headings** (if format allows).
5. **Do not omit** anything important just to make it shorter — rephrase tightly when needed.
6. Only provide the final answer that will be shown to answer, do not add extra text.

---

## User Query:
${userMsg?.content}`
        },
        {
            role: "user",
            content: lastAssistantMsg.content
        }
    ];
    const res = await premiumLLM.invoke(prompt);
    // console.log("Summary of the last answer:", res.content);
    return String(res.content).trim();
}

/**
 * Executes web search using trusted domains and summarises results.
 * @param s FinanceState
 * @returns Updated FinanceState with search_results
 */
const runWeb = async (s: FinanceState): Promise<FinanceState> =>
    time("RunWeb", async () => {
        // log("[DEBUG] runWeb node running", s);
        const q = s.refinedQuery ?? s.query;
        const lastN = s.messages.slice(-LAST_N);
        const userMsgs = lastN.filter(
            (m): m is { role: "user"; content: string } => m.role === "user"
        );
        let userMsgForDomainPick: { role: "user"; content: string }[];
        if (userMsgs.length > 0) {
            userMsgForDomainPick = [userMsgs[userMsgs.length - 1]];
        } else {
            userMsgForDomainPick = [{ role: "user", content: q }];
        }
        let contentString: string;
        try {
            const domainPickResponse = await cheapLLM.invoke([
                {
                    role: 'system',
                    content: systemPrompts.domainPickerPrompt({
                        query: q,
                        whitelisted_domain_list: trustedDomains
                    })
                },
                ...userMsgForDomainPick
            ]);
            contentString = extractStringContent(domainPickResponse.content);
        } catch (error) {
            log("Domain picker failed", error);
            contentString = '';
        }
        let selectedDomains: string[] = [];
        try {
            selectedDomains = JSON.parse(contentString.replace(/'/g, '"'));
            if (!Array.isArray(selectedDomains)) selectedDomains = [String(selectedDomains)];
            if (selectedDomains.length > MAX_FINANCE_TERMS) selectedDomains = selectedDomains.slice(0, MAX_FINANCE_TERMS);
        } catch {
            const regexMatches = contentString.match(/[a-z0-9.-]+\.[a-z]{2,}/gi);
            if (regexMatches) {
                selectedDomains = regexMatches.slice(0, MAX_FINANCE_TERMS);
            } else {
                selectedDomains = trustedDomains.slice(0, MAX_FINANCE_TERMS);
            }
        }
        let response;
        try {
            response = await deepWebTool._call(JSON.stringify({
                query: q,
                read_content: false,
                top_k: 10,
                selectedDomains
            }));
        } catch (error) {
            log("Web search failed", error);
            return { ...s, search_results: [] };
        }
        const merged = Array.isArray(response)
            ? response
            : (response as any).search_results?.search_results;
        // console.log(response?.search_results?.search_results)
        const top3 = await pickTopK(q, merged.slice(0, 6), 3, embedder);
        const summaries = await Promise.all(
            top3.map(async (d) => ({
                ...d,
                summary: await summarise(d.content ?? d.snippet ?? "", MAX_SUMMARY_WORDS, cheapLLM),
            })),
        );
        log("RunWeb: finished");
        return { ...s, search_results: summaries };
    });

/**
 * Executes RAG (Retrieval-Augmented Generation) search using Qdrant.
 * @param s FinanceState
 * @returns Updated FinanceState with rag_results
 */
const RAG_TOP_K = 5;
const RAG_TIMEOUT_MS = 20_000;
const RAG_COLLECTION = process.env.QDRRANT_FINANCE_COLLECTION_NAME ?? "FINANCE_AGENT_KB";

const runRag = async (s: FinanceState): Promise<FinanceState> =>
    time("RunRAG", async () => {
        try {
            // log("[DEBUG] runRag node running", s);
            const rag = await withTimeout(
                qdrant._call(JSON.stringify({
                    question: s.refinedQuery ?? s.query,
                    selectedDomains: financeAgentDomains,
                    topK: RAG_TOP_K,
                    collectionName: RAG_COLLECTION,
                })),
                RAG_TIMEOUT_MS,
                "Qdrant",
            ) as QdrantOutput;
            log("RunRAG: finished");
            return { ...s, rag_results: rag };
        } catch (error) {
            log("RunRAG: error", error);
            return { ...s, rag_results: { knowledge_base: [] } };
        }
    });

const runSonar = async (s: FinanceState) =>
    time("RunSonar", async () => {
        log("RunSonar: starting");
        const q = "Context refined query: " + (s.refinedQuery ?? s.query) + "User's original query" + s.query;

        const response = await searchLLM.invoke([
            { role: "system", content: "You are a world class Indian finance research agent that finds out all information necessary from the web to answer a user query with the urls in a concise but all-encompassing way. If the user's query is not about finance, respond with 'I can help you with finance related queries only'." },
            { role: "user", content: q },
        ]);
        log("RunSonar: finished");
        return { ...s, sonar_results: extractStringContent(response.content) + "\nCitations:\n" + response.additional_kwargs.citations };
    });

/**
 * Runs both web search and RAG in parallel, merging results into state.
 * @param s FinanceState
 * @returns Updated FinanceState with search_results and rag_results
 */
const runBoth = async (s: FinanceState): Promise<FinanceState> =>
    time("RunBoth", async () => {
        try {
            // log("[DEBUG] runBoth node running", s);
            const [webState, ragState, sonarState] = await Promise.all([runWeb(s), runRag(s), runSonar(s)]);

            return {
                ...s,
                search_results: webState.search_results,
                rag_results: ragState.rag_results,
                sonar_results: sonarState.sonar_results,
            };
        } catch (error) {
            log("RunBoth: error", error);
            // return { ...s, rag_results: { knowledge_base: [] }, sonar_results: "" };
            return { ...s, search_results: [], rag_results: { knowledge_base: [] }, sonar_results: "" };
        }
    });

/**
 * Generates the final answer using premium LLM, based on search and RAG results.
 * @param s FinanceState
 * @returns Updated FinanceState with final_answer
 */
const answer = async (s: FinanceState): Promise<FinanceState> =>
    time("Answer", async () => {
        try {
            if (s.final_answer) return s;

            const prunedMsgs = s.messages.map((m) => ({
                role: m.role,
                content: m.content.length > SAFE_LEN && m.role === "assistant"
                    ? trunc(m.content, SAFE_LEN) + " …[truncated]"
                    : m.content,
            }));

            const payload = `
${formatRAGResults(s.rag_results)}

${formatWebResults(s.search_results)}

${formatSonarResults(s.sonar_results)}
            `;
            // log("[Final Passed Payload]", payload)

            const res = await premiumLLM.invoke([
                {
                    role: "system",
                    content: systemPrompts.financeAgentPrompt({
                        // searchMode: s.searchMode,
                        sources: payload,
                        query: "Refined query with chat context: " + (s.refinedQuery ?? s.query) + "Original user query: " + s.query,
                    }) + `\n\n Chat Context: \n ${prunedMsgs}`
                },
                { role: "user", content: s.refinedQuery ?? s.query },
            ]);
            const final = extractStringContent(res.content);
            return { ...s, final_answer: final };
        } catch (error) {
            log("Answer: error", error);
            return { ...s, final_answer: "Sorry, I could not generate an answer due to an internal error." };
        }
    });

// GRAPH SET‑UP -------------------------------------------------------------

/**
 * Wraps a node function for timing and logging. Used in the state graph.
 * @param name The FinanceState property this node updates.
 * @param fn The async node function.
 * @returns Wrapped node function with timing and logging.
 */
function wrapNode(
    fields: (keyof FinanceState)[],
    fn: (s: FinanceState) => Promise<FinanceState>
): (s: FinanceState) => Promise<FinanceState> {
    return async (s: FinanceState): Promise<FinanceState> => {
        const t0 = Date.now();
        try {
            const out = await fn(s);
            for (const field of fields) {
                const preview = trunc(JSON.stringify(out[field] ?? "", null, 2), 350)
                    .replace(/\n/g, " ");
                log(`${String(field)} ▸ ${Date.now() - t0} ms → ${preview}${preview.length === 350 ? "…" : ""}`);
            }
            return out;
        } catch (error) {
            log(`wrapMultiNode(${fields.join(", ")}): error`, error);
            return s;
        }
    };
}

export async function createFinanceAgent(
    userQuery: string,
    chat: Message[],
) {
    const lastUser = chat.filter((m) => m.role === "user").at(-1)?.content ?? "";
    const keepContext =
        lastUser && (await embedSimilarity(lastUser, userQuery, embedder)) > 0.6;

    const compressedHistory = keepContext
        ? await compressChatHistory(chat, MAX_CHAT_HISTORY_RAW, MAX_SUMMARY_WORDS, cheapLLM)
        : [{ role: "user", content: userQuery }];

    log(
        "history compressed",
        `${chat.length} → ${compressedHistory.length} turns, ` +
        `${chat.reduce((a, t) => a + t.content.length, 0)} → ` +
        `${compressedHistory.reduce((a, t) => a + t.content.length, 0)} chars`
    );

    const init: FinanceState = {
        messages: compressedHistory as BaseMsg[],
        query: userQuery,
    };

    const graph = new StateGraph<FinanceState>({
        channels: {
            messages: { reducer: (a, b) => [...a, ...b] },
            query: { reducer: (_, r) => r },
            category: { reducer: (_, r) => r },
            refinedQuery: { reducer: (_, r) => r },
            final_answer: { reducer: (_, r) => r },
            search_results: { reducer: (_, r) => r },
            rag_results: { reducer: (_, r) => r },
            sonar_results: { reducer: (_, r) => r },
        },
    });

    graph.addNode("categorise", wrapNode(["refinedQuery", "category"], categorise));
    graph.addNode("both", wrapNode(["search_results", "rag_results", "sonar_results"], runBoth));
    graph.addNode("answer", wrapNode(["final_answer"], answer));

    //@ts-ignore
    graph.addEdge(START, "categorise");
    //@ts-ignore
    graph.addConditionalEdges("categorise", (s) => {
        if (s.category === "chitchat") return "answer";
        return "both";
    });
    //@ts-ignore
    graph.addEdge("both", "answer");
    //@ts-ignore
    graph.addEdge("answer", END);

    const agent = graph.compile();
    const result = await agent.invoke(init);

    return {
        answer: result.final_answer,
        sources: {
            search: result.search_results,
            rag: result.rag_results,
            sonar: result.sonar_results,
        },
    };
}
