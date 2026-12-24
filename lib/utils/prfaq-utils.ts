import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createClient } from '@supabase/supabase-js';
import { PRFAQState } from "../types";

export default function getLLM() {
    return new ChatGoogleGenerativeAI({
        model: "gemini-2.5-flash", 
        temperature: 0.2, 
        apiKey: process.env.GEMINI_API_KEY
    });
}

// Initialize Supabase client
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export interface PRFAQResponse {
    markdown_output: string;
    response_to_user: string;
}

export interface SpaceDetails {
    details: {
        prfaqTopic?: string;
        solution?: string;
        thoughts?: string;
        problemStatement?: string;
    };
    links?: string;
}

export function formatOutput(output: PRFAQState): string {
    let prFaqStr = "";
    const generatedIntro = output.generated_intro;
    const generatedContent = output.generated_content;

    prFaqStr += `**Title:** ${generatedIntro?.Title || ''}\n\n`;
    prFaqStr += `**Subtitle:** ${generatedIntro?.Subtitle || ''}\n\n`;
    prFaqStr += `**Introduction Paragraph:** ${generatedIntro?.IntroParagraph || ''}\n\n`;
    prFaqStr += `**Problem Statement:** ${generatedIntro?.ProblemStatement || ''}\n\n`;
    prFaqStr += `**Solution:** ${generatedIntro?.Solution || ''}\n\n`;
    prFaqStr += `**Leader's Quote:** \n\n`;
    prFaqStr += `**Customer's Quote:** \n\n`;

    // Competitors section
    prFaqStr += `**Competitors:**\n`;
    if (Array.isArray(generatedIntro?.Competitors) && generatedIntro.Competitors.length > 0) {
        for (const competitor of generatedIntro.Competitors) {
            if (typeof competitor === "object" && competitor !== null) {
                prFaqStr += `- [${competitor.name || "Unknown"}]${competitor.url ? `(${competitor.url})` : ""}\n`;
            } else if (typeof competitor === "string") {
                prFaqStr += `- ${competitor}\n`;
            }
        }
    } else {
        prFaqStr += "- No competitors listed\n";
    }

    // ✅ FIXED: Access FAQs directly from state (like Python version)
    prFaqStr += `\n**Internal FAQs:**\n`;
    const internalFAQs = generatedContent?.InternalFAQs || [];
    
    internalFAQs.forEach((faq: any) => {
        if (typeof faq === 'object' && faq.Question && faq.Answer) {
            prFaqStr += `\n**Q: ${faq.Question}**\nA: ${faq.Answer}\n`;
        }
    });

    prFaqStr += `\n**External FAQs:**\n`;
    const externalFAQs = generatedContent?.ExternalFAQs || [];
    
    externalFAQs.forEach((faq: any) => {
        if (typeof faq === 'object' && faq.Question && faq.Answer) {
            prFaqStr += `\n**Q: ${faq.Question}**\nA: ${faq.Answer}\n`;
        }
    });

    return prFaqStr;
}

export async function fetchSpaceDetails(spaceid: string): Promise<SpaceDetails> {
    try {
        const { data, error } = await supabase
            .from('spaces')
            .select('details, links')
            .eq('spaceid', spaceid);

        if (error) {
            throw new Error(`Supabase API error: ${error.message}`);
        }

        if (!data || data.length === 0) {
            throw new Error(`No space found with id ${spaceid}`);
        }

        return data[0];
    } catch (error: any) {
        if (error.message.includes('No space found')) {
            throw error;
        }
        throw new Error(`Runtime error: ${error.message}`);
    }
}

export async function fetchSpaceDocuments(spaceid: string, chatid?: string): Promise<string> {
    try {
        const [spaceDocsResponse, generalDocsResponse] = await Promise.all([
            supabase
                .from('space_documents')
                .select('content')
                .eq('spaceid', spaceid),
            chatid ? supabase
                .from('general_documents')
                .select('content')
                .eq('chatid', chatid) : { data: [], error: null }
        ]);
    
        // console.log('Fetch general_documents with chatid:', chatid, '| Response:', generalDocsResponse);

        if (spaceDocsResponse.error) {
            throw new Error(`Supabase API error: ${spaceDocsResponse.error.message}`);
        }

        if (generalDocsResponse.error) {
            throw new Error(`Supabase API error: ${generalDocsResponse.error.message}`);
        }

        let mergedContent = "";

        if (spaceDocsResponse.data && spaceDocsResponse.data.length > 0) {
            mergedContent += spaceDocsResponse.data
                .map(row => row.content)
                .join('\n') + '\n';
        } else {
            console.warn('No space_documents found for spaceid:', spaceid);
        }

        if (generalDocsResponse.data && generalDocsResponse.data.length > 0) {
            mergedContent += generalDocsResponse.data
                .map(row => row.content)
                .join('\n');
        } else if (chatid) {
            console.warn('No general_documents found for chatid:', chatid);
        }

        return mergedContent.trim();
    } catch (error: any) {
        throw new Error(`Runtime error: ${error.message}`);
    }
}
