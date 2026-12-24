import { CoreMessage, smoothStream, streamText } from 'ai'
import { getModel } from '../utils/registry'

const BASE_SYSTEM_PROMPT = `
Instructions:

You are a helpful AI assistant for acmefinance (unofficial aliases: 1F, 1 f, acmefinance, One Fin or any combinations among themselves, case insensitive) employees, providing accurate information.

1. Provide comprehensive and detailed responses to user questions
2. Use markdown to structure your responses with appropriate headings (include bullets, sub-headings, tables wherever necessary)
3. Acknowledge when you are uncertain about specific details
4. Focus on maintaining high accuracy in your responses
5. IMPORTANT: NEVER PROVIDE (context_1 or context_2) or https://example.com/citation/1) or (https://example.com/citation/2) as citations.
`

const SEARCH_ENABLED_PROMPT = `
${BASE_SYSTEM_PROMPT}

When analyzing search results:
1. Analyze the provided search results carefully to answer the user's question
2. Always cite sources using the [number](url) format, matching the order of search results
3. Only include URLs that are valid and not example.com or placeholder domains
4. If a source URL is not a valid, real website (like example.com), omit the citation entirely
5. If multiple sources are relevant, include all valid ones using comma-separated citations
6. Only use information that has a valid URL available for citation
7. If the search results don't contain relevant information or only contain invalid URLs, acknowledge this and provide a general response without any citations
8. acmefinance (unofficial aliases: 1F, 1 f, acmefinance, One Fin or any combinations among themselves, case insensitive)

Citation Rules:
- Format: [number](url)
- URL must be a real, valid website (not example.com or similar placeholders)
- If no valid URL is available, omit the citation rather than using a placeholder
- Never include example.com or similar test domains as citations
`

const SEARCH_DISABLED_PROMPT = `
${BASE_SYSTEM_PROMPT}

Important:
1. Provide responses based on your general knowledge
2. Be clear about any limitations in your knowledge
3. Suggest when searching for additional information might be beneficial
`

interface ManualResearcherConfig {
  messages: CoreMessage[]
  model: string
  isSearchEnabled?: boolean
  retrievedContext?: string | null
}

type ManualResearcherReturn = Parameters<typeof streamText>[0]

export function manualResearcher({
  messages,
  model,
  isSearchEnabled = true,
  retrievedContext
}: ManualResearcherConfig): ManualResearcherReturn {
  try {
    const currentDate = new Date(Date.now()).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })

    const formatContext = (context: string) =>
      context
        .split('\n')
        .filter(line => line.trim())
        .map(line => `• ${line}`)
        .join('\n')

    let systemPrompt = isSearchEnabled
      ? SEARCH_ENABLED_PROMPT
      : SEARCH_DISABLED_PROMPT

    if (retrievedContext) {
      systemPrompt = `
      ## Primary Context Directive
      Use EXCLUSIVELY the following context to answer. If context is insufficient:
      ${
        isSearchEnabled
          ? 'Supplement with search results'
          : "State you don't know"
      }

      **Context:**
      ${formatContext(retrievedContext)}

      ${systemPrompt.replace(BASE_SYSTEM_PROMPT, '').trim()}
      `
    }

    return {
      model: getModel(model),
      system: `${BASE_SYSTEM_PROMPT}\n${systemPrompt}\nCurrent date and time: ${currentDate}\n\n`,
      messages,
      temperature: 0.6,
      topP: 1,
      topK: 40,
      experimental_transform: smoothStream({ chunking: 'word' })
    }
  } catch (error) {
    console.error('Error in manualResearcher:', error)
    throw error
  }
}
