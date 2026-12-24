"use server";

import { acmefinanceDomains } from "@/lib/constants";
import { systemPrompts } from "@/lib/constants/config";
import { QdrantTool } from "@/lib/tools/qdrant-tool";
import { refineSearchQueryWithSynonyms } from "@/lib/tools/refine-search-query";
import { compressChatHistory, withTimeout } from "@/lib/utils/agent-utils";
import { requireEnv } from "@/lib/utils/env";
import { formatRAGResults } from "@/lib/utils/formatting";
import { log, time } from "@/lib/utils/logging";
import { selectAcmefinanceDomains } from "@/lib/utils/select-domains";
import { embedSimilarity } from "@/lib/utils/similarity";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { END, START, StateGraph } from "@langchain/langgraph";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { Message } from "ai";
import { BaseMsg, FinanceAgentConfig, AcmefinanceState, QdrantOutput } from "../types";

// -------------------------
// CONFIG & LOGGING
// -------------------------

const DEBUG: boolean = process.env.NODE_ENV !== "production" || process.env.AGENT_DEBUG === "true";
const CHEAP_MODEL = "gpt-4o";
const PREMIUM_MODEL = "gemini-2.5-flash";
const MAX_SUMMARY_WORDS = 50;
const MAX_CHAT_HISTORY_RAW = 4;
const SAFE_LEN = 400;
const LAST_N = 6;

/////////////////////////////////
// -------------------------
// CLIENTS & EMBEDDING
// -------------------------

const cfg: FinanceAgentConfig = {
    pplxApiKey: requireEnv("PERPLEXITY_API_KEY"),
    openaiApiKey: requireEnv("OPENAI_API_KEY"),
    braveApiKey: requireEnv("BRAVE_API_KEY"),
    grokApiKey: requireEnv("GROK_API_KEY"),
    googleApiKey: requireEnv("GEMINI_API_KEY"),
};
const cheapLLM = new ChatOpenAI({
    model: CHEAP_MODEL,
    apiKey: cfg.openaiApiKey,
    temperature: 0
});
const premiumLLM = new ChatGoogleGenerativeAI({
    model: PREMIUM_MODEL,
    apiKey: cfg.googleApiKey,
    temperature: 0.15,
    //streaming: true,
});
const embedder = new OpenAIEmbeddings({ apiKey: cfg.openaiApiKey, model: "text-embedding-3-small" });
const qdrant = new QdrantTool();

async function isSummaryRequest(userQuery: string): Promise<boolean> {
    const res = await cheapLLM.invoke([
        {
            role: "system",
            content: `
            You are an intent classifier. The user just sent a message.
            Does the user *explicitly* ask for a summary or recap of the previous assistant response?
            Reply ONLY "summarize" if so, otherwise reply "question".

            Examples of summary intents:
            - "summarize"
            - "recap"
            - "give me a summary"
            - "can you summarize the above?"
            - "short version?"
            - "TL;DR"
            - "make it short"
            - "briefly?"
            - "just the key points"
            - "summary please"
            - "quick summary?"

            Do NOT reply "summarize" for messages like:
            - "no"
            - "ok"
            - "thank you"
            - "got it"
            - "please continue"
            - "next"
            `.trim()
        },
        { role: "user", content: userQuery }
    ]);
    const intent = String(res.content).trim().toLowerCase();
    //console.log("LLM decides if summary is requested or not:", res.content);      //////////////////////////    
    return intent === "summarize";
}

async function summariseLastAnswer(chat: Message[]): Promise<string> {
    // Find the last assistant message
    const lastAssistant = [...chat].reverse().find(m => m.role === "assistant");
    if (!lastAssistant) return "I don’t have anything yet to summarize.";

    const prompt = [
        {
            role: "system",
            content: `You are an expert technical summarizer.
        
        Your job is to rewrite the following assistant response to match the **length and format** requested by the user in their query.
        
        ## Instructions:
        1. Determine the user's preferred length or format.
        2. Rewrite the assistant's response accordingly, making it **self-contained and complete**.
        3. If the format/length allows, preserve:
           - All important facts, names, numbers, technical terms and their citations.
           - Every key point, example, and nuance.
        4. If the response covers multiple themes, organize it with **clear sub-headings** (if format allows).
        5. **Do not omit** anything important just to make it shorter — rephrase tightly when needed.
        6. Only provide the final answer that will be shown to answer, do not add extra text.
        7. Do not capture the follow-up question presented at the end of the assistant response.
              `.trim()
        },
        {
            role: "user",
            content: lastAssistant.content
        }
    ];
    const res = await cheapLLM.invoke(prompt);
    //console.log("Summary of the last answer:", res.content);
    return String(res.content).trim();
}

// -------------------------
// AGENT NODES
// -------------------------

const categorise = async (s: AcmefinanceState): Promise<AcmefinanceState> => {
    const userMsg = (s.messages.at(-1)?.content ?? "").trim();
    const allMessages = s.messages.slice(-LAST_N).map((m) => `${m.role}: ${m.content}`).join("\n");

    const typeRes = await cheapLLM.invoke([
        {
            role: "system",
            content: `
                Classify the user's message strictly as either "knowledge" (for factual, company-related, or process questions) or "chitchat" (for greetings, small talk, jokes, asking about the assistant itself, like "how can you help me", etc).
                Examples:
                - "hi" → chitchat
                - "tell me a joke" → chitchat
                - "how can you help me?" → chitchat
                - "what does this bot do?" → chitchat
                - "what is the process to open an account?" → knowledge 
                - "where is your company located?" → knowledge
                Respond ONLY with that single word.
                Consider conversation history but the biggest factor is the last user message.
            `,
        },
        { role: "user", content: allMessages + "\n\n### CURRENT\n" + userMsg },
    ]);

    //console.log("LLM category response:", typeRes.content);                          ////////////////////////////////////////


    let kind = String(typeRes.content).toLowerCase().trim().replace(/[^a-z]/g, "");
    if (!["knowledge", "chitchat"].includes(kind)) kind = "knowledge";

    if (kind === "chitchat") {
        const chitRes = await cheapLLM.invoke([
            {
                role: "system",
                content: `
              You are a helpful, knowledgeable, and friendly assistant from acmefinance.
              
              You have access to detailed information about acmefinance's services, processes, and company knowledge. 
              Your job is to answer user questions about acmefinance, explain how things work, and provide guidance on company-related topics.

              Do not hallucinate or make up information about acmefinance just for the sake of giving a response.  
              If you do not know the answer or the question is unclear, politely ask the user to rephrase or say you do not know.

              Keep responses clear, warm in ≤50 words.
              `.trim()
            },
            { role: "user", content: userMsg },
        ]);
        return {
            ...s,
            category: "chitchat",
            final_answer: String(chitRes.content).trim(),
            refinedQuery: undefined,
        };
    }

    // Only refine for "knowledge"
    const refined = await refineSearchQueryWithSynonyms(
        s.messages.slice(-LAST_N),
        cheapLLM
    );

    //console.log("Refined knowledge query :", refined);                 ///////////////////////////////////

    return {
        ...s,
        category: "knowledge",
        refinedQuery: String(refined) || userMsg,
        final_answer: undefined
    };
};

const chooseDomains = async (s: AcmefinanceState): Promise<AcmefinanceState> => {
    if (s.category === "chitchat" || s.final_answer) {
        return s;
    }
    // Call the new domain selector
    const selectedDomains = await selectAcmefinanceDomains({
        llm: cheapLLM,
        query: s.refinedQuery ?? s.query,
        acmefinanceDomains,
        promptFn: systemPrompts.chooseAcmefinanceDomainsPrompt
    });

    //console.log("Final selectedDomains", selectedDomains);              ///////////////////////////////////////

    return {
        ...s, selectedDomains: selectedDomains ?? [],
    };
};

const RAG_TOP_K = 7;
const RAG_TIMEOUT_MS = 20_000;
const RAG_COLLECTION = process.env.QDRRANT_COLLECTION_NAME ?? "LINK_TEST_KB";
const runRagAndWeb = async (s: AcmefinanceState): Promise<AcmefinanceState> =>
    time("RunRAG+Web", async () => {
        try {
            if (s.category === "chitchat" || s.final_answer) {
                return s;
            }
            const queryUsed = s.refinedQuery ?? s.query;
            //console.log("RAG/Web query used:", queryUsed);            /////////////////////////
            const qdrantInput = {
                question: queryUsed,
                selectedDomains: s.selectedDomains || [],
                topK: RAG_TOP_K,
                collectionName: RAG_COLLECTION,
            };
            //console.log("Qdrant input:", qdrantInput);

            const ragWebResult: QdrantOutput = await withTimeout(
                qdrant._call(JSON.stringify(qdrantInput)),
                RAG_TIMEOUT_MS,
                "Qdrant+Web"
            ) as QdrantOutput;
            //console.log("RAG results:", ragWebResult);            /////////////////////////
            return {
                ...s,
                rag_results: ragWebResult
            };
        } catch (error) {
            log("RunRAG+Web: error", error);
            return { ...s, rag_results: { knowledge_base: [] } };
        }
    });

const generateFollowUp = async (s: AcmefinanceState): Promise<AcmefinanceState> => {
    if (!s.final_answer || s.category !== "knowledge")
        return { ...s, follow_up: undefined };

    try {
        const ragSources = JSON.stringify(s.rag_results ?? []);
        const webSources = JSON.stringify(s.rag_results?.web_search ?? []);

        // Pass the previous follow-up question (if any) for reference
        const previousFollowUp = s.follow_up ?? "";
        //console.log("Previous follow-up question:", previousFollowUp);              /////////////////////////

        const systemPrompt = `
            You are a follow-up question generator for acmefinance.
    
            Your task is to produce **exactly one helpful follow-up question**, grounded in the provided RAG and web sources. You must follow these strict rules:
            ---
    
            ### 📌 Rules:
    
            1. **Do NOT ask about anything that was already mentioned, even partially, in the final answer.**
            - Repeating or rephrasing an already covered point is not allowed.
            - You must compare your follow-up idea to the final answer — if it appears there, discard it.
    
            2. Your follow-up **must be clearly and directly inspired by** the provided RAG and web sources.
            - If a follow-up question is not connected to any detail in the sources, it is INVALID.
            - Do NOT invent questions based on general knowledge or assumptions.
    
            3. If you **cannot find a meaningful, distinct follow-up**, output exactly:
            “Would you like to know more about this topic?”
    
            4. Your follow-up question **must** begin with one of these formats:
            - “Would you like…?”
            - “Need help…?”
            - “Curious…?”

            ---
            ### ⚠️ Phrase Rotation Rule (IMPORTANT):
            - The previous follow-up question was: "${previousFollowUp}"
            - You **must NOT** reuse the same starting phrase that was used in the previous follow-up.
            - For example, if the previous follow-up started with “Need help…?”, then you must start with either “Would you like…?” or “Curious…?” this time.
            - Repeating the same opening format twice in a row is a critical failure.
            ---
    
            ### 📌 Sources:
            **Final Answer (do NOT repeat anything from this):**
            ${s.final_answer}
    
            **RAG Sources (use to inspire follow-up if relevant and not already covered):**
            ${ragSources}
    
            **Web Sources (same rule):**
            ${webSources}
    
            Now think carefully. Identify a specific, unused idea from the RAG or web sources — and write ONE grounded follow-up question. If no such idea exists, use the fallback line instead.
            `.trim();

        const res = await cheapLLM.invoke([
            { role: "system", content: systemPrompt },
            { role: "user", content: "Generate your follow-up question now." }
        ]);
        
        //console.log("Generated follow-up question:", res.content);              ///////////////////////////////////////

        return { ...s, follow_up: String(res.content).trim() };
    } catch {
        return { ...s, follow_up: undefined };
    }
}

async function isAffirmativeLLM(userMessage: string, followUpQuestion: string): Promise<boolean> {
    const prompt = `
    You are an intent classifier for chatbots.

    The user was just asked a follow-up question:
    "${followUpQuestion}"

    Now the user replied with:
    "${userMessage}"

    Reply ONLY "yes" or "no".

    Reply "yes" if the user clearly and explicitly expresses agreement, interest, or willingness to hear the follow-up. This includes direct answers (e.g., "yes", "sure", "go ahead", "okay", "please do") AND also naturally affirmative phrases such as "I would like to know", "I would like to", "I'm interested", "I'd love to hear", "tell me", "please tell me", etc.
    If the user is instead asking to summarize, recap, or do something else, reply "no".
    Do NOT reply "yes" for: "summarize", "recap", "repeat", "summarize this", etc.

    Examples of YES:
    - "yes"
    - "sure"
    - "okay"
    - "go ahead"
    - "please do"
    - "I would like to know"
    - "I would like to"
    - "I'm interested"
    - "I'd love to hear"
    - "please tell me"
    - "tell me"
    - "yes, please"

    Examples of NO:
    - "summarize"
    - "recap"
    - "repeat"
    - "summarize this"
    - "not now"
    - "maybe later"
    - "no"

    Reply ONLY "yes" or "no".
    `.trim();

    const res = await cheapLLM.invoke([
        { role: "system", content: "You are a helpful assistant." },
        { role: "user", content: prompt },
    ]);
    const answer = String(res.content).toLowerCase().trim();
    //console.log("LLM intent classification raw response:", res.content);      //////////////////////////    
    return answer.startsWith("yes");
}

// Extract follow-up question from previous assistant message
function extractFollowUpFromAssistant(chat: Message[]): string | undefined {
    for (let i = chat.length - 1; i >= 0; i--) {
        const m = chat[i];
        if (m.role === "assistant" && m.content) {
            const match = m.content.match(/([^\n]*\?\s*)$/m);
            if (match) {
                return match[1].trim();
            }
        }
    }
    return undefined;
}

const answer = async (s: AcmefinanceState): Promise<AcmefinanceState> =>
    time("Answer", async () => {
        if (s.final_answer) return s;
        try {
            const prunedMsgs = s.messages.map((m) => ({
                role: m.role,
                content: m.content.length > SAFE_LEN && m.role === "assistant"
                    ? m.content.slice(0, SAFE_LEN) + " …[truncated]"
                    : m.content,
            }));

            const payload = `
${formatRAGResults(s.rag_results)}
            `;
            //console.log(payload)

            const res = await premiumLLM.invoke([
                {
                    role: "system",
                    content: systemPrompts.acmefinanceAgentPrompt({
                        sources: payload,
                        query: s.refinedQuery ?? s.query,
                        chatHistory: JSON.stringify(prunedMsgs),
                    })
                },
                { role: "user", content: s.refinedQuery ?? s.query },
            ]);
            const final = String(res.content);
            return { ...s, final_answer: final };
        } catch (error) {
            log("Answer: error", error);
            return { ...s, final_answer: "Sorry, I could not generate an answer due to an internal error." };
        }
    });

const directFollowUpAnswer = async (s: AcmefinanceState): Promise<AcmefinanceState> => {
    let state: AcmefinanceState = {
        ...s,
        category: "knowledge",
        messages: [...(s.messages ?? []), { role: "user", content: s.query }]
    };
    // Refine the follow-up query just like in the main pipeline
    const refined = await refineSearchQueryWithSynonyms(
        state.messages.slice(-LAST_N),
        cheapLLM
    );
    //console.log("Refined query for follow-up:", refined);                 ///////////////////////////////////
    state = { ...state, refinedQuery: String(refined) || state.query };
    ////
    state = await chooseDomains(state);
    state = await runRagAndWeb(state);
    state = await answer(state);
    state = await generateFollowUp(state);
    return state;
};

// function wrapNode
function wrapNode(
    names: (keyof AcmefinanceState)[] | keyof AcmefinanceState,
    fn: (s: AcmefinanceState) => Promise<AcmefinanceState>
): (s: AcmefinanceState) => Promise<AcmefinanceState> {
    return async (s: AcmefinanceState): Promise<AcmefinanceState> => {
        const t0 = Date.now();
        try {
            const out = await fn(s);
            if (Array.isArray(names)) {
                for (const name of names) {
                    const preview = JSON.stringify(out[name] ?? "", null, 2)
                        .slice(0, 350)
                        .replace(/\n/g, " ");
                    log(`${String(name)} ▸ ${Date.now() - t0} ms → ${preview}${preview.length === 350 ? "…" : ""}`);
                }
            } else {
                const preview = JSON.stringify(out[names] ?? "", null, 2)
                    .slice(0, 350)
                    .replace(/\n/g, " ");
                log(`${String(names)} ▸ ${Date.now() - t0} ms → ${preview}${preview.length === 350 ? "…" : ""}`);
            }
            return out;
        } catch (error) {
            log(`wrapNode(${String(names)}): error`, error);
            return s;
        }
    };
}

// -------------------------
// MAIN AGENT EXPORT
// -------------------------

export async function createacmefinanceAgent(
    userQuery: string,
    chat: Message[],
) {
    const initialUserQuery = userQuery;     ///////
    // 1. Check if previous assistant message had a follow-up
    let followUpQuestion = extractFollowUpFromAssistant(chat);
    let useFollowUp = false;

    if (followUpQuestion) {
        useFollowUp = await isAffirmativeLLM(userQuery, followUpQuestion);
        if (useFollowUp) {
            //userQuery = followUpQuestion;
            userQuery = `${initialUserQuery}. ${followUpQuestion}`;         ////////////
            //console.log("User query for follow-up:", userQuery);                 //////////////////////////     
       
            // run direct knowledge pipeline for follow-up
            const lastUser = chat.filter((m) => m.role === "user").at(-1)?.content ?? "";
            const keepContext =
                lastUser && (await embedSimilarity(lastUser, userQuery, embedder)) > 0.6;
            const compressedHistory = keepContext
                ? await compressChatHistory(chat, MAX_CHAT_HISTORY_RAW, MAX_SUMMARY_WORDS, cheapLLM)
                : [{ role: "user", content: userQuery }];
            const previousFollowUp = extractFollowUpFromAssistant(chat);
            const init: AcmefinanceState = {
                messages: compressedHistory as BaseMsg[],
                query: userQuery,
                follow_up: previousFollowUp
            };
            const finalState = await directFollowUpAnswer(init);
            return {
                answer: finalState.final_answer +
                    (finalState.follow_up ? `\n\n${finalState.follow_up}` : ""),
                followUp: finalState.follow_up,
                sources: {
                    rag: finalState.rag_results,
                    web: finalState.rag_results?.web_search ?? undefined,
                },
            };
        }
        // If not affirmative, let the pipeline handle as chitchat/knowledge as before
        // (Do NOT return a fixed message, let LLM handle chitchat)
    }

    // 2. Check if user requests a summary (STRICT classifier)
    if (await isSummaryRequest(userQuery)) {
        const summary = await summariseLastAnswer(chat);
        return { answer: summary, sources: { rag: [], web: [] } };
    }

    // 3. Prepare context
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
    const previousFollowUp = extractFollowUpFromAssistant(chat);
    const init: AcmefinanceState = {
        messages: compressedHistory as BaseMsg[],
        query: userQuery,
        follow_up: previousFollowUp,
    };

    // 4. Main agent graph
    const graph = new StateGraph<AcmefinanceState>({
        channels: {
            messages: { reducer: (a, b) => [...a, ...b] },
            query: { reducer: (_, r) => r },
            refinedQuery: { reducer: (_, r) => r },
            selectedDomains: { reducer: (_, r) => r },
            rag_results: { reducer: (_, r) => r },
            final_answer: { reducer: (_, r) => r },
            follow_up: { reducer: (_, r) => r },
            category: { reducer: (_, r) => r },
        },
    });

    graph.addNode("categorise", wrapNode(["refinedQuery", "category"], categorise));
    graph.addNode("chooseDomains", wrapNode("selectedDomains", chooseDomains));
    graph.addNode("runRagAndWeb", wrapNode("rag_results", runRagAndWeb));
    graph.addNode("answer", wrapNode("final_answer", answer));
    graph.addNode("generateFollowUp", wrapNode("follow_up", generateFollowUp));

    //@ts-ignore
    graph.addEdge(START, "categorise");
    //@ts-ignore
    graph.addConditionalEdges("categorise", (s) =>
        s.category === "chitchat" ? "answer" : "chooseDomains"
    );
    //@ts-ignore
    graph.addEdge("chooseDomains", "runRagAndWeb");
    //@ts-ignore
    graph.addEdge("runRagAndWeb", "answer");
    //@ts-ignore
    graph.addEdge("answer", "generateFollowUp");
    //@ts-ignore
    graph.addEdge("generateFollowUp", END);

    const agent = graph.compile();
    const result = await agent.invoke(init);

    return {
        answer: `${result.final_answer}

${result.category === "knowledge" && result.follow_up ? result.follow_up : ""}`,
        sources: {
            rag: result.rag_results,
            web: result.rag_results?.web_search ?? undefined,

        }
    };
}