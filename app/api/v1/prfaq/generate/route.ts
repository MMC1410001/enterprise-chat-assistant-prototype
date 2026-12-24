import { createPRFAQAgent } from "@/lib/agents/prfaq";
import { PRFAQState } from "@/lib/types";
import { fetchSpaceDetails, fetchSpaceDocuments, formatOutput, PRFAQResponse } from "@/lib/utils/prfaq-utils";
import { NextRequest, NextResponse } from "next/server";

// POST function for generating PRFAQ
export interface Request {
    messages: string[];
}

export async function POST(req: NextRequest): Promise<NextResponse> {
    try {
        // Extract headers
        const xSpaceId = req.headers.get("x-space-id");
        const xThreadId = req.headers.get("x-thread-id");
        const xCommand = req.headers.get("x-command");
        const xWebSearch = req.headers.get("x-web-search") || "false";

        // Validate required headers
        if (!xSpaceId) {
            return NextResponse.json({ 
                error: "Missing x-space-id header" 
            }, { status: 400 });
        }

        // Parse request body
        const body: Request = await req.json();
        let messages = body.messages || ["Generate PR/FAQ for me"];

        // Fetch space details
        const space = await fetchSpaceDetails(xSpaceId);
        const title = space.details?.prfaqTopic || "";
        const solution = space.details?.solution || "";
        const additionalInfo = space.details?.thoughts || "";
        const problemStatement = space.details?.problemStatement || "";
        const links = space.links as string[] | string | undefined;

        let linkArrayTrimmed: string[] = [];

        if (Array.isArray(links)) {
            // links is already ["https://…", "https://…"]
            linkArrayTrimmed = links.map(link => link.trim()).filter(Boolean);
        } else if (typeof links === "string" && links.trim() !== "") {
            // links is "https://… , https://…"
            linkArrayTrimmed = links
                .split(",")
                .map(link => link.trim())
                .filter(Boolean);
        }
        // console.log(typeof links, links)

        // Fetch and merge content from space_documents
        const referenceContent = await fetchSpaceDocuments(xSpaceId, xThreadId || undefined);
        // console.log('referenceContent----------',referenceContent)

        // Prepare inputs for the PRFAQ agent using the PRFAQState interface
        const inputs: PRFAQState = {
            topic: title,
            problem: problemStatement,
            solution: solution,
            use_websearch: xWebSearch.toLowerCase() === 'true',
            additional_info: additionalInfo,
            chat_history: messages,
            web_scraping_links: linkArrayTrimmed,
            reference_doc_content: referenceContent,
            kb_content: "",
            web_scrape_content: "",
            extracted_reference_doc_content: "",
            generated_intro: {
                Title: "",
                Subtitle: "",
                IntroParagraph: "",
                ProblemStatement: "",
                Solution: "",
                Competitors: []
            },
            faq_questions: {
                internal_questions: [],
                external_questions: []
            }
        };

        // Call the PRFAQ agent
        const result = await createPRFAQAgent(inputs) as PRFAQState;

        // Format the output to markdown
        const markdown = formatOutput(result);
        const userResponse = result.generated_content?.UserResponse || "Here's the generated document for you:";

        const response: PRFAQResponse = {
            markdown_output: markdown,
            response_to_user: userResponse
        };

        return NextResponse.json(response);

    } catch (error: any) {
        console.error("Error in PRFAQ generation:", error);
        
        // Handle specific error types
        if (error.message?.includes("No space found")) {
            return NextResponse.json({ 
                error: error.message 
            }, { status: 404 });
        }
        
        if (error.message?.includes("Runtime error")) {
            return NextResponse.json({ 
                error: error.message 
            }, { status: 500 });
        }
        
        return NextResponse.json({ 
            error: `An unexpected error occurred: ${error.message}` 
        }, { status: 500 });
    }
}
