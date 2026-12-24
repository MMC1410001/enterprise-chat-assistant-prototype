// /**
//  * @file scrape-website.ts
//  * @description Provides the ScrapeWebsiteTool for scraping the main content from a website using axios and cheerio.
//  * All methods are fully typed and documented for QA automation and maintainability.
//  */

import { Tool } from '@langchain/core/tools';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { ScrapeWebsiteInput, ScrapeWebsiteOutput } from "./../types/index";

/**
 * Tool for scraping the main content from a website using axios and cheerio, preserving lists, tables, and headings.
 */
export class ScrapeWebsiteTool extends Tool {
  name = "Scrape Website Tool";
  description = "Scrapes the main content from a website, preserving lists, tables, and headings as markdown for better LLM results.";

  async _call(arg: string | undefined, runManager?: any, parentConfig?: any): Promise<ScrapeWebsiteOutput> {
    if (!arg) return { content: '' };
    let input: ScrapeWebsiteInput;
    try {
      input = JSON.parse(arg);
    } catch {
      return { content: '' };
    }
    const { website_url } = input;
    if (!website_url) return { content: '' };

    try {
      const response = await axios.get(website_url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; acmefinanceBot/1.0)"
        },
        timeout: 12000,
      });
      const $ = cheerio.load(response.data);

      // Remove noise
      $("script, style, nav, footer, header, noscript, svg, iframe, button, form, input, aside, .ads, .advertisement, .cookie, .banner, .popup").remove();

      // Extract structured content in markdown
      let result = "";

      // Extract headings
      $('h1, h2, h3, h4').each((_i, el) => {
        const tag = el.tagName.toLowerCase();
        const hashes = "#".repeat(Number(tag[1]) || 1);
        result += `${hashes} ${$(el).text().trim()}\n\n`;
      });

      // Extract tables as markdown
      $('table').each((_i, el) => {
        let tableMd = '';
        const rows = $(el).find('tr');
        rows.each((rowIdx, row) => {
          let rowText = '| ';
          $(row).find('th, td').each((_ci, cell) => {
            rowText += $(cell).text().trim() + ' | ';
          });
          tableMd += rowText + '\n';
          // Add header separator after first row if header exists
          if (rowIdx === 0) {
            let sep = '|';
            $(row).find('th, td').each(() => { sep += ' --- |'; });
            tableMd += sep + '\n';
          }
        });
        result += tableMd + '\n';
      });

      // Extract lists as markdown
      $('ul, ol').each((_i, el) => {
        const isOrdered = el.tagName.toLowerCase() === 'ol';
        $(el).children('li').each((liIdx, li) => {
          result += (isOrdered ? `${liIdx + 1}. ` : '- ') + $(li).text().trim() + '\n';
        });
        result += '\n';
      });

      // Extract paragraphs (as fallback)
      $('p').each((_i, el) => {
        result += $(el).text().trim() + '\n\n';
      });

      // Normalize whitespace, remove excessive blank lines
      result = result.replace(/\n{3,}/g, '\n\n').trim();

      return { content: result };
    } catch (err: any) {
      return { content: '' };
    }
  }
}