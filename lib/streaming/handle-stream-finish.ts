import { getChat, saveChat } from '@/lib/actions/chat-db'
import { generateRelatedQuestions } from '@/lib/agents/generate-related-questions'
import { ExtendedCoreMessage } from '@/lib/types'
import { convertToExtendedCoreMessages } from '@/lib/utils'
import { PrismaClient } from '@prisma/client'
import { CoreMessage, DataStreamWriter, JSONValue, Message } from 'ai'
import { getAuthSession } from '../utils/auth'

// Initialize Prisma client
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error'] : ['error']
})
interface HandleStreamFinishParams {
  responseMessages: CoreMessage[]
  originalMessages: Message[]
  model: string
  chatId: string
  dataStream: DataStreamWriter
  skipRelatedQuestions?: boolean
  annotations?: ExtendedCoreMessage[]
}

export async function handleStreamFinish({
  responseMessages,
  originalMessages,
  model,
  chatId,
  dataStream,
  skipRelatedQuestions = false,
  annotations = []
}: HandleStreamFinishParams) {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id
  try {
    const extendedCoreMessages = convertToExtendedCoreMessages(originalMessages)
    let allAnnotations = [...annotations]

    if (!skipRelatedQuestions) {
      // Notify related questions loading
      const relatedQuestionsAnnotation: JSONValue = {
        type: 'related-questions',
        data: { items: [] }
      }
      dataStream.writeMessageAnnotation(relatedQuestionsAnnotation)

      // Generate related questions
      const relatedQuestions = await generateRelatedQuestions(
        responseMessages,
        model
      )
      
      // Create and add related questions annotation
      const updatedRelatedQuestionsAnnotation: ExtendedCoreMessage = {
        role: 'data',
        content: {
          type: 'related-questions',
          data: relatedQuestions.object
        } as JSONValue
      }

      dataStream.writeMessageAnnotation(
        updatedRelatedQuestionsAnnotation.content as JSONValue
      )
      allAnnotations.push(updatedRelatedQuestionsAnnotation)
    }

    const searchResultUrls: string[] = [];
    allAnnotations.forEach(annotation => {
     
      
      if (annotation.role === 'data' &&  
          //typeof annotation.content === 'object' && 
          annotation.content //&& 
          // (annotation.content as any).type === 'tool_call'
          ) {
        try {
          const toolData = (annotation.content as any).data;
          if (toolData.toolName === 'search' && toolData.result) {
            const resultData = JSON.parse(toolData.result);
            if (resultData.results && Array.isArray(resultData.results)) {
              resultData.results.forEach((result: any) => {
                if (result.url) {
                  searchResultUrls.push(result.url);
                }
              });
            }
          }
        } catch (e) {
          console.error('Error parsing search results:', e);
        }
      }
    });
    
  
    const processedResponseMessages = responseMessages.map((msg, index) => {
      if (msg.role === 'assistant') {
        // 1. Build a single string from msg.content (whether it was array of blocks or a plain string)
        let combinedText = '';
        if (Array.isArray(msg.content)) {
          combinedText = msg.content.map((block: any) => block.text || '').join('\n');
        } else {
          combinedText = msg.content;
        }
    
        // console.log(combinedText, ' combinedText');
    
        // 2. Replace any “[num](oldUrl)” or just “[num]” with your own “[num](searchResultUrls[num-1])”
        const processedContent = combinedText.replace(
          // a) (\d+(?:,\s*\d+)*)  → group 1 = one or more digits (or comma-separated digits)
          // b) (?:\([^\)]*\))?     → optionally match and throw away a trailing “( … )”
          /\[(\d+(?:,\s*\d+)*)\](?:\([^\)]*\))?/g,
          (fullMatch, numbersGroup) => {
            // Split the group "2" or "7" or "11" (or even "1, 2") into an array of ints
            const numbers = numbersGroup
              .split(',')
              .map((n: string) => parseInt(n.trim(), 10));
    
            // Map each citation number → "[num](searchResultUrls[num-1])"
            const links = numbers.map((num: number) => {
              const idx = num - 1;
              if (idx >= 0 && idx < searchResultUrls.length) {
                return `[${num}](${searchResultUrls[idx]})`;
              }
              // If index is out of range, just leave "[num]" as a fallback
              return `[${num}]`;
            });
    
            // If “numbers” contained duplicate indices (e.g. “[2, 2]”), Set() will dedupe them
            return Array.from(new Set(links)).join(', ');
          }
        );
    
        return {
          ...msg,
          content: processedContent
        };
      }
    
      // If it wasn’t an assistant message, leave it alone
      return msg;
    });
    
    
    const generatedMessages = [
      ...extendedCoreMessages,
      ...processedResponseMessages,
      ...allAnnotations
    ] as ExtendedCoreMessage[]

    if (process.env.NEXT_PUBLIC_ENABLE_SAVE_CHAT_HISTORY !== 'true') {
      return
    }

    // console.log(userId, ' handle userId')
    // Get the chat from the database if it exists, otherwise create a new one
    const existingChat = await getChat(chatId, userId)
    const isNewChat = !existingChat;
    const savedChat = existingChat ?? {
      messages: [],
      createdAt: new Date(),
      userId: userId,
      path: `/search/${chatId}`,
      title: originalMessages[0]?.content || 'New Chat',
      id: chatId
    }

    const existingMessageIds = new Set(
      (existingChat?.messages || [])
        .filter(message => message.id)
        .map(message => message.id)
    )

    // Find the most recent user message by taking the last one in the array
    // This assumes extendedCoreMessages maintains chronological order
    const userMessages = extendedCoreMessages.filter(msg => msg.role === 'user')
    const latestUserMessage =
      userMessages.length > 0 ? userMessages[userMessages.length - 1] : null

    const messagesToSave = []
    
    // Check if we need to update the thread title with the first user message
    // This happens when:
    // 1. We have a user message
    // 2. The thread exists (it was just created with a timestamp title)
    // 3. The thread has no messages yet or only has the first message
    const shouldUpdateTitle = latestUserMessage && 
                             existingChat && 
                             (!existingChat.messages || existingChat.messages.length <= 1) &&
                             existingChat.title && 
                             existingChat.title.includes('New Thread');
    
    // If we should update the title, do it now
    if (shouldUpdateTitle && latestUserMessage.content) {
      // Get the content as string
      const userContent = typeof latestUserMessage.content === 'string' 
        ? latestUserMessage.content 
        : JSON.stringify(latestUserMessage.content);
      
      // Truncate the content to a reasonable title length (50 chars)
      const newTitle = userContent.length > 50 
        ? userContent.substring(0, 47) + '...' 
        : userContent;
      
      // Update the thread title in the database
      try {
        await prisma.thread.update({
          where: { id: chatId },
          data: { title: newTitle }
        });
        console.log('Updated thread title to:', newTitle);
      } catch (error) {
        console.error('Failed to update thread title:', error);
      }
    }

    // Only add the latest user message if it's not already saved
    if (latestUserMessage) {
      const latestContent = latestUserMessage.content?.toString() || ''
      const isDuplicate = (existingChat?.messages || []).some(
        // @ts-ignore
        msg => msg.role === 'user' && msg.content?.toString() === latestContent
      )

      if (!isDuplicate) {
        messagesToSave.push(latestUserMessage)
      } else {
        console.log('[handleStreamFinish] Skipping duplicate user message');
      }
    }

    // responseMessages.forEach(msg => {
    //   // @ts-ignore
    //   if (!msg.id || !existingMessageIds.has(msg.id)) {
    //     messagesToSave.push(msg)
    //   }
    // })

    processedResponseMessages.forEach(msg => {
      // @ts-ignore
      if (!msg.id || !existingMessageIds.has(msg.id)) {
        messagesToSave.push(msg);
      }
    });
    // Add annotations
    messagesToSave.push(...allAnnotations)

    for (let i = 0; i < messagesToSave.length; i++) {
      const message = messagesToSave[i];
      const isDataMessage = message.role === 'data';
      
      if (isDataMessage) {
      } else {
        console.debug(`[handleStreamFinish] Processing message ${i + 1}/${messagesToSave.length}`, {
          role: message.role,
          contentPreview: typeof message.content === 'string' 
            ? message.content.substring(0, 100) + (message.content.length > 100 ? '...' : '')
            : '[Non-string content]'
        });
      }
      
      try {
        await saveChat(
          // @ts-ignore
          {
            ...savedChat,
            messages: [message], // Save messages individually
            threadId: chatId,
            content: message.content, // Save only the single message content
            role: message.role,
            path: `/search/${chatId}`
          },
          userId
        );
      } catch (error) {
        throw new Error('Failed to save chat history');
      }
    }
  } catch (error) {
    throw error;
  } finally {
  }
}
