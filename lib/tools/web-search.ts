import { acmefinanceDomains, trustedDomains } from '@/lib/constants';
import { Tool, ToolParams } from "@langchain/core/tools";
import axios from 'axios';
import * as cheerio from 'cheerio';
import { z } from 'zod';
import { ScrapeWebsiteTool } from "./scrape-website";
import { SearchResultItem, BraveSearchInput, BraveSearchOutput } from "../types/index";

export class WebTrustedSearchTool extends Tool {
  name = "Web Trusted Search Tool";
  description = "Performs smart search on relevant whitelisted financial sites using Web Search. Requires selectedDomains to be passed in.";

  constructor(fields?: ToolParams) {
    super(fields ?? {});
  }

  calculateRelevanceScore(result: SearchResultItem, query: string): number {
    try {
      const lowercaseContent = result.content.toLowerCase();
      const lowercaseQuery = query.toLowerCase();
      const queryWords = lowercaseQuery
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      let score = 0;
      if (lowercaseContent.includes(lowercaseQuery)) score += 30;
      for (const word of queryWords) {
        const regex = new RegExp(word, 'g');
        const count = (lowercaseContent.match(regex) || []).length;
        score += count * 3;
      }
      const lowercaseTitle = result.title.toLowerCase();
      if (lowercaseTitle.includes(lowercaseQuery)) score += 20;
      for (const word of queryWords) if (lowercaseTitle.includes(word)) score += 10;
      if (result.publishedDate) {
        const publishDate = new Date(result.publishedDate);
        const now = new Date();
        const daysSince = Math.floor((now.getTime() - publishDate.getTime()) / (1000 * 3600 * 24));
        if (daysSince < 30) score += 15;
        else if (daysSince < 90) score += 10;
        else if (daysSince < 365) score += 5;
      }
      if (result.content.length < 200) score -= 10;
      else if (result.content.length > 1000) score += 5;
      const highlightCount = (result.content.match(/<mark>/g) || []).length;
      score += highlightCount * 2;
      if (result.url) {
        try {
          const parsedUrl = new URL(result.url);
          const domain = parsedUrl.hostname.toLowerCase();
          for (const whitelistedDomain of trustedDomains) {
            if (domain.includes(whitelistedDomain.toLowerCase())) {
              score += 30;
              break;
            }
          }
          for (const whitelistedDomain of acmefinanceDomains) {
            if (domain.includes(whitelistedDomain.toLowerCase())) {
              score += 25;
              break;
            }
          }
        } catch { }
      }
      return score;
    } catch {
      return 0;
    }
  }

  parseHtmlResponse(html: string): SearchResultItem[] {
    const $ = cheerio.load(html);
    const results: SearchResultItem[] = [];
    $("div.result").each((_idx, el) => {
      const title = $(el).find("h4").text().trim();
      const url = $(el).find("a").attr("href") || "";
      const content = $(el).find("p").text().trim();
      if (title && url && content) {
        results.push({ title, url, content });
      }
    });
    return results;
  }

  async _call(arg: string | undefined, runManager?: any, parentConfig?: any): Promise<{ search_results: BraveSearchOutput }> {
    if (!arg) {
      return { search_results: { search_results: [] } };
    }
    const input = JSON.parse(arg) as { query: string; read_content: boolean; top_k: number; selectedDomains: string[] };
    const braveInstance = "https://api.example.com";
    let domains: string[] = input.selectedDomains && input.selectedDomains.length > 0 ? input.selectedDomains : [""];
    const results: SearchResultItem[] = [];
    for (const domain of domains) {
      const searchQuery = domain ? `site:${domain} ${input.query}` : input.query;
      const payload = {
        q: searchQuery,
        format: "json",
        country: "IN",
        summary: true,
      };
      let retries = 3;
      let backoff = 1000;
      while (retries > 0) {
        try {
          const url = `${braveInstance}/res/v1/web/search`;
          const headers = {
            "X-Subscription-Token": process.env.BRAVE_API_KEY || "",
            Accept: "application/json",
          };
          const resp = await axios.get(url, { headers, params: payload, timeout: 10000 });
          if (resp.headers["content-type"]?.startsWith("application/json")) {
            const data = resp.data;
            if (data?.web?.results) {
              for (const result of data.web.results) {
                results.push({
                  title: result.title,
                  url: result.url,
                  content: result.description || "",
                  searchQuery: searchQuery,
                });
              }
            }
          } else {
            const parsedResults = this.parseHtmlResponse(resp.data);
            results.push(...parsedResults);
          }
          break;
        } catch (error: any) {
          if (axios.isAxiosError(error) && error.response?.status === 429) {
            await new Promise((res) => setTimeout(res, backoff));
            backoff *= 2;
            retries--;
          } else {
            break;
          }
        }
      }
    }
    const filtered = results.filter((r) => r.content);
    let scored = filtered.map((r) => ({
      ...r,
      score: this.calculateRelevanceScore(r, r.searchQuery || ""),
    }));
    scored = scored.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, input.top_k);
    let processedCount = 0;
    if (input.read_content) {
      for (const result of scored) {
        if (processedCount >= 5) break;
        const url = result.url;
        if (!url) continue;
        try {
          const scrape_tool = new ScrapeWebsiteTool()
          const articleContent = await scrape_tool._call(JSON.stringify({ website_url: url }));

          if (articleContent.content.trim()) {
            result.articleContent = articleContent.content.trim().slice(0, 3000);
            processedCount++;
          }
        } catch { }
      }
    }
    console.log(`Web search results for query "${input.query}" from ${domains.length} domains with ${processedCount} sites scraped:`, scored.length);
    return { search_results: { search_results: scored } };
  }
}