'use client'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { getSpaceMembers, removeMember, updateMemberRole } from '@/lib/actions/space-members'
import { useToast } from '@/lib/hooks/use-toast'
import { MoreHorizontalIcon, ShieldIcon } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

interface SpaceMember {
  id: string
  userId: string
  name: string | null
  email: string | null
  image: string | null
  role: string
  joinedAt: string | Date
}

interface SpaceMembersListProps {
  spaceId: string
}

export function SpaceMembersList({ spaceId }: SpaceMembersListProps) {
  const [members, setMembers] = useState<SpaceMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const { data: session } = useSession()
  
  const fetchMembers = async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const memberdata = await getSpaceMembers(spaceId)
      // Ensure the data matches our interface
      setMembers(memberdata);
    } catch (err: any) {
      console.error('Error fetching members:', err)
      setError(err.message || 'Failed to load space members')
      toast({
        title: 'Error',
        description: 'Failed to load space members',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchMembers()
  }, [spaceId])

  const handleUpdateRole = async (memberId: string, newRole: 'ADMIN' | 'MEMBER') => {
    try {
      const result = await updateMemberRole(memberId, newRole)
      
      if (result.success) {
        // Update the local state
        setMembers(members.map(member => 
          member.id === memberId ? { ...member, role: newRole } : member
        ))
        
        toast({
          title: 'Role updated',
          description: result.message
        })
      }
    } catch (err: any) {
      console.error('Error updating role:', err)
      toast({
        title: 'Error',
        description: err.message || 'Failed to update role',
        variant: 'destructive'
      })
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('Are you sure you want to remove this member from the space?')) {
      return
    }
    
    try {
      const result = await removeMember(memberId)
      
      // @ts-ignore
      if (result.success) {
        // Update the local state
        setMembers(members.filter(member => member.id !== memberId))
        
        toast({
          title: 'Member removed',
          // @ts-ignore
          description: result.message
        })
      }
    } catch (err: any) {
      console.error('Error removing member:', err)
      toast({
        title: 'Error',
        description: err.message || 'Failed to remove member',
        variant: 'destructive'
      })
    }
  }

  // Check if current user is an admin
  const isCurrentUserAdmin = members.some(
    member => member.userId === session?.user?.id && member.role === 'ADMIN'
  )

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Space Members</CardTitle>
          <CardDescription>Loading members...</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Space Members</CardTitle>
          <CardDescription className="text-destructive">{error}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Space Members</CardTitle>
        <CardDescription>
          {members.length} member{members.length !== 1 ? 's' : ''} in this space
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between p-3 border rounded-md"
            >
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={member.image || undefined} />
                  <AvatarFallback>
                    {member.name ? member.name.charAt(0).toUpperCase() : 'U'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium flex items-center gap-2">
                    {member.name || member.email || 'Unknown user'}
                    {member.role === 'ADMIN' && (
                      <ShieldIcon className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground flex items-center gap-1">
                    {member.role === 'ADMIN' ? 'Admin' : 'Member'}
                    <span className="mx-1">•</span>
                    {/* <span>Joined {formatDistanceToNow(
                      member.joinedAt instanceof Date ? member.joinedAt : new Date(member.joinedAt), 
                      { addSuffix: true }
                    )}</span> */}
                  </div>
                </div>
              </div>
              
              {isCurrentUserAdmin && member.userId !== session?.user?.id && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontalIcon className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => handleUpdateRole(
                        member.id, 
                        member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'
                      )}
                    >
                      {member.role === 'ADMIN' ? 'Change to Member' : 'Promote to Admin'}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => handleRemoveMember(member.id)}
                    >
                      Remove from Space
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}