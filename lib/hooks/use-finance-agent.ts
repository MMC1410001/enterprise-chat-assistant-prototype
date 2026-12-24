import { Message } from "ai";
import { useState } from "react";
import { createFinanceAgent } from "../agents/finance";

export function useFinanceAgent() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function askFinanceAgent(query: string, messages: Message[]) {
        setLoading(true);
        setError(null);
        try {
            const res = await createFinanceAgent(query, messages)
            return res;
        } catch (e: any) {
            setError(e.message);
            return null;
        } finally {
            setLoading(false);
        }
    }

    return { askFinanceAgent, loading, error };
}