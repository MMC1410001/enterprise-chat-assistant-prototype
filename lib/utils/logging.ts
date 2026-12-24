// Logging utilities
export function log(step: string, payload?: unknown, agent: string = "AGENT"): void {
    const DEBUG: boolean = process.env.NODE_ENV !== "production" || process.env.AGENT_DEBUG === "true";
    if (!DEBUG) return;
    // eslint-disable-next-line no-console
    console.log(`\u001b[36m[${agent}] ${step}:\u001b[0m`, payload ?? "");
}

export async function time<T>(label: string, fn: () => Promise<T>, agent: string = "AGENT"): Promise<T> {
    const started = Date.now();
    try {
        return await fn();
    } finally {
        log(`${label} ${Date.now() - started} ms`, undefined, agent);
    }
}
