'use server'

import { PrismaClient } from '@prisma/client'
import axios from 'axios'
import { revalidatePath } from 'next/cache'
import { getAuthSession } from '../utils/auth'

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error'] : ['error']
})

export interface AddMemberParams {
  spaceId: string
  email: string
  role?: 'ADMIN' | 'MEMBER'
}

export interface AddMemberResult {
  success: boolean
  message: string
  status?: number
  userId?: string
  email?: string
  role?: string
}

/**
 * Add a user to a space by email
 */
export async function addMemberByEmail(params: AddMemberParams): Promise<AddMemberResult> {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to add members')
  }

  const { spaceId, email, role = 'MEMBER' } = params

  // Check if the current user is an admin of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId,
      role: 'ADMIN'
    },
    include: {
      user: {
        select: {
          name: true,
          email: true
        }
      }
    }
  })

  if (!membership) {
    throw new Error('Unauthorized: You must be an admin of the space to add members')
  }

  // Check if the space exists
  const space = await prisma.space.findUnique({
    where: { id: spaceId },
    select: {
      id: true,
      name: true
    }
  })

  if (!space) {
    throw new Error('Space not found')
  }

  // Find the user by email
  const userToAdd = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true
    }
  })

  if (!userToAdd) {
    return {
      success: false,
      status: 404,
      message: `User with email ${email} not found. They need to sign up first.`
    }
  }

  // Check if the user is already a member of the space
  const existingMembership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId: userToAdd.id
    }
  })

  if (existingMembership) {
    return {
      success: false,
      message: `User ${email} is already a member of this space`,
      userId: userToAdd.id,
      email,
      role: existingMembership.role
    }
  }

  // Add the user to the space
  const newMembership = await prisma.spaceMember.create({
    data: {
      userId: userToAdd.id,
      spaceId,
      role
    }
  })

  // Send an invite email to the member
  try {
    const emailApiUrl = `${process.env.NETCORE_HOST}/api/netcore/email`
    const data = {
      variables: [membership?.user.name, email, space?.name, role, process.env.NEXTAUTH_URL, email, process.env.NEXTAUTH_URL], // Customize as needed
      templateId: +(process.env.TEMPLATE_SEND_EMAIL_INVITE ?? (() => { console.log('TEMPLATE_SEND_EMAIL_INVITE is not defined'); })()),
      to: [{ email, name: userToAdd.name }],
    }

    const response = await axios.post(emailApiUrl, data, {
      auth: {
        username: process.env.NETCORE_USERNAME!,
        password: process.env.NETCORE_PASSWORD!
      },
      headers: {
        'source': 'acmeassist'
      }
    })
    if (response.status === 200) {
      console.log('Email sent successfully:', response.data)
    } else {
      console.error('Failed to send email:', response.data)
    }
  } catch (error) {
    console.error('Error sending email:', error)
  }

  // Revalidate the space page to reflect the changes
  revalidatePath(`/spaces/${spaceId}`)

  return {
    success: true,
    message: `User ${email} has been added to the space as a ${role.toLowerCase()}`,
    userId: userToAdd.id,
    email,
    role: newMembership.role
  }
}

/**
 * Get all members of a space
 */
export async function getSpaceMembers(spaceId: string) {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to view space members')
  }

  // Check if the user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    throw new Error('Unauthorized: You must be a member of the space to view its members')
  }

  // Get all members of the space with user details
  const members = await prisma.spaceMember.findMany({
    where: { spaceId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true
        }
      }
    },
    orderBy: [
      { role: 'asc' }, // ADMIN first, then MEMBER
      { user: { name: 'asc' } } // Then alphabetically by name
    ]
  })

  return members.map(member => ({
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    image: member.user.image,
    role: member.role,
    joinedAt: member.joinedAt,
  }))
}

/**
 * Update a member's role in a space
 */
export async function updateMemberRole(memberId: string, newRole: 'ADMIN' | 'MEMBER') {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to update member roles')
  }

  // Get the member to update
  const memberToUpdate = await prisma.spaceMember.findUnique({
    where: { id: memberId },
    include: {
      user: {
        select: {
          name: true,
          email: true
        }
      }
    }
  })

  if (!memberToUpdate) {
    throw new Error('Member not found')
  }

  // Check if the current user is an admin of the space
  const currentUserMembership = await prisma.spaceMember.findFirst({
    where: {
      spaceId: memberToUpdate.spaceId,
      userId,
      role: 'ADMIN'
    }
  })

  if (!currentUserMembership) {
    throw new Error('Unauthorized: You must be an admin of the space to update member roles')
  }

  // Prevent users from changing their own role
  if (memberToUpdate.userId === userId) {
    throw new Error('You cannot change your own role')
  }

  // Update the member's role
  const updatedMember = await prisma.spaceMember.update({
    where: { id: memberId },
    data: { role: newRole }
  })

  // Revalidate the space page to reflect the changes
  revalidatePath(`/spaces/${memberToUpdate.spaceId}`)

  return {
    success: true,
    message: `${memberToUpdate.user.name || memberToUpdate.user.email}'s role has been updated to ${newRole.toLowerCase()}`,
    memberId,
    role: updatedMember.role
  }
}

/**
 * Remove a member from a space
 */
export async function removeMember(memberId: string) {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to remove members')
  }

  // Get the member to remove
  const memberToRemove = await prisma.spaceMember.findUnique({
    where: { id: memberId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  })

  if (!memberToRemove) {
    throw new Error('Member not found')
  }

  // Check if the current user is an admin of the space
  const currentUserMembership = await prisma.spaceMember.findFirst({
    where: {
      spaceId: memberToRemove.spaceId,
      userId,
      role: 'ADMIN'
    }
  })

  if (!currentUserMembership) {
    throw new Error('Unauthorized: You must be an admin of the space to remove members')
  }

  // Prevent users from removing themselves
  if (memberToRemove.userId === userId) {
    console.warn('User is attempting to remove themselves from the space');
    return
  }

  // Remove the member
  await prisma.spaceMember.delete({
    where: { id: memberId }
  })

  // Revalidate the space page to reflect the changes
  revalidatePath(`/spaces/${memberToRemove.spaceId}`)

  return {
    success: true,
    message: `${memberToRemove.user.name || memberToRemove.user.email} has been removed from the space`,
    memberId,
    userId: memberToRemove.user.id
  }
}

/**
 * Leave a space (remove yourself)
 */
export async function leaveSpace(spaceId: string) {
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id

  if (!userId) {
    throw new Error('Unauthorized: You must be signed in to leave a space')
  }

  // Check if the user is a member of the space
  const membership = await prisma.spaceMember.findFirst({
    where: {
      spaceId,
      userId
    }
  })

  if (!membership) {
    throw new Error('You are not a member of this space')
  }

  // Check if the user is the only admin
  if (membership.role === 'ADMIN') {
    const adminCount = await prisma.spaceMember.count({
      where: {
        spaceId,
        role: 'ADMIN'
      }
    })

    if (adminCount === 1) {
      throw new Error('You cannot leave the space as you are the only admin. Please promote another member to admin first.')
    }
  }

  // Remove the membership
  await prisma.spaceMember.delete({
    where: { id: membership.id }
  })

  // Revalidate the spaces page
  revalidatePath('/spaces')

  return {
    success: true,
    message: 'You have left the space',
    spaceId
  }
}