import { SearchResultItem, BraveSearchParams } from "../types/index";

export type ResultType = 'web' | 'video' | 'all';

/**
* Tool for querying Brave Search API and filtering by trusted domains.
*/
export class BraveSearchTool {
  private apiKey: string;
  private trustedDomains?: Set<string>;
  private logging?: boolean;

  /**
   * Creates a new BraveSearchTool instance.
   * @param params - Initialization parameters
   */
  constructor({apiKey, trustedDomains, logging}: BraveSearchParams) {
      this.apiKey = apiKey;
      if (trustedDomains) {
          this.trustedDomains = new Set(trustedDomains);
      }
      this.logging = logging ?? false;
  }

  /**
   * Searches Brave Search API for the given query and optional category.
   * @param query - The search query string
   * @param category - Optional search category (currently unused)
   * @returns Promise resolving to an array of SearchResult or an error object
   */
  async search(query: string, category?: string): Promise<SearchResultItem[] | { error: string }> {
      if (!this.apiKey) return { error: 'API key missing' };
      if (!query) return { error: 'Query missing' };
      try {
          const response = await fetch(
              `https://api.example.com/res/v1/web/search?q=${encodeURIComponent(query)}`,
              {
                  headers: {
                      Accept: 'application/json',
                      'X-Subscription-Token': this.apiKey,
                  },
              }
          );

          if (!response.ok) {
              const errorMsg = `Brave API error: ${response.status} ${response.statusText}`;
              if (this.logging) console.error(errorMsg);
              return { error: errorMsg };
          }

          const data = await response.json();
          const results = data.web?.results || [];

          if (this.logging) {
              console.log('SEARCH QUERY: ', query);
          }

          let mappedResults: SearchResultItem[] = results.map((result: any): SearchResultItem => {
              const domain = new URL(result.url).hostname.replace('www.', '');
              const baseResult: SearchResultItem = {
                  url: result.url,
                  title: result.title,
                  content: result.description,
                  domain,
              };

              if (this.trustedDomains) {
                  if (this.trustedDomains.has(domain) && this.logging) {
                      console.log('+ Search match with Trusted Domain', domain);
                  }
                  return {
                      ...baseResult,
                      isTrusted: this.trustedDomains.has(domain),
                  };
              }
              return baseResult;
          });

          if (this.trustedDomains) {
              mappedResults = mappedResults.sort((a, b) => {
                  if ((a.isTrusted ?? false) === (b.isTrusted ?? false)) return 0;
                  return a.isTrusted ? -1 : 1;
              });
          }

          return mappedResults;
      } catch (error: any) {
          const errMsg = error instanceof Error ? error.message : String(error);
          if (this.logging) console.error('Brave Search Error:', errMsg);
          return { error: errMsg };
      }
  }
}