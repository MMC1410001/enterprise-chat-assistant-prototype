'use server'

import { type Chat } from '@/lib/types'
import { MessageRole, PrismaClient } from '@prisma/client'
import { getAuthSession } from '../utils/auth'
import { saveMarkdownVersion } from './markdown-versions'

const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === 'development'
      ? ['error']
      : ['error']
})

export interface ChatMessage {
  id: string
  threadId: string
  role: MessageRole
  content: string
  createdAt: Date
  updatedAt?: Date
  userId: string
}

export async function saveMarkdownOnly(
  threadId: string,
  markdown: string,
  userId: string
): Promise<ChatMessage> {
  const thread = await prisma.thread.findUnique({
    where: { id: threadId }
  });

  if (!thread) {
    throw new Error('Thread not found');
  }

  // Update thread's markdown content
  await prisma.thread.update({
    where: { id: threadId },
    data: {
      markdown,
      updatedAt: new Date()
    }
  });

  // Save markdown version
  await saveMarkdownVersion(threadId, markdown, userId);

  // Return a dummy message to maintain API compatibility
  return {
    id: 'markdown-update',
    threadId,
    role: 'system' as MessageRole,
    content: 'Markdown updated',
    createdAt: new Date(),
    userId
  };
}

export interface ChatThread {
  id: string
  title: string
  type?: string
  spaceId: string
  userId: string
  createdAt: Date
  updatedAt: Date
  messages?: ChatMessage[]
  messageCount?: number
  markdown?: string
  currentMarkdownVersion?: string | null
}

export async function getChats(userId: string): Promise<Chat[]> {
  console.log('Getting chats for user:', userId);
  const session = await getAuthSession();
  // @ts-ignore
  // if (session?.user?.id !== userId) {
  //   console.log('User not authorized');
  //   return []
  // }

  // Get the general space ID
  const generalSpace = await prisma.space.findFirst({
    where: { name: 'general' }
  });

  const generalSpaceId = generalSpace?.id;
  console.log('General space ID:', generalSpaceId);

  // Get threads that are either in the general space or not associated with any space
  const threads = await prisma.thread.findMany({
    where: {
      userId,
      spaceId: generalSpaceId // Only include threads from the general space
    },
    orderBy: { updatedAt: 'desc' }
  });

  console.log(`Found ${threads.length} threads in general space`);

  // Get messages for each thread
  const threadsWithMessages = await Promise.all(
    threads.map(async thread => {
      const messageCount = await prisma.message.count({
        where: { threadId: thread.id }
      });

      // For Finance and acmefinance Agent conversations, fetch the first user message
      let messages: ChatMessage[] = [];
      if (thread.title === 'finance' || thread.type === 'finance' || 
          thread.title === 'one_finance' || thread.type === 'acmefinance') {
        const firstUserMessage = await prisma.message.findFirst({
          where: {
            threadId: thread.id,
            role: 'user'
          },
          orderBy: { createdAt: 'asc' }
        });

        if (firstUserMessage) {
          messages = [{
            id: firstUserMessage.id,
            threadId: firstUserMessage.threadId,
            role: firstUserMessage.role as MessageRole,
            content: firstUserMessage.content,
            createdAt: firstUserMessage.createdAt,
            userId: firstUserMessage.userId
          }];
        }
      }

      return {
        ...thread,
        messageCount,
        messages
      };
    })
  );

  return threadsWithMessages as any;
}

export async function getChat(
  id: string,
  userId: string = 'anonymousGET'
): Promise<ChatThread | null> {
  console.log('hitting getChat from chat-db.ts and id is', id)

  const thread = await prisma.thread.findUnique({
    where: { id },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' }
      },
      space: {
        select: {
          name: true
        }
      }
    }
  })

  if (!thread) return null
  // Check authorization
  // if (thread.userId !== userId) {
  //   return null
  // }

  return {
    ...thread,
    messages: thread.messages.map(msg => ({
      id: msg.id,
      threadId: msg.threadId,
      role: msg.role,
      content: msg.content,
      createdAt: msg.createdAt,
      userId: userId
    })),
    currentMarkdownVersion: thread.currentMarkdownVersion?.toString() || null
  } as ChatThread
}

export async function clearChats(userId: string): Promise<boolean> {
  // Get all threads for this user
  const threads = await prisma.thread.findMany({
    where: {
      userId: userId,
      // type: 'CHAT' as ThreadType
    }
  })

  const threadIds = threads.map(thread => thread.id)

  if (threadIds.length === 0) {
    return true
  }

  // Delete all messages first
  await prisma.message.deleteMany({
    where: {
      threadId: { in: threadIds }
    }
  })

  // Then delete the threads
  await prisma.thread.deleteMany({
    where: {
      id: { in: threadIds }
    }
  })

  return true
}

export async function deleteChat(threadId: string, userId: string): Promise<boolean> {
  try {
    // Verify the thread exists and belongs to the user
    const thread = await prisma.thread.findFirst({
      where: {
        id: threadId,
        userId: userId
      }
    });

    if (!thread) {
      console.error('Thread not found or not owned by user');
      return false;
    }

    // Delete all messages in the thread first
    await prisma.message.deleteMany({
      where: {
        threadId: threadId
      }
    });

    // Then delete the thread itself
    await prisma.thread.delete({
      where: {
        id: threadId
      }
    });

    return true;
  } catch (error) {
    console.error('Error deleting chat:', error);
    return false;
  }
}

export async function saveChat(
  chat: Chat,
  userId: string
): Promise<ChatMessage> {
  const { threadId, content, role, title, type } = chat
  let thread;
  // Ensure the 'general' space exists
  let generalSpace = await prisma.space.findFirst({
    where: { name: 'general' },
    orderBy: { createdAt: 'asc' } // Ensures consistency if multiple exist
  })

  if (!generalSpace) {
    generalSpace = await prisma.space.create({
      data: {
        name: 'general',
        creatorId: userId,
      }
    })
  }

  if (!threadId) {
    throw new Error('Thread ID is required but not provided by the frontend')
  }

  // Check if the thread exists
  thread = await prisma.thread.findUnique({
    where: { id: threadId }
  })

  if (!thread) {
    // Create a new thread using the frontend-generated threadId
    thread = await prisma.thread.create({
      data: {
        id: threadId, // Must match the UUID provided by the frontend
        title: title || 'New Thread',
        spaceId: generalSpace.id,
        userId,
        type: type || 'GENERAL', // Default thread type
      }
    })
  } else {
    // Check if the user is a member of the space associated with the thread TBD
    // const isMember = await prisma.spaceMember.findFirst({
    //   where: { spaceId: thread.spaceId, userId }
    // })

    // if (!isMember) {
    //   throw new Error('Unauthorized access to thread')
    // }
  }

  let normalizedContent: string;
  if (typeof content === 'string') {
    // Preserve citation links in the format [number](url)
    normalizedContent = content;

    // If this is an assistant message, ensure citation links are preserved
    // if (role === 'assistant') {
    //   console.log('normalizing content', normalizedContent);
    //   // Convert plain text citations to markdown links
    //   normalizedContent = normalizedContent.replace(/\[(\d+)(?:\]|(?:,\s*\d+)*\])/g, (match, number) => {
    //     if (match.includes('](')) return match; // Already a link

    //     // Extract the citation number
    //     const citationNum = number.trim();
    //     const url = `https://example.com/citation/${citationNum}`;

    //     // If it's a single citation like [1], convert to [1](url)
    //     if (match === `[${citationNum}]`) {
    //       return `[${citationNum}](${url})`;
    //     }

    //     // Otherwise, it's a multi-citation like [1, 2, 3]
    //     return match;
    //   });
    // }
  } else if (Array.isArray(content)) {
    normalizedContent = content
      .map(item => (typeof item === 'string' ? item : item?.text || JSON.stringify(item)))
      .join('\n'); // Convert array to string format
  } else if (typeof content === 'object') {
    normalizedContent = JSON.stringify(content); // Convert object to string
  } else {
    normalizedContent = 'Unknown content format'; // Fallback
  }

  // Create new message in the thread
  const message = await prisma.message.create({
    data: {
      threadId: thread.id,
      content: normalizedContent,
      role: role,
      userId
    }
  })

  // Update thread's updatedAt timestamp
  await prisma.thread.update({
    where: { id: thread.id },
    data: { updatedAt: new Date() }
  })

  return {
    id: message.id,
    threadId: message.threadId,
    role: message.role as MessageRole,
    content: message.content,
    createdAt: message.createdAt,
    userId: message.userId
  }
}


export async function saveSpaceChat(
  chat: Chat,
  userId: string
): Promise<ChatMessage> {
  const { threadId, spaceId, content, role, title, markdown } = chat
  // console.log('saveSpaceChat', threadId, markdown);
  let thread;
  let space = await prisma.space.findFirst({
    where: { id: spaceId },
    orderBy: { createdAt: 'asc' }
  })

  if (!space) {
    space = await prisma.space.create({
      data: {
        name: spaceId,
        creatorId: userId,
      }
    })
  }

  if (!threadId) {
    throw new Error('Thread ID is required but not provided by the frontend')
  }

  thread = await prisma.thread.findUnique({
    where: { id: threadId }
  })

  if (!thread) {
    console.log('creating thread using', threadId, userId, space.id)
    thread = await prisma.thread.create({
      data: {
        id: threadId,
        title: title || 'New Thread',
        spaceId: space.id,
        userId,
        type: 'PRFAQ',
        markdown: markdown || '',
      }
    })
  }

  let normalizedContent: string;
  if (typeof content === 'string') {
    // Preserve citation links in the format [number](url)
    normalizedContent = content;

  } else if (Array.isArray(content)) {
    normalizedContent = content
      .map(item => (typeof item === 'string' ? item : item?.text || JSON.stringify(item)))
      .join('\n'); // Convert array to string format
  } else if (typeof content === 'object') {
    normalizedContent = JSON.stringify(content); // Convert object to string
  } else {
    normalizedContent = 'Unknown content format'; // Fallback
  }


  const message = await prisma.message.create({
    data: {
      threadId: thread.id,
      content: normalizedContent,
      role: role,
      userId
    }
  })


  const firstMessage = await prisma.message.findFirst({
    where: {
      threadId: thread.id,
      role: 'user'
    }
  })
  console.log('firstMessage', firstMessage);
  await prisma.thread.update({
    where: { id: thread.id },
    data: {
      title: firstMessage?.content || 'New Thread',
      updatedAt: new Date(),
      markdown: markdown || ''
    }
  })


  // Save markdown version only for edit functionality or @generate command
  if (markdown && markdown.trim() !== '' && thread.type === 'PRFAQ') {
    const isEditOrGenerate = 
      role === 'system' || // Edit functionality uses system role
      (role === 'user' && content?.toString().includes('@generate')); // @generate command

    if (isEditOrGenerate) {
      try {
        await saveMarkdownVersion(thread.id, markdown, userId)
      } catch (error) {
        console.error('Error saving markdown version:', error)
        // Don't throw error here to avoid breaking the main flow
      }
    }
  }

  return {
    id: message.id,
    threadId: message.threadId,
    role: message.role as MessageRole,
    content: message.content,
    createdAt: message.createdAt,
    userId: message.userId
  }
}