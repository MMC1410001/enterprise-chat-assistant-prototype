import { QdrantTool } from "@/lib/tools/qdrant-tool";
import { ScrapeWebsiteTool } from "@/lib/tools/scrape-website";
import { WebTrustedSearchTool } from "@/lib/tools/web-search";
import { acmefinanceDomains, trustedDomains } from "../constants";
import { prfaqPrompts } from "../constants/prfaq-prompts";
// import { systemPrompts } from "../constants/config";
import { PRFAQState } from "../types";
import { formatRAGResults, formatWebResults } from "../utils/formatting";
import getLLM from "../utils/prfaq-utils";
import { selectAcmefinanceDomains, selectTrustedDomains } from "../utils/select-domains";
import { convertToJson, removeLinks } from "../utils/string-utils";

const kbRetrievalNode = async (state: PRFAQState) => {
  const llm = getLLM();
  // const { topic = "Default Topic", problem = "Default Problem", solution = "Default Solution" } = state;

  const query = `Retrieve all information about ${state.topic}. The problem is: ${state.problem}. The proposed solution is: ${state.solution}.`;
  // console.log('KB Query:', query);
  const kbQdrantTool = new QdrantTool()
  const selectedDomains = await selectAcmefinanceDomains({ llm, query, acmefinanceDomains })
  // console.log('Selected Domains:', selectedDomains)
  // console.log("Passing this to Qdrant:", JSON.stringify({ question: query, top_k: 8, selectedDomains: selectedDomains, collectionName: "1F_KB_BASE_PF" }))
  const kbContent = await kbQdrantTool._call(JSON.stringify({ question: query, top_k: 8, selectedDomains: selectedDomains, collectionName: "1F_KB_BASE_PF" }));
  const kbContentString = formatRAGResults(kbContent);
  const prompt = `Extract key info from the following knowledge base content on '${state.topic}', problem statement '${state.problem}' and solution '${state.solution}':\n${kbContentString}`;
  const extracted = await llm.invoke(prompt);

  console.log('Extracted KB Content:', extracted.content);
  return { ...state, kb_content: extracted.content };
};

const webScrapeNode = async (state: PRFAQState) => {
  const llm = getLLM();
  const webScrapingLinks = state.web_scraping_links || [];

  if (!webScrapingLinks.length) {
    return { ...state, web_scrape_content: "No web link provided" };
  }
  const scrapeWebsiteTool = new ScrapeWebsiteTool();
  let scrapeResults = "";
  for (const link of webScrapingLinks) {
    try {
      const result = removeLinks((await scrapeWebsiteTool._call(link)).content);
      scrapeResults += link + "\n\n" + result + "\n\n";
    } catch (error) {
      scrapeResults += "Error occurred during scraping";
    }
  }

  const prompt = `Extract key relevant information from the following scraped web content on '${state.topic}', problem statement '${state.problem}', solution '${state.solution}' and additional info '${state.additional_info || ""}. DO NOT MAKE UP INFORMATION, USE ONLY AND ONLY AVAIALBLE INFORMATION.':\n${scrapeResults}`;
  const extracted = await llm.invoke(prompt);

  console.log('Extracted Web Scrape Content:', extracted.content);
  return { ...state, web_scrape_content: extracted.content };
};

const extractInfoNode = async (state: PRFAQState) => {
  const llm = getLLM();
  const referenceDoc = state.reference_doc_content || "";

  const prompt = `Extract key info from the following reference document content on '${state.topic}', problem statement '${state.problem}', solution '${state.solution}' and additional info '${state.additional_info || ""}':\n${referenceDoc}`;
  const extracted = await llm.invoke(prompt);

  console.log('Extracted Reference Document Content:', extracted.content);
  return { ...state, extracted_reference_doc_content: extracted.content };
};

const generateContentNode = async (state: PRFAQState) => {
  const llm = getLLM();

  // Generate competitor search query
  const queryPrompt = `Provided you with the topic ${state.topic}, problem statement ${state.problem}, a solution ${state.solution} and additional info ${state.additional_info || ""}.
      Your task is to generate a single, concise, and keyword-rich search query that can be used by a web search tool to discover similar or competing products or services in the market.
      Return only the search query string. Do not include explanations, extra formatting, or labels.`;

  const webSearchTool = new WebTrustedSearchTool();
  const query = ((await llm.invoke(queryPrompt)).content as string);
  const selectedDomains = await selectTrustedDomains({ llm, query, freeSearch:true, trustedDomains });
  const competitorResults = await webSearchTool._call(JSON.stringify({
    query: query,
    read_content: false,
    top_k: 20,
    selectedDomains: selectedDomains
  }));

  const competitors = JSON.stringify(competitorResults.search_results) || "";

  const prompt = prfaqPrompts.contentGenerationPrompt({
    topic: state.topic,
    problem: state.problem,
    solution: state.solution,
    chatHistory: JSON.stringify(state.chat_history),
    additional_info: state.additional_info || "",
    referenceDocContent: state.extracted_reference_doc_content || "",
    webScrapeContent: state.web_scrape_content || "",
    kbContent: state.kb_content || "",
    competitorResults: JSON.stringify(competitors) || ""
  });

  const result = await llm.invoke(prompt);
  const jsonResult = await convertToJson(result.content as string);

  console.log('Generated PR/FAQ Content:', jsonResult);
  return { ...state, generated_intro: jsonResult };
};

const generateQuestionsNode = async (state: PRFAQState) => {
  const llm = getLLM();

  const prompt = prfaqPrompts.questionGenerationPrompt({
    topic: state.topic,
    problem: state.problem,
    solution: state.solution,
    chatHistory: JSON.stringify(state.chat_history),
    additional_info: state.additional_info || ""
  });
  const result = await llm.invoke(prompt);
  const jsonResult = await convertToJson(result.content as string);

  return { ...state, faq_questions: jsonResult };
};

//   const saveToolOutput = async (topic, problem, solution, results, internalCount) => {
//     const outputDir = path.join(process.cwd(), 'tool_output');

//     try {
//       await fs.mkdir(outputDir, { recursive: true });
//     } catch (error) {
//       // Directory might already exist
//     }

//     const safeTopic = topic.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
//     const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
//     const filename = `${safeTopic}_${timestamp}.txt`;
//     const filepath = path.join(outputDir, filename);

//     let content = `Topic: ${topic}\n${'='.repeat(50)}\n\n`;
//     content += `Problem Statement:\n${problem}\n${'='.repeat(50)}\n\n`;
//     content += `Solution:\n${solution}\n${'='.repeat(50)}\n\n`;

//     content += `INTERNAL QUESTIONS\n${'='.repeat(50)}\n\n`;
//     for (let i = 0; i < internalCount; i++) {
//       const result = results[i];
//       content += `Question: ${result.question}\n\n`;
//       content += `Knowledge Base Results:\n${result.kb_result}\n\n`;
//       if (result.web_result) {
//         content += `Web Search Results:\n${JSON.stringify(result.web_result)}\n`;
//       }
//       content += `${'-'.repeat(50)}\n\n`;
//     }

//     content += `EXTERNAL QUESTIONS\n${'='.repeat(50)}\n\n`;
//     for (let i = internalCount; i < results.length; i++) {
//       const result = results[i];
//       content += `Question: ${result.question}\n\n`;
//       content += `Knowledge Base Results:\n${result.kb_result}\n\n`;
//       if (result.web_result) {
//         content += `Web Search Results:\n${JSON.stringify(result.web_result)}\n`;
//       }
//       content += `${'-'.repeat(50)}\n\n`;
//     }

//     await fs.writeFile(filepath, content, 'utf8');
//     return filepath;
//   };

const answerFAQNode = async (state: PRFAQState) => {
  const llm = getLLM();
  const questions = state.faq_questions || {
    internal_questions: [],
    external_questions: []
  };

  const {
    web_scrape_content = "",
    extracted_reference_doc_content = ""
  } = state;

  const internalQuestions = questions.internal_questions || [];
  const externalQuestions = questions.external_questions || [];

  const processQuestion = async (
    question: string,
    topic: string,
    useWebsearch: boolean
  ) => {
    const fullQuestion = `${question} in the context of ${topic}`;
    const kbQdrantTool = new QdrantTool();
    const webSearchTool = new WebTrustedSearchTool();
    const selected1FDomains = await selectAcmefinanceDomains({ llm, query: fullQuestion, acmefinanceDomains })

    let kbResults = await kbQdrantTool._call(
      JSON.stringify({
        question: fullQuestion,
        top_k: 4,
        selectedDomains: selected1FDomains,
        collectionName: "1F_KB_BASE_PF"
      })
    );

    const kbResult = formatRAGResults(kbResults);
    let webResult = null;

    if (useWebsearch) {
      const selectedWebDomains = await selectTrustedDomains({ llm, query: fullQuestion, trustedDomains })
      const webSearchResults = await webSearchTool._call(
        JSON.stringify({
          query: fullQuestion,
          read_content: false,
          top_k: 5,
          selectedDomains: selectedWebDomains
        })
      );
      
      // query: string; read_content: boolean; top_k: number; selectedDomains: string[]
      webResult = formatWebResults(webSearchResults.search_results.search_results);
    }

    return {
      question,
      kb_result: kbResult,
      web_result: webResult
    };
  };

  // Process questions in parallel
  const internalResults = await Promise.all(
    internalQuestions.map((q) => processQuestion(q, state.topic, state.use_websearch))
  );

  const externalResults = await Promise.all(
    externalQuestions.map((q) => processQuestion(q, state.topic, state.use_websearch))
  );

  // Format results for prompt
  const formattedResponse = {
    internal_questions: internalResults,
    external_questions: externalResults
  };
  // Send prompt to LLM
  const prompt = prfaqPrompts.answerGenerationPrompt({
    topic: state.topic,
    problem: state.problem,
    solution: state.solution,
    chatHistory: Array.isArray(state.chat_history)
      ? state.chat_history.join("\n")
      : state.chat_history || "",
    additional_info: state.additional_info || "",
    response: JSON.stringify(formattedResponse, null, 2),
    webScrapeContent: web_scrape_content,
    referenceDocContent: extracted_reference_doc_content
  });

  const response = await llm.invoke(prompt);
  const jsonResponse = await convertToJson(response.content as string);
  // const jsonContent = jsonResponse as unknown as GeneratedPRFAQContent;
  // console.log("-------------------------------------------------------------------------------hehehehehjson");
  // console.log(JSON.stringify(jsonResponse, null, 2));

  // Extract question strings from processed results
  // const extractedInternalQuestions = internalResults.map((r) => r.question);
  // const extractedExternalQuestions = externalResults.map((r) => r.question);

  // Final return object
  return {
    ...state,
    generated_content: jsonResponse,
  }
};

export async function createPRFAQAgent(inputs: PRFAQState) {
  const { StateGraph, START, END } = await import("@langchain/langgraph");

  // Helper function to wrap nodes and handle state updates
  const wrapNode = (outputKeys: string[], nodeFunction: Function) => {
    return async (state: PRFAQState) => {
      try {
        const result = await nodeFunction(state);
        return result;
      } catch (error) {
        console.error(`Error in node:`, error);
        throw error;
      }
    };
  };

  // Initialize the state graph
  const graph = new StateGraph<PRFAQState>({
    channels: {
      topic: { reducer: (_, r) => r },
      problem: { reducer: (_, r) => r },
      solution: { reducer: (_, r) => r },
      additional_info: { reducer: (_, r) => r },
      chat_history: { reducer: (_, r) => r },
      web_scraping_links: { reducer: (_, r) => r },
      reference_doc_content: { reducer: (_, r) => r },
      use_websearch: { reducer: (_, r) => r },
      kb_content: { reducer: (_, r) => r },
      web_scrape_content: { reducer: (_, r) => r },
      extracted_reference_doc_content: { reducer: (_, r) => r },
      generated_intro: { reducer: (_, r) => r },
      generated_content: { reducer: (_, r) => r },
      faq_questions: { reducer: (_, r) => r },
    },
  });

  // Add nodes to the graph
  graph.addNode("kb_retrieval", wrapNode(["kb_content"], kbRetrievalNode));
  graph.addNode("web_scrape", wrapNode(["web_scrape_content"], webScrapeNode));
  graph.addNode("extract_info", wrapNode(["extracted_reference_doc_content"], extractInfoNode));
  graph.addNode("generate_content", wrapNode(["generated_content"], generateContentNode));
  graph.addNode("generate_questions", wrapNode(["faq_questions"], generateQuestionsNode));
  // Fixed: answerFAQNode should update the existing structures, not create new fields
  graph.addNode("answer_faq", wrapNode(["generated_content", "faq_questions"], answerFAQNode));

  // Define the workflow edges
  //@ts-ignore
  graph.addEdge(START, "kb_retrieval");

  // Conditional edge after KB retrieval
  //@ts-ignore
  graph.addConditionalEdges("kb_retrieval", (state) => {
    if ((state.web_scraping_links?.length ?? 0) > 0) {
      return "web_scrape";
    } else if (state.reference_doc_content) {
      return "extract_info";
    } else {
      return "generate_content";
    }
  });

  // Conditional edge after web scraping
  //@ts-ignore
  graph.addConditionalEdges("web_scrape", (state) => {
    if (state.reference_doc_content) {
      return "extract_info";
    } else {
      return "generate_content";
    }
  });

  // Direct edge from extract_info to generate_content
  //@ts-ignore
  graph.addEdge("extract_info", "generate_content");

  // Sequential edges for the final generation steps
  //@ts-ignore
  graph.addEdge("generate_content", "generate_questions");
  //@ts-ignore
  graph.addEdge("generate_questions", "answer_faq");
  //@ts-ignore
  graph.addEdge("answer_faq", END);

  // Compile and run the graph
  const agent = graph.compile();
  const result = await agent.invoke(inputs);

  return result;
}