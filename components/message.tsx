'use client'

import { acmefinanceDomains, trustedDomains } from '@/lib/constants'
import { cn } from '@/lib/utils'
import 'katex/dist/katex.min.css'
import { useMemo } from 'react'
import rehypeExternalLinks from 'rehype-external-links'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { Citing } from './custom-link'
import { CodeBlock } from './ui/codeblock'
import { MemoizedReactMarkdown } from './ui/markdown'

export function BotMessage({
  message,
  className
}: {
  message: string
  className?: string
}) {
  // Check if the content contains LaTeX patterns
  const containsLaTeX = /\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/.test(
    message || ''
  )

  // Process the message to convert citation references to proper markdown links
  const processedMessage = useMemo(() => {
    console.log('Processing message:', message)
    const withCitations = preprocessCitations(message || '');
    return containsLaTeX ? preprocessLaTeX(withCitations) : withCitations;
  }, [message, containsLaTeX]);

  // Modify the content to render LaTeX equations if LaTeX patterns are found
  const processedData = containsLaTeX
    ? preprocessLaTeX(processedMessage)
    : processedMessage

  if (containsLaTeX) {
    return (
      <MemoizedReactMarkdown
        rehypePlugins={[
          [rehypeExternalLinks, { target: '_blank' }],
          [rehypeKatex]
        ]}
        remarkPlugins={[remarkGfm, remarkMath]}
        className={cn(
          'prose-sm prose-neutral prose-a:text-accent-foreground/50 pt-2 pl-2',
          className
        )}
      >
        {processedData}
      </MemoizedReactMarkdown>
    )
  }

  return (
    <MemoizedReactMarkdown
      rehypePlugins={[[rehypeExternalLinks, { target: '_blank' }]]}
      remarkPlugins={[remarkGfm]}
      className={cn(
        'prose-sm prose-neutral prose-a:text-accent-foreground/50 pt-2 pl-2',
        className
      )}
      components={{
        code({ node, inline, className, children, ...props }) {
          if (children.length) {
            if (children[0] == '▍') {
              return (
                <span className="mt-1 cursor-default animate-pulse">▍</span>
              )
            }

            children[0] = (children[0] as string).replace('`▍`', '▍')
          }

          const match = /language-(\w+)/.exec(className || '')

          if (inline) {
            return (
              <code className={className} {...props}>
                {children}
              </code>
            )
          }

          return (
            <CodeBlock
              key={Math.random()}
              language={(match && match[1]) || ''}
              value={String(children).replace(/\n$/, '')}
              {...props}
            />
          )
        },
        a: props => {
          try {
            const url = new URL(props.href || '')
            const isTrusted = [...trustedDomains, ...acmefinanceDomains].some(
              domain =>
                url.hostname === domain || url.hostname.endsWith(`.${domain}`)
            )

            return (
              <Citing
                {...props}
                className={isTrusted ? 'trusted_domain' : 'usual_domain'}
              />
            )
          } catch (e) {
            return <Citing {...props} />
          }
        }
      }}
    >
      {processedData}
    </MemoizedReactMarkdown>
  )
}

// Preprocess citations in the format [1, 2] to make them clickable
// This converts plain text citations to markdown links with proper URLs
const preprocessCitations = (content: string) => {
  console.log('Input content:', content) // Log the raw input content

  // Extract URLs from the content if they exist
  const urlMap = new Map<string, string>()
  const urlRegex = /\[(\d+)\]\((https?:\/\/[^\s)]+)\)/g
  let match
  console.log('Starting URL extraction from markdown links...')
  while ((match = urlRegex.exec(content)) !== null) {
    const [fullMatch, num, url] = match
    console.log('Found citation link:', { fullMatch, num, url })
    urlMap.set(num, url)
  }
  console.log('Current URL map after markdown extraction:', Object.fromEntries(urlMap.entries()))

  // Look for tool call data in the content to extract search result URLs
  try {
    const toolCallMatch = content.match(
      /\{"type":"tool_call","data":\{.*?"toolName":"search".*?\}\}/
    )
    console.log('Tool call match:', toolCallMatch)

    if (toolCallMatch) {
      try {
        const toolCallData = JSON.parse(toolCallMatch[0])
        console.log('Parsed tool call data:', toolCallData)

        if (toolCallData.data && toolCallData.data.result) {
          const resultData = JSON.parse(toolCallData.data.result)
          console.log('Parsed result data:', resultData)

          if (resultData.results && Array.isArray(resultData.results)) {
            console.log('Processing search results...')
            resultData.results.forEach((result: any, index: number) => {
              console.log(`Processing result ${index + 1}:`, result)
              if (result.url) {
                const citationNum = (index + 1).toString()
                console.log('Adding search result URL:', { citationNum, url: result.url })
                urlMap.set(citationNum, result.url)
              }
            })
            console.log('URL map after processing search results:', Object.fromEntries(urlMap.entries()))
          } else {
            console.log('No valid results array in resultData')
          }
        } else {
          console.log('No result data in toolCallData')
        }
      } catch (e) {
        console.error('Error parsing tool call data:', e)
      }
    } else {
      console.log('No tool call data found in content')
    }
  } catch (e) {
    console.error('Error processing tool call data:', e)
  }

  console.log('Final URL map:', Object.fromEntries(urlMap.entries()))

  // Replace plain text citations like [1, 2] with markdown links
  console.log('Starting citation replacement process...')
  console.log('Final URL map before replacement:', Object.fromEntries(urlMap.entries()))
  
  const processedContent = content.replace(
    /\[(\d+(?:,\s*\d+)*)\]/g,
    (match, numbers) => {
      const prevChar = content.charAt(content.indexOf(match) - 1)
      const nextChar = content.charAt(content.indexOf(match) + match.length)
      
      if (prevChar === ']' || nextChar === '(') {
        return match
      }

      return numbers
        .split(/,\s*/)
        .map((num: string) => {
          const trimmedNum = num.trim()
          const url = urlMap.get(trimmedNum)
          // console.log(`Processing citation ${trimmedNum}:`, {
          //   hasUrl: !!url,
          //   url
          // })
          return url ? `[${trimmedNum}](${url})` : `[${trimmedNum}]`
        })
        .join(', ')
    }
  )

  return processedContent
}

// Preprocess LaTeX equations to be rendered by KaTeX
// ref: https://github.com/remarkjs/react-markdown/issues/785
const preprocessLaTeX = (content: string) => {
  const blockProcessedContent = content.replace(
    /\\\[([\s\S]*?)\\\]/g,
    (_, equation) => `$$${equation}$$`
  )
  const inlineProcessedContent = blockProcessedContent.replace(
    /\\\(([\s\S]*?)\\\)/g,
    (_, equation) => `$${equation}$`
  )
  return inlineProcessedContent
}
