import { inter } from '@/fonts'
import { MessageRole } from '@prisma/client'
import { CoreMessage, JSONValue } from 'ai'

export type SearchResults = {
  images: SearchResultImage[]
  results: SearchResultItem[]
  number_of_results?: number
  query: string
}

// If enabled the include_images_description is true, the images will be an array of { url: string, description: string }
// Otherwise, the images will be an array of strings
export type SearchResultImage =
  | string
  | {
    url: string
    description: string
    number_of_results?: number
  }

export type ExaSearchResults = {
  results: ExaSearchResultItem[]
}

export type SerperSearchResults = {
  searchParameters: {
    q: string
    type: string
    engine: string
  }
  videos: SerperSearchResultItem[]
}

/**
 * Represents a single search result from Brave Search API.
 * 
 * Mapping:
 * - url: web.results.url
 * - title: web.results.title
 * - snippet: web.results.snippet (alias: content)
 * - content: alias for snippet, used for compatibility
 * - domain: web.results.domain
 * - image_url: web.results.image_url
 * - publishedDate: web.results.published_date
 * - searchQuery: web.results.search_query
 * - articleContent: web.results.article_content
 */

export type SearchResultItem = {
  title: string
  url: string
  content: string
  snippet?: string; // alias for content, for Brave compatibility
  domain?: string;
  image_url?: string;
  publishedDate?: string | Date;
  isTrusted?: boolean;
  searchQuery?: string;
  articleContent?: string;
  score?: number;
}

/**
 * Output for WebTrustedSearchTool._call
 */
export interface BraveSearchOutput {
  search_results: SearchResultItem[];
}

export type ExaSearchResultItem = {
  score: number
  title: string
  id: string
  url: string
  publishedDate: Date
  author: string
}

export type SerperSearchResultItem = {
  title: string
  link: string
  snippet: string
  imageUrl: string
  duration: string
  source: string
  channel: string
  date: string
  position: number
}

export interface Chat extends Record<string, any> {
  skipMessageCreation?: boolean;
  id: string
  title: string
  createdAt: Date
  userId: string
  path: string
  messages: ExtendedCoreMessage[] // Note: Changed from AIMessage to ExtendedCoreMessage
  sharePath?: string
  type?: 'finance' | 'GENERAL' | 'acmefinance' // Added type for chat categorization
}

// ExtendedCoreMessage for saveing annotations
export type ExtendedCoreMessage = Omit<CoreMessage, 'role' | 'content'> & {
  role: CoreMessage['role'] | 'data'
  content: CoreMessage['content'] | JSONValue
}

export type AIMessage = {
  role: 'user' | 'assistant' | 'system' | 'function' | 'data' | 'tool'
  content: string
  id: string
  name?: string
  type?:
  | 'answer'
  | 'related'
  | 'skip'
  | 'inquiry'
  | 'input'
  | 'input_related'
  | 'tool'
  | 'followup'
  | 'end'
}

export interface SearXNGResult {
  title: string
  url: string
  content: string
  img_src?: string
  publishedDate?: string
  score?: number
}

export interface SearXNGResponse {
  query: string
  number_of_results: number
  results: SearXNGResult[]
}

export type SearXNGImageResult = string

export type SearXNGSearchResults = {
  images: SearXNGImageResult[]
  results: SearchResultItem[]
  number_of_results?: number
  query: string
}

export type BaseMsg = {
  role: "system" | "user" | "assistant";
  content: string
};

export interface FinanceState {
  messages: BaseMsg[];
  query: string;
  category?: string;
  refinedQuery?: string;
  final_answer?: string;
  search_results?: any[];
  rag_results?: QdrantOutput;
  sonar_results?: string;
}

export interface AcmefinanceState {
  messages: BaseMsg[];
  query: string;
  category?: string;
  refinedQuery?: string;
  final_answer?: string;
  rag_results?: QdrantOutput;
  selectedDomains?: string[];
  follow_up?: string;
}

export interface SaveChatParams {
  threadId: string
  content: string
  role: MessageRole
  messages: ExtendedCoreMessage[]
}

export interface RSS {
  title: string | any
  link: string | any
  description: string | any
  date?: Date | any
}

export interface Events {
  id: string | number;
  title: string;
  description?: string;
  url?: string;
  startTime: Date | string;
  endTime: Date | string;
  location?: string;
  image_url?: string;
}

export interface FinanceAgentConfig {
  openaiApiKey: string
  pplxApiKey: string
  googleApiKey: string
  braveApiKey: string
  grokApiKey: string
}

/**
 * Input for WebTrustedSearchTool._call
 */
export interface BraveSearchInput {
  query: string;
  read_content: boolean;
  top_k: number;
  selectedDomains?: string[];
}

export interface RagResultsObject {
  knowledge_base?: { id?: string }[];
  web_search?: BraveSearchOutput;
}

/**
 * Parameters for initializing BraveSearchTool.
 * @property apiKey - Brave Search API key
 * @property trustedDomains - List of trusted domains
 * @property logging - Enable logging for debugging
 */
export interface BraveSearchParams {
  apiKey: string;
  trustedDomains: string[];
  logging?: boolean;
}

/**
 * Input for QdrantTool._call
 */
export interface QdrantInput {
  question: string;
  selectedDomains: string[];
  topK?: number;
  collectionName: string;
}

/**
 * Output for QdrantTool._call
 */
export interface QdrantOutput {
  knowledge_base: any;
  web_search?: BraveSearchOutput;
}

export type ResultType = 'web' | 'video' | 'all';

/**
 * Input for ScrapeWebsiteTool._call
 */
export interface ScrapeWebsiteInput {
  website_url: string;
}

/**
 * Output for ScrapeWebsiteTool._call
 */
export interface ScrapeWebsiteOutput {
  content: string;
}

export interface Competitor {
  name?: string; 
  url?: string 
}

export interface GeneratedPRFAQIntro {
    Title: string;
    Subtitle: string;
    IntroParagraph: string;
    ProblemStatement: string;
    Solution: string;
    Competitors: Competitor[];
}

export interface GeneratedPRFAQContent {
    InternalFAQs: string[];
    ExternalFAQs: string[];
    UserResponse: string;
}

export interface PRFAQState {
  topic: string;
  problem: string;
  solution: string;
  use_websearch: boolean;
  additional_info?: string;
  chat_history?: string[];
  kb_content?: string;
  web_scraping_links?: string[];
  web_scrape_content?: string;
  reference_doc_content?: string;
  extracted_reference_doc_content?: string;
  generated_intro?: GeneratedPRFAQIntro;
  generated_content?: GeneratedPRFAQContent;
  faq_questions?: {
    internal_questions: string[];
    external_questions: string[];
  };
}
