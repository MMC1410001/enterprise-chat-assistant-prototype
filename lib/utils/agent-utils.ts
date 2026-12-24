import { ChatOpenAI } from "@langchain/openai";
import { Message } from "ai";
import { BaseMsg } from "../types";
import { trunc, extractStringContent } from "./string-utils";

export async function summarise(text: string, MAX_SUMMARY_WORDS: number, cheapLLM: ChatOpenAI): Promise<string> {
    if (text.length < 800) return trunc(text, MAX_SUMMARY_WORDS);
    const res = await cheapLLM.invoke([
        { role: "system", content: `Summarise this finance content (≤${MAX_SUMMARY_WORDS} words):` },
        { role: "user", content: trunc(text, 3000) },
    ]);
    return extractStringContent(res.content).trim();
}

export async function compressChatHistory(
    chat: Message[],
    keepRaw = 6,
    MAX_SUMMARY_WORDS = 50,
    cheapLLM: ChatOpenAI,
): Promise<BaseMsg[]> {
    const compressed: BaseMsg[] = [];
    let assistantSeen = 0;
    for (let i = chat.length - 1; i >= 0; i--) {
        const turn = chat[i];
        if (turn.role === "assistant") assistantSeen++;
        if (assistantSeen <= keepRaw) {
            compressed.unshift({ role: turn.role as any, content: turn.content });
        } else if (turn.role === "assistant") {
            const summary = await summarise(turn.content, MAX_SUMMARY_WORDS, cheapLLM);
            compressed.unshift({
                role: "assistant",
                content: `[summary] ${summary}`,
            });
        } else {
            compressed.unshift({ role: "user", content: turn.content });
        }
    }
    return compressed;
}

export async function estimateTokens(text: string): Promise<number> {
    // Roughly matches OpenAI token count
    return Math.ceil(text.split(/\s+/).length * 1.3);
}


export function withTimeout<T>(promise: Promise<T>, ms = 12000, label = "task"): Promise<T> {
    return Promise.race<T>([
        promise,
        new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${label} timed-out after ${ms} ms`)), ms)) as Promise<T>,
    ]);
}
