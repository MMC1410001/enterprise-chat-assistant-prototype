// String utilities
import { ChatOpenAI } from "@langchain/openai";

export function trunc(txt: string, n = 300): string {
    return txt.length > n ? txt.slice(0, n) + " …[truncated]" : txt;
}

export function extractStringContent(content: any): string {
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content
            .map((item) => {
                if (typeof item === "string") return item;
                if (item && typeof item.content === "string") return item.content;
                return "";
            })
            .filter(Boolean)
            .join(" ");
    }
    if (content && typeof content.content === "string") return content.content;
    return "";
}

/**
 * Remove code fences and leading/trailing whitespace
 */
function stripCodeFences(text: string): string {
    if (typeof text !== "string") {
        console.log("Expected a string in stripCodeFences, got ", typeof text);
        return "";
    }
    return text.replace(/^```(?:json)?|```$/gm, "").trim();
}

/**
 * Extract and parse the first JSON object or array from the response string.
 * If parsing fails, use GPT to repair and attempt again.
 * Always returns the parsed value or {}.
 */
export async function convertToJson(response: string): Promise<JSON> {
    const responseText = stripCodeFences(response);

    // Try to extract the first JSON object or array using regex
    const match = responseText.match(/({[\s\S]*}|\[[\s\S]*\])/m);
    const jsonStr = match ? match[1] : responseText;

    try {
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error("JSON decode error (initial):", error);
        console.log("Raw output was:\n", response);
        
        // Fallback: ask GPT to fix the JSON
        const llm = new ChatOpenAI({
            model: "gpt-4.1", // fallback to GPT model
            apiKey: process.env.OPENAI_API_KEY,
            temperature: 0
        });
        
        const prompt = `The following text was meant to be a JSON object or array, but it is not valid JSON (JSONDecodeError: ${error}). 
Please fix any formatting, syntax, or structural issues, and output only the corrected JSON (no explanations):

${jsonStr}
`;
        
        try {
            const llmResponse = await llm.invoke(prompt);
            const fixedJsonStr = stripCodeFences(llmResponse.content as string);
            
            // Try parsing again
            try {
                return JSON.parse(fixedJsonStr);
            } catch (error2) {
                console.error("JSON decode error after GPT fix:", error2);
                console.log("GPT's attempt was:\n", fixedJsonStr);
                return JSON.parse("");
            }
        } catch (llmError) {
            console.error("Error calling LLM for JSON repair:", llmError);
            return JSON.parse("");
        }
    }
}

/**
 * Synchronous version that doesn't use LLM fallback
 */
export function convertToJsonSync(response: string): any {
    const responseText = stripCodeFences(response);

    // Try to extract the first JSON object or array using regex
    const match = responseText.match(/(\{.*\}|\[.*\])/);
    const jsonStr = match ? match[1] : responseText; // fallback if not found

    try {
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error("JSON decode error:", error);
        console.log("Raw output was:\n", response);
        return {};
    }
}

export function removeLinks(text: string): string {
    const pattern = /https?:\/\S+/g;
    return text.replace(pattern, '');
}