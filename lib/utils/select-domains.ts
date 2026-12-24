import { systemPrompts } from '../constants/config'

function parsePythonListString(str: string): string[] {
    // Remove any whitespace/newlines
    const cleaned = str.trim();

    // Match inside the brackets
    const match = cleaned.match(/\[([^\]]*)\]/);
    if (!match) return [];

    // Split by comma, remove single/double quotes and trim
    return match[1]
        .split(',')
        .map(s => s.replace(/^['"]|['"]$/g, '').trim())
        .filter(Boolean);
}

function ensureAlwaysDomains(domainList: string[], alwaysInclude: string[]) {
    const set = new Set(domainList.map(d => d.trim()).filter(Boolean));
    for (const domain of alwaysInclude) {
        if (!set.has(domain)) {
            set.add(domain);
        }
    }
    return Array.from(set);
}

export async function selectAcmefinanceDomains({
    llm,
    query,
    acmefinanceDomains,
    promptFn = systemPrompts.chooseAcmefinanceDomainsPrompt // default prompt
  }: {
    llm: any,
    query: string,
    acmefinanceDomains: string[],
    promptFn?: (params: { query: string, acmefinanceDomains: string[] }) => string
  }): Promise<string[]> {
    acmefinanceDomains = acmefinanceDomains.filter(d=> d!=='acmefinance.co.in')
    const prompt = promptFn({ query, acmefinanceDomains });
    const result = await llm.invoke(prompt);
    // Try to parse as JSON array, fallback to comma split
    try {
      if (Array.isArray(result.content)) return result.content;
      if (typeof result.content === 'string') {
        // Try JSON parse
        try { 
            const ogArr = parsePythonListString(result.content);
            const arr = ensureAlwaysDomains(ogArr, ["acmefinance.co.in"]);
            if (Array.isArray(arr)) return arr; 
        } catch { }
        // Fallback: comma-separated string
        return result.content.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
      return [];
    } catch {
      return [];
    }
  }
  
export async function selectTrustedDomains({
    llm,
    query,
    trustedDomains,
    freeSearch = false,
    promptFn = systemPrompts.domainPickerPrompt // use a different prompt here
  }: {
    llm: any,
    query: string,
    trustedDomains: string[],
    freeSearch?: boolean,
    promptFn?: (params: { query: string, whitelisted_domain_list: string[] }) => string
  }): Promise<string[]> {
    const prompt = promptFn({ query, whitelisted_domain_list: trustedDomains });
    const result = await llm.invoke(prompt);
    try {
      if (Array.isArray(result.content)) return result.content;
      if (typeof result.content === 'string') {
        try { 
          let arr = parsePythonListString(result.content);
          if (freeSearch) {
            arr = ensureAlwaysDomains(arr, [""]);
          }
          if (Array.isArray(arr)) return arr; 
        } catch { }
        return result.content.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
      return [];
    } catch {
      return [];
    }
  }
  