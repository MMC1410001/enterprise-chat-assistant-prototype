import { acmefinanceDomains } from "@/lib/constants";
import { QdrantTool } from "@/lib/tools/qdrant-tool";
import { WebTrustedSearchTool } from "@/lib/tools/web-search";
import { BaseMsg, PRFAQState } from "@/lib/types";
import { formatRAGResults, formatWebResults } from "@/lib/utils/formatting";
import getLLM, { fetchSpaceDetails, formatOutput } from "@/lib/utils/prfaq-utils";
import { convertToJson } from "@/lib/utils/string-utils";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest): Promise<NextResponse> {
    try {
        // Extract headers
        const xSpaceId = req.headers.get("x-space-id");
        const xWebSearch = req.headers.get("x-web-search") || "false";

        if (!xSpaceId) {
            return NextResponse.json({ error: "Missing x-space-id header" }, { status: 400 });
        }

        // Parse request body
        const body = await req.json();
        const messages: string[] = body.messages || [];
        const currentPrFAQ: string = body.currentPrFAQ || "";

        // Fetch space details
        const space = await fetchSpaceDetails(xSpaceId);
        const topic = space.details?.prfaqTopic || "";
        const problemStatement = space.details?.problemStatement || "";
        const solution = space.details?.solution || "";

        // Init LLM (replace with Gemini if used)
        const llm = getLLM();

        // Step 1: Refine query prompt
        const feedback = (JSON.stringify(messages[messages.length - 1])) || "";
        
        const refinePrompt = `Based on the user feedback and the given context of topic, problem statement, and solution:
            The user provided the following feedback: "${feedback}"
            Topic: ${topic}
            Problem statement: ${problemStatement}
            Solution: ${solution}

        - Based on this feedback and the given context of topic, problem statement and solution, determine the most effective search query to put in a search engine to gather relevant and latest information user feeback query around the topic, problem or solution.
        - Create a search query that balances specificity and breadth: it should aim to gather **detailed, structured information** that can answer the user feedback precisely (for example, cost breakdowns, competitor feature tables, regional insights), while also being broad enough to capture related insights.
        - You can consider India for location-specific searches if required unless mentioned otherwise.
        - Avoid mentioning proper nouns or dates/years in the prompt, instead use words like "latest" and general key terms from the context. 
        - Prioritise Indian market context by default unless stated otherwise.
        - If the query involves costing or pricing, explicitly add "India" and "cost breakdown" or "pricing table" in the search query.
        - Return ONLY the refined search query as a string without any additional text. `;

        const refinedQueryRes = await llm.invoke(refinePrompt);
        const refinedQuery = refinedQueryRes.content;
        console.log(refinedQuery,'----------------------------refinedQuery')

        // Step 2: Fetch data
        const kb_qdrant_tool = new QdrantTool()
        const kbResponse = await kb_qdrant_tool._call(JSON.stringify({ question: refinedQuery, topK: 8, selectedDomains: acmefinanceDomains, collectionName: "1F_KB_BASE_PF" }));

        let webResponse = undefined;
        if (xWebSearch.toLowerCase() === "true") {
            const webTool = new WebTrustedSearchTool();
            const result = await webTool._call(JSON.stringify({
                query: refinedQuery,
                trust: true,
                read_content: false,
                top_k: 5,
                onef_search: false
            }));
            webResponse = result?.search_results?.search_results || "";
        }

        // Step 3: Modify PRFAQ
        const modifyPrompt = `You are an intelligent assistant tasked with modifying/updating an existing PR FAQ based on user feedback and returning it in the said JSON format.

            The PR FAQ is generated based on the following:
            - Problem statement: ${problemStatement}
            - Solution: ${solution}

            User feedback:
            "${feedback}"

            A search was carried out for the feedback with the refined query:
            "${refinedQuery}"

            The response from knowledge base search is as follows:
            ${formatRAGResults(kbResponse)}

            The response from web search is as follows:
            ${formatWebResults(webResponse)}

            Chat history for context:
            ${messages}

            Here is the existing PR FAQ in markdown format:
            ${currentPrFAQ}

            Instructions:
            - Modify the PR FAQ comprehensively based on the user feedback, ensure the PR FAQ is consistent throughout and any changes or additions are reflected throughout the prfaq.
            - Change the UserResponse field according to the user's feedback. It should be a reply to the user's message.
            - Use information from the search results, knowledge base or chat history to make the required changes or additions in the PR FAQ. Give relevant, latest and comprehensive answers from the retrieved information.
            - Ensure that any new information aligns with the problem statement and solution provided.
            - [STRICT] Whenever the user feedback requests a table, ensure that the response **must include a well-formatted markdown table.** If the retrieved information lacks a table, extract the relevant data points and **format them into a table yourself.**
            - For cost/pricing-related feedback, always assume the country context is India (unless otherwise stated) and provide costs in INR. Avoid using USD or other currencies unless specified.
            - Prioritise Indian market context by default unless the user specifies otherwise.
            - Assume any new feedback is a FAQ unless specified otherwise.
            - [STRICT] DO NOT CHANGE THE FORMATTING OR THE STRUCTURE OF THE EXISTING PR FAQ and return the entire (ALL FIELDS WITHOUT OMITTING ANY, AS THEY ARE WITH UPDATES, IF ANY), updated PR FAQ in STRICT JSON format: Use double quotes to wrap keys and values.
                generated_intro: {
                    Title: str
                    Subtitle: str
                    IntroParagraph: str
                    ProblemStatement: str
                    Solution: str
                    Competitors: list (list of dicts with name and url)
                }
                generated_content: {
                    InternalFAQs: list (list of dicts with Question and Answer)
                    ExternalFAQs: list (list of dicts with Question and Answer)
                    UserResponse: str
                }
            eg. {{
                    "generated_intro": {{
                        "Title": "Revolutionizing AI Assistants",
                        "Subtitle": "Introducing the Next-Gen AI for Business Solutions",
                        "IntroParagraph": "In today's digital age, businesses need smarter AI solutions to streamline workflows and improve efficiency. Our new AI assistant is here to revolutionize the way companies operate.",
                        "ProblemStatement": "Many businesses struggle with automating repetitive tasks, improving customer support, and handling large volumes of inquiries efficiently.",
                        "Solution": "Our AI assistant leverages cutting-edge NLP and machine learning to provide seamless automation, personalized responses, and real-time insights.",
                        "Competitors": [
                            {{
                            "name":"Amazon Rekognition", 
                            "url":"https://docs.aws.amazon.com/rekognition/"
                            }}, 
                            {{
                            "name":"Google Cloud Vision API", 
                            "url":"https://cloud.google.com/vision/docs/detecting-safe-search"
                            }}
                        ],
                    }},
                    "generated_content": {{
                        "InternalFAQs": [
                            {{
                                "Question": "How does the AI assistant integrate with existing tools?",
                                "Answer": "It seamlessly integrates with platforms like \n-Slack \n-Microsoft Teams \n-CRM systems via APIs."
                            }},
                            {{
                                "Question": "What kind of training data is required?",
                            "Answer": "The AI assistant can be **fine-tuned** with company-specific data for enhanced performance."
                            }}
                        ],
                        "ExternalFAQs": [
                            {{
                                "Question": "Is the AI assistant secure?",
                                "Answer": "Yes, we use industry-standard encryption and compliance measures to ensure data security."
                            }},
                            {{
                                "Question": "Can the AI assistant handle multiple languages?",
                                "Answer": "Absolutely! It's developed in a way that supports multiple languages and can be customized based on user needs."
                            }},
                            {{
                                "Question": "Can I use Markdown-style tables?",
                                "Answer": "| Feature         | Benefit        |\n|------------------|----------------|\n| Auto-Generate    | Saves time     |\n| LLM-Driven       | Context aware  |"
                            }},
                            {{
                                "Question": "Can I also return JSON-style tables?",
                                "Answer": [
                                    {{"Input Type": "Markdown Table", "Support": "Yes"}},
                                    {{"Input Type": "JSON Table", "Support": "Yes"}}
                                ]
                            }}
                        ],
                        "UserResponse": "Here is the generated PR/FAQ document on topic and your provided inputs. Please review and let me know if any changes are needed."
                    }}
                }}
            - Avoid vague responses like "I don't know" or "Not specified." Use the given context to derive meaningful answers or omit such points.
            - While generating the FAQs and answers, follow these stylistic and tone guidelines:
                - Use British English (e.g., "capitalise," "colour").
                - Keep language human, positive and transparent.
                - Ensure the tone is formal yet personable, clear, and consistent with brand values.
                - Avoid technical jargon unless necessary, and explain all abbreviations/acronyms.`;

        const rawResponse = await llm.invoke(modifyPrompt);
        console.log("🔍 Prompt sent to LLM:\n", modifyPrompt);
        // console.log("🔍 Raw LLM response:\n", rawResponse.content);
        const responseText = await convertToJson(rawResponse.content as string) as unknown as PRFAQState;
        // console.log("🔍 Response text:\n", responseText);

        try {
            const markdown = formatOutput(responseText);
            const userResponse = responseText.generated_content?.UserResponse || "Here's the modified document according to your request.";

            return NextResponse.json({
                markdown_output: markdown,
                response_to_user: userResponse
            });
        } catch (e: any) {
            return NextResponse.json({ error: `Failed to parse updated PRFAQ: ${e.message}` }, { status: 500 });
        }
    } catch (e: any) {
        return NextResponse.json({ error: `An unexpected error occurred: ${e.message}` }, { status: 500 });
    }
}
