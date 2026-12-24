'use server'

import { PrismaClient } from '@prisma/client'
import { generateId } from 'ai'
import { revalidatePath } from 'next/cache'
import { getAuthSession } from '../utils/auth'
import { supabase } from '../utils/supabase'

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error'] : ['error']
})

export interface SpaceData {
  id: string
  name: string
  description?: string | null
  createdAt: Date
  updatedAt: Date
  creatorId: string
  mode: string
  threadCount: number
}

export interface PRFAQData {
  prfaqTopic: string
  problemStatement: string
  solution: string
  thoughts: string
  links?: string[]
  fileNames?: string[]
}

export interface CreateSpaceParams {
  name: string
  spaceid: string
  description?: string
  mode: 'PRIVATE' | 'PUBLIC' | 'TEAM' | 'PRFAQ'
  prfaqData?: PRFAQData
}

export interface CreateThreadParams {
  title: string
  spaceId: string
  type?: string
}

// Create a new space
export async function createSpace(params: CreateSpaceParams): Promise<SpaceData> {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to create a space')
  }

  const { name, description, mode, prfaqData } = params

  // Create the space
  const space = await prisma.space.create({
    data: {
      name,
      description,
      creatorId: userId,
      members: {
        create: {
          userId,
          role: 'ADMIN'
        }
      }
    }
  })

  // Update user's createdSpaces array
  await prisma.user.update({
    where: { id: userId },
    data: {
      createdSpaces: {
        push: space.id
      }
    }
  })


  // Store space data in Supabase
  let supabaseSpaceData: any = {
    //id: space.id,
    title: name,
    desc: description || '',
    mode: mode,
    spaceid: space.id,
    meta: {
      spaceid: space.id,
      spacename: name // Keep the original MongoDB ID in meta
    }
  };

  // If it's a PRFAQ space, add PRFAQ data and create a thread
  if (mode === 'PRFAQ' && prfaqData) {
    // Add PRFAQ details to Supabase space data
    supabaseSpaceData.details = {
      prfaqTopic: prfaqData.prfaqTopic,
      problemStatement: prfaqData.problemStatement,
      solution: prfaqData.solution,
      thoughts: prfaqData.thoughts
    };

    // Add links if provided
    if (prfaqData.links && prfaqData.links.length > 0) {
      supabaseSpaceData.links = prfaqData.links.filter(link => link.trim() !== '');
    }

    // Create a thread for the PRFAQ content in MongoDB
    // const threadId = generateId()
    // await prisma.thread.create({
    //   data: {
    //     id: threadId,
    //     title: `PRFAQ: ${name}`,
    //     type: 'PRFAQ',
    //     spaceId: space.id,
    //     userId: userId,
    //     messages: {
    //       create: [
    //         {
    //           userId: userId,
    //           role: 'SYSTEM',
    //           content: JSON.stringify({
    //             type: 'PRFAQ_METADATA',
    //             problemStatement: prfaqData.problemStatement,
    //             solution: prfaqData.solution,
    //             links: prfaqData.links || [],
    //             fileNames: prfaqData.fileNames || []
    //           })
    //         }
    //       ]
    //     }
    //   }
    // })
  }

  // Insert space data into Supabase
  const { data: supabaseSpace, error } = await supabase
    .from('spaces')
    .insert([supabaseSpaceData])
    .select();


  if (error) {
    console.error('Error storing space in Supabase:', error);
    // Continue anyway since we have the MongoDB data
  }

  revalidatePath('/spaces')

  return {
    ...space,
    mode: mode || 'PRIVATE', // Include the mode in the return value even though it's not stored in the database
    threadCount: mode === 'PRFAQ' ? 1 : 0
  }
}

// Get spaces for a user
export async function getUserSpaces(userId: string): Promise<SpaceData[]> {
  const session = await getAuthSession()
  // @ts-ignore
  if (session?.user?.id !== userId) {
    throw new Error('Unauthorized: You can only view your own spaces')
  }

  // Get spaces where user is a member
  const spaceMemberships = await prisma.spaceMember.findMany({
    where: { userId },
    include: {
      space: true
    }
  })
  // Get thread counts for each space
  const spacesWithThreadCounts = await Promise.all(
    spaceMemberships.map(async (membership) => {
      const threadCount = await prisma.thread.count({
        where: { spaceId: membership.spaceId }
      })

      return {
        ...membership.space,
        mode: 'PRIVATE', // Default mode, update if you add mode to Space model
        threadCount
      }
    })
  )

  return spacesWithThreadCounts
}

// Get a single space by ID
export async function getSpace(spaceId: string): Promise<SpaceData | null> {

  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to view a space')
  }

  // Check if user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    // For now, let's check if the space is public (you'd need to add a mode field to Space model)
    const space = await prisma.space.findUnique({
      where: { id: spaceId }
    })

    // If not a member and not public, deny access
    if (!space) {
      return null
    }
  }

  const space = await prisma.space.findUnique({
    where: { id: spaceId }
  })

  if (!space) {
    return null
  }

  const threadCount = await prisma.thread.count({
    where: { spaceId }
  })

  return {
    ...space,
    mode: 'PRIVATE', // Default mode, update if you add mode to Space model
    threadCount
  }
}

// Get all space data in a single call to reduce multiple POST requests
export async function getSpaceAllData(spaceId: string): Promise<{
  space: SpaceData | null,
  threads: any[],
  members: any[]
}> {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to view a space')
  }

  // Check if user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    // For now, let's check if the space is public
    const space = await prisma.space.findUnique({
      where: { id: spaceId }
    })

    // If not a member and not public, deny access
    if (!space) {
      return { space: null, threads: [], members: [] }
    }
  }

  // Get space data
  const space = await prisma.space.findUnique({
    where: { id: spaceId }
  })

  if (!space) {
    return { space: null, threads: [], members: [] }
  }

  const threadCount = await prisma.thread.count({
    where: { spaceId }
  })

  const spaceData = {
    ...space,
    mode: 'PRIVATE', // Default mode, update if you add mode to Space model
    threadCount
  }

  // Get threads
  const threads = await prisma.thread.findMany({
    where: { spaceId },
    orderBy: { updatedAt: 'desc' },
    include: {
      user: {
        select: {
          name: true,
          image: true
        }
      }
    }
  })

  // Get message counts for each thread
  const threadsWithMessageCounts = await Promise.all(
    threads.map(async (thread) => {

      const messageCount = await prisma.message.count({
        where: { threadId: thread.id }
      })

      // Get the last message for each thread
      const lastMessage = await prisma.message.findFirst({
        where: {
          threadId: thread.id,
          role: 'user'
        },
        orderBy: { createdAt: 'desc' },
        select: {
          createdAt: true,
          content: true,
          role: true,
          user: {
            select: {
              name: true,
              image: true
            }
          }
        }
      })

      return {
        ...thread,
        messageCount,
        lastMessage
      }
    })
  )

  // Get members
  const members = await prisma.spaceMember.findMany({
    where: { spaceId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          image: true,
          email: true
        }
      }
    }
  })

  const formattedMembers = members.map(member => ({
    id: member.user.id,
    name: member.user.name,
    email: member.user.email,
    image: member.user.image,
    role: member.role,
    joinedAt: member.joinedAt
  }))

  return {
    space: spaceData,
    threads: threadsWithMessageCounts,
    members: formattedMembers
  }
}

// Create a new thread in a space
export async function createThread(params: CreateThreadParams): Promise<any> {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to create a thread')
  }

  const { title, spaceId, type = 'PRFAQ' } = params

  // Check if user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    throw new Error('Unauthorized: You must be a member of the space to create a thread')
  }

  // Generate a unique ID for the thread
  const threadId = generateId(12)

  const thread = await prisma.thread.create({
    data: {
      id: threadId,
      title,
      type,
      spaceId,
      userId
    }
  })

  revalidatePath(`/spaces/${spaceId}`)

  return thread
}

// Get threads for a space
export async function getSpaceThreads(spaceId: string): Promise<any[]> {

  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to view threads')
  }

  // Check if user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    throw new Error('Unauthorized: You must be a member of the space to view threads')
  }

  const threads = await prisma.thread.findMany({
    where: { spaceId },
    orderBy: { updatedAt: 'desc' },
    include: {
      user: {
        select: {
          name: true,
          image: true
        }
      }
    }
  })

  // Get message counts for each thread
  const threadsWithMessageCounts = await Promise.all(
    threads.map(async (thread) => {

      const messageCount = await prisma.message.count({
        where: { threadId: thread.id }
      })

      // Get the last message for each thread
      const lastMessage = await prisma.message.findFirst({
        where: {
          threadId: thread.id,
          role: 'user'
        },
        orderBy: { createdAt: 'desc' },
        select: {
          createdAt: true,
          content: true,
          role: true,
          user: {
            select: {
              name: true,
              image: true
            }
          }
        }
      })


      return {
        ...thread,
        messageCount,
        lastMessage
      }
    })
  )

  return threadsWithMessageCounts
}

// Get space members
export async function getSpaceMembers(spaceId: string): Promise<any[]> {


  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to view members')
  }

  // Check if user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    throw new Error('Unauthorized: You must be a member of the space to view members')
  }

  const members = await prisma.spaceMember.findMany({
    where: { spaceId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          image: true,
          email: true
        }
      }
    }
  })
  const formattedMembers = members.map(member => ({
    id: member.user.id,
    name: member.user.name,
    email: member.user.email,
    image: member.user.image,
    role: member.role,
    joinedAt: member.joinedAt
  }))

  return formattedMembers
}

// Remove a member from a space
export async function removeMember(memberId: string): Promise<{ success: boolean; error?: string }> {
  try {
    await prisma.spaceMember.delete({
      where: { id: memberId },
    });
    return { success: true };
  } catch (error) {
    console.error('Error removing member:', error);
    return { success: false, error: 'Failed to remove member' };
  }
}

// Delete a thread
export async function deleteThread(threadId: string): Promise<boolean> {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to delete a thread')
  }

  // Get the thread
  const thread = await prisma.thread.findUnique({
    where: { id: threadId },
    include: { space: true }
  })

  if (!thread) {
    throw new Error('Thread not found')
  }

  // Check if user is the creator of the thread or an admin of the space
  const isThreadCreator = thread.userId === userId

  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId: thread.spaceId,
      userId,
    }
  })

  const isSpaceAdmin = membership?.role === 'ADMIN'

  if (!isThreadCreator && !isSpaceAdmin) {
    throw new Error('Unauthorized: You must be the thread creator or a space admin to delete it')
  }

  try {
    // Start a transaction to ensure all related data is deleted
    await prisma.$transaction(async (tx) => {
      // 1. Delete all messages in the thread
      await tx.message.deleteMany({
        where: { threadId }
      })

      // 2. Delete the thread itself
      await tx.thread.delete({
        where: { id: threadId }
      })
    })

    // Revalidate paths to update UI
    revalidatePath(`/spaces/${thread.spaceId}`)

    return true
  } catch (error) {
    console.error('Error deleting thread:', error)
    throw new Error('Failed to delete thread')
  }
}

// Delete a space
export async function deleteSpace(spaceId: string): Promise<boolean> {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to delete a space')
  }

  // Check if user is an admin of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId,
      role: 'ADMIN'
    }
  })

  if (!membership) {
    throw new Error('Unauthorized: You must be an admin of the space to delete it')
  }

  try {
    // Start a transaction to ensure all related data is deleted
    await prisma.$transaction(async (tx) => {
      // 1. Delete all messages in all threads in the space
      const threads = await tx.thread.findMany({
        where: { spaceId },
        select: { id: true }
      })

      const threadIds = threads.map(thread => thread.id)

      if (threadIds.length > 0) {
        await tx.message.deleteMany({
          where: { threadId: { in: threadIds } }
        })
      }

      // 2. Delete all threads in the space
      await tx.thread.deleteMany({
        where: { spaceId }
      })

      // 3. Delete all space members
      await tx.spaceMember.deleteMany({
        where: { spaceId }
      })

      // 4. Delete the space itself
      await tx.space.delete({
        where: { id: spaceId }
      })

      // 5. Remove the space from user's createdSpaces array
      await tx.user.update({
        where: { id: userId },
        data: {
          createdSpaces: {
            set: await tx.user.findUnique({ where: { id: userId } })
              .then(user => user?.createdSpaces.filter(id => id !== spaceId) || [])
          }
        }
      })
    })

    // Delete from Supabase as well
    const { error } = await supabase
      .from('spaces')
      .delete()
      .eq('spaceid', spaceId)

    if (error) {
      console.error('Error deleting space from Supabase:', error)
      // Continue anyway since we've deleted from MongoDB
    }

    // Also delete any documents associated with this space
    const { error: docsError } = await supabase
      .from('space_documents')
      .delete()
      .eq('spaceid', spaceId)

    if (docsError) {
      console.error('Error deleting space documents from Supabase:', docsError)
      // Continue anyway
    }

    // Revalidate paths to update UI
    revalidatePath('/spaces')
    revalidatePath('/')

    return true
  } catch (error) {
    console.error('Error deleting space:', error)
    throw new Error('Failed to delete space')
  }
}