import {
  convertToCoreMessages,
  createDataStreamResponse,
  DataStreamWriter,
  JSONValue,
  streamText
} from 'ai'
import { manualResearcher } from '../agents/manual-researcher'
import { ExtendedCoreMessage } from '../types'
import { getMaxAllowedTokens, truncateMessages } from '../utils/context-window'
import { handleStreamFinish } from './handle-stream-finish'
import { executeToolCall } from './tool-execution'
import { BaseStreamConfig } from './types'

export function createManualToolStreamResponse(config: BaseStreamConfig) {
  
  return createDataStreamResponse({
    execute: async (dataStream: DataStreamWriter) => {
      const { messages, model, chatId, searchMode, retrievedContext } = config;

      try {
        // Convert and process messages
        const coreMessages = convertToCoreMessages(messages);

        const maxTokens = getMaxAllowedTokens(model);
        const truncatedMessages = truncateMessages(coreMessages, maxTokens);

        // Execute tool call if needed
        const { toolCallDataAnnotation, toolCallMessages } = await executeToolCall(
          truncatedMessages,
          dataStream,
          model,
          searchMode
        );
        // Configure researcher
        const researcherMessages = [...truncatedMessages, ...toolCallMessages];
        
        const researcherConfig = manualResearcher({
          messages: researcherMessages,
          model,
          isSearchEnabled: searchMode,
          retrievedContext
        });

        // Variables to track the reasoning timing
        let reasoningStartTime: number | null = null;
        let reasoningDuration: number | null = null;

        const result = streamText({
          ...researcherConfig,
          onFinish: async result => {
            const annotations: ExtendedCoreMessage[] = [
              ...(toolCallDataAnnotation ? [toolCallDataAnnotation] : []),
              {
                role: 'data',
                content: {
                  type: 'reasoning',
                  data: {
                    time: reasoningDuration ?? 0,
                    reasoning: result.reasoning
                  }
                } as JSONValue
              }
            ];
            
            try {
              await handleStreamFinish({
                responseMessages: result.response.messages,
                originalMessages: messages,
                model,
                chatId,
                dataStream,
                skipRelatedQuestions: true,
                annotations
              });
            } catch (error) {
              console.error('[onFinish] Error in handleStreamFinish:', error);
              throw error;
            }
          },
          onChunk: (event: { chunk: { type: string } }) => {
            const chunkType = event.chunk?.type;
            

            if (chunkType === 'reasoning') {
              if (reasoningStartTime === null) {
                reasoningStartTime = Date.now();
              }
            } else {
              if (reasoningStartTime !== null) {
                const elapsedTime = Date.now() - reasoningStartTime;
                reasoningDuration = elapsedTime;
                
                dataStream.writeMessageAnnotation({
                  type: 'reasoning',
                  data: { time: elapsedTime }
                } as JSONValue);
                reasoningStartTime = null;
              }
            }
          }
        });

        result.mergeIntoDataStream(dataStream, {
          sendReasoning: true
        })
      } catch (error) {
        console.error('Stream execution error:', error)
      }
    },
    onError: error => {
      console.error('Stream error:', error)
      return error instanceof Error ? error.message : String(error)
    }
  })
}
