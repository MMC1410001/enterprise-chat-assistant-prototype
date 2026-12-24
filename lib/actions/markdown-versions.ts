'use server'

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error'] : ['error']
})

export interface MarkdownVersionData {
    id: string
    content: string
    version: number
    createdAt: Date
    updatedAt: Date
    threadId: string
    createdById: string
}

export async function saveMarkdownVersion(
    threadId: string,
    content: string,
    userId: string
): Promise<MarkdownVersionData> {
    console.log('saveMarkdownVersion called with:', { threadId, contentLength: content.length, userId })
    try {
        // Get the current thread to check existing versions
        const thread = await prisma.thread.findUnique({
            where: { id: threadId },
            include: {
                markdownVersions: {
                    orderBy: { version: 'desc' }
                }
            }
        })

        if (!thread) {
            console.error('Thread not found for id:', threadId)
            throw new Error('Thread not found')
        }
        console.log('Thread found:', { id: thread.id, type: thread.type, existingVersionsCount: thread.markdownVersions.length })

        // Determine the next version number
        const nextVersion = thread.markdownVersions.length > 0
            ? thread.markdownVersions[0].version + 1
            : 1

        console.log('Next version will be:', nextVersion)

        // Get all existing versions
        const allVersions = await prisma.markdownVersion.findMany({
            where: { threadId },
            orderBy: { version: 'desc' }
        })

        console.log('All existing versions:', allVersions.map(v => ({ id: v.id, version: v.version })))

        // If we have more than 3 versions (original + 2 rotating)
        if (allVersions.length >= 3) {
            // Keep version 1 (original) and delete the older of the rotating versions
            const versionsToDelete = allVersions
                .filter(v => v.version !== 1) // Never delete version 1 (original)
                .slice(1) // Keep the most recent rotating version

            console.log('Deleting old versions:', versionsToDelete.map(v => ({ id: v.id, version: v.version })))
            for (const versionToDelete of versionsToDelete) {
                await prisma.markdownVersion.delete({
                    where: { id: versionToDelete.id }
                })
                console.log('Deleted version:', versionToDelete.version)
            }
        }

        // Create the new version
        console.log('Creating new version with data:', { version: nextVersion, threadId, createdById: userId })
        const newVersion = await prisma.markdownVersion.create({
            data: {
                content,
                version: nextVersion,
                threadId,
                createdById: userId
            }
        })

        console.log('New version created:', { id: newVersion.id, version: newVersion.version })

        // Update the thread's current version and markdown content
        console.log('Updating thread with current version:', nextVersion)
        await prisma.thread.update({
            where: { id: threadId },
            data: {
                currentMarkdownVersion: nextVersion,
                markdown: content
            }
        })

        console.log('Thread updated successfully')

        const result = {
            id: newVersion.id,
            content: newVersion.content,
            version: newVersion.version,
            createdAt: newVersion.createdAt,
            updatedAt: newVersion.updatedAt,
            threadId: newVersion.threadId,
            createdById: newVersion.createdById
        }

        console.log('saveMarkdownVersion completed successfully:', { id: result.id, version: result.version })
        return result
    } catch (error) {
        console.error('Error saving markdown version:', error)
        throw error
    }
}

export async function getMarkdownVersions(threadId: string): Promise<MarkdownVersionData[]> {
    console.log('getMarkdownVersions called with threadId:', threadId)
    try {
        const versions = await prisma.markdownVersion.findMany({
            where: { threadId },
            orderBy: { version: 'desc' } // Get all versions
        })

        console.log('Found versions:', versions.map(v => ({ id: v.id, version: v.version, contentLength: v.content.length })))

        const result = versions.map(version => ({
            id: version.id,
            content: version.content,
            version: version.version,
            createdAt: version.createdAt,
            updatedAt: version.updatedAt,
            threadId: version.threadId,
            createdById: version.createdById
        }))

        console.log('getMarkdownVersions completed, returning', result.length, 'versions')
        return result
    } catch (error) {
        console.error('Error getting markdown versions:', error)
        throw error
    }
}

export async function revertToMarkdownVersion(
    threadId: string,
    versionId: string,
    userId: string
): Promise<MarkdownVersionData> {
    console.log('revertToMarkdownVersion called with:', { threadId, versionId, userId })
    try {
        // Get the version to revert to
        console.log('Finding version to revert to:', versionId)
        const versionToRevert = await prisma.markdownVersion.findUnique({
            where: { id: versionId }
        })

        if (!versionToRevert) {
            console.error('Version not found:', versionId)
            throw new Error('Version not found')
        }

        if (versionToRevert.threadId !== threadId) {
            console.error('Version does not belong to thread:', { versionThreadId: versionToRevert.threadId, requestedThreadId: threadId })
            throw new Error('Version does not belong to this thread')
        }

        console.log('Version to revert found:', { id: versionToRevert.id, version: versionToRevert.version, contentLength: versionToRevert.content.length })

        // Create a new version with the reverted content
        console.log('Creating new version with reverted content')
        const newVersion = await saveMarkdownVersion(threadId, versionToRevert.content, userId)



        console.log('revertToMarkdownVersion completed successfully:', { newVersionId: newVersion.id, newVersion: newVersion.version })
        return newVersion
    } catch (error) {
        console.error('Error reverting to markdown version:', error)
        throw error
    }
}

export async function getCurrentMarkdownVersion(threadId: string): Promise<MarkdownVersionData | null> {
    console.log('getCurrentMarkdownVersion called with threadId:', threadId)
    try {
        const thread = await prisma.thread.findUnique({
            where: { id: threadId }
        })

        if (!thread) {
            console.log('Thread not found:', threadId)
            return null
        }

        console.log('Thread found:', { id: thread.id, currentMarkdownVersion: thread.currentMarkdownVersion })

        const currentVersion = await prisma.markdownVersion.findFirst({
            where: {
                threadId,
                version: thread.currentMarkdownVersion || 1
            }
        })

        if (!currentVersion) {
            console.log('Current version not found for thread:', threadId, 'version:', thread.currentMarkdownVersion || 1)
            return null
        }

        console.log('Current version found:', { id: currentVersion.id, version: currentVersion.version })

        const result = {
            id: currentVersion.id,
            content: currentVersion.content,
            version: currentVersion.version,
            createdAt: currentVersion.createdAt,
            updatedAt: currentVersion.updatedAt,
            threadId: currentVersion.threadId,
            createdById: currentVersion.createdById
        }

        console.log('getCurrentMarkdownVersion completed successfully')
        return result
    } catch (error) {
        console.error('Error getting current markdown version:', error)
        return null
    }
}