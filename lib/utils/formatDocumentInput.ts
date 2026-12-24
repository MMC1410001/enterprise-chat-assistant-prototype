
export function formatPRFAQDocumentInput(
  input: string,
): string {
    return input?.replaceAll('\n\nQ', '\nQ').replaceAll('**\n\nA', '**\nA').replaceAll('A:\n', 'A: ')
}