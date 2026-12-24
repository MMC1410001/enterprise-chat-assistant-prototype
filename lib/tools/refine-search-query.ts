import { BaseMsg } from "../types";
import { ChatOpenAI } from "@langchain/openai";

export async function refineSearchQuery(messages: BaseMsg[], model: ChatOpenAI): Promise<string> {
  const recentMessages = messages.slice(-6);
  // Find the last *user* message, not just the last message in general!
  const lastUserMessage = [...messages].reverse().find(m => m.role === "user")?.content?.trim() ?? "";

  // Join previous messages' content for context
  const previousContext = recentMessages
    .slice(0, recentMessages.length - 1)
    .map(m => `[${m.role}] ${m.content}`)
    .join('\n');

const refinePrompt = `
You are a search query refiner. Your job is to produce the optimal search query to gather relevant and latest information.

1. Your output MUST BE BASED ONLY on the last user message, unless that message is ambiguous or incomplete. 
2. If the last user message is a clear stand-alone query, use it as-is.
3. Use earlier conversation context ONLY if the last user message lacks clarity, reference, or context.
4. Do not introduce dates (like 2023, 2024, etc.) unless the user message explicitly includes them. Avoid product names and proper nouns unless the query depends on them.
5. Output ONLY the refined search query to be used for web and RAG search, with NO EXTRA TEXT or explanation.

Previous context (for reference only, do NOT use unless needed):
${previousContext || "[none]"}

Last user message:
${lastUserMessage}
`;
  const response = await model.invoke([
    { role: 'user', content: refinePrompt }
  ]);
  return String(response.content).trim();
}


export async function refineSearchQueryWithSynonyms(messages: BaseMsg[], model: ChatOpenAI): Promise<string> {
  const recentMessages = messages.slice(-6);
  // Find the last *user* message, not just the last message in general!
  const lastUserMessage = [...messages].reverse().find(m => m.role === "user")?.content?.trim() ?? "";

  // Join previous messages' content for context
  const previousContext = recentMessages
    .slice(0, recentMessages.length - 1)
    .map(m => `[${m.role}] ${m.content}`)
    .join('\n');

    const refinePrompt = `
You are a search query refiner. Your job is to produce the optimal search query to gather relevant and latest information.

1. Your output MUST BE BASED ONLY on the last user message, unless that message is ambiguous or incomplete. 
2. If the last user message is a clear stand-alone query, use it as-is.
3. Use earlier conversation context ONLY if the last user message lacks clarity, reference, or context.
4. Do not introduce dates (like 2023, 2024, etc.) unless the user message explicitly includes them. Avoid product names and proper nouns unless the query depends on them.
5. Expand key domain-specific terms with relevant **synonyms** only in brackets to improve search coverage. 
    - ❗️**DO NOT** add synonyms for company-specific acronyms or product terms. These include:  
      \`PFTV\` (Personal Finance TV), \`EOS\` (Enterprise Operating System), \`GFPS\` (Global Financial Planners Summit),\`FPC\` (Financial Planning Centre), \`QFA\` (Qualified Financial Advisors), \`CFP\` (Certified Financial Planner), \`FWP\` (Financial Wellness Plan), \`CUG\` (Closed User Group), \`PMT\` (Acmetax), \`moneysign\` (MoneySign), etc.
    - Acronyms written in **ALL CAPS** should be preserved unless clearly ambiguous in context.
6. If the user message includes a company-specific acronym (such as PFTV, EOS, GFPS, FPC, QFA, CFP, FWP, CUG, PMT, MoneySign, etc.), ALWAYS include both the acronym and its full form in brackets in the refined query. For example, FPC (Financial Planning Centre).
   — Example: If user writes "What is FPC", the refined query should be "What is FPC (Financial Planning Centre)".

   — Examples of synonym expansion in queries —  
   Original: Why is acmefinance providing GMC (Group mediclaim) as an offering to corporates  
   Refined: acmefinance Group mediclaim (health insurance) offering to corporates reasons  

   Original: Should I get a term plan in my 30s  
   Refined: Should I get a term plan (life insurance) in my 30s 

  🚫 Incorrect:
   Original: What is PFTV?  
   ❌ Refined: What is PFTV (Pulmonary Function Test Values)? ← WRONG  
   ✅ Refined: What is PFTV (Personal Finance TV)?
6. Output ONLY the refined search query to be used for web and RAG search, with NO EXTRA TEXT or explanation.

Previous context (for reference only, do NOT use unless needed):
${previousContext || "[none]"}

Last user message:
${lastUserMessage}
`;

  const response = await model.invoke([
    { role: 'user', content: refinePrompt }
  ]);
  return String(response.content).trim();
}