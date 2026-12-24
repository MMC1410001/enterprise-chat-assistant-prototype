'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { addMemberByEmail, getSpaceMembers, removeMember } from '@/lib/actions/space-members'
import { UserMinusIcon, UserPlusIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

interface AddMemberDialogProps {
  spaceId: string
  spaceName: string
  trigger?: React.ReactNode
  onSuccess?: () => void
}

export function AddMemberDialog({
  spaceId,
  spaceName,
  trigger,
  onSuccess
}: AddMemberDialogProps) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'ADMIN' | 'MEMBER'>('MEMBER')
  const [isLoading, setIsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('add')
  const [members, setMembers] = useState<any[]>([])
  const [selectedMember, setSelectedMember] = useState<string>('')

  useEffect(() => {
    if (open && activeTab === 'remove') {
      fetchMembers()
    }
  }, [open, activeTab])

  const fetchMembers = async () => {
    try {
      const memberData = await getSpaceMembers(spaceId)
      setMembers(memberData)
    } catch (error) {
      console.error('Error fetching members:', error)
      toast.error('Failed to load space members')
    }
  }

  const handleAddMember = async () => {
    if (!email) {
      toast.error('Email required')
      return
    }
    // Simple email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      toast.error('Invalid email')
      return
    }

    // Check if member already exists in the space
    const memberExists = members.some(member => 
      member.email && member.email.toLowerCase() === email.toLowerCase()
    )
    
    if (memberExists) {
      toast.error(`This member already exists in this space`)
      return
    }

    setIsLoading(true)
    console.log('addMemberByEmail', spaceId, email, role)
    try {
      const result = await addMemberByEmail({
        spaceId,
        email,
        role
      })
      console.log('result', result)
      if (result.success) {
        toast.success(`Invitation has been sent to the email address ${email}`)

        setOpen(false)
        setEmail('')
        setRole('MEMBER')

        if (onSuccess) {
          onSuccess()
        }
      } else if (!result.success && result.status == 404) {
        toast.error('User does not exist')
      } else {
        toast.error('Could not add member')
      }
    } catch (error: any) {
      console.error('Error adding member:', error)
      toast.error('Error adding member')
    } finally {
      setIsLoading(false)
    }
  }

  const handleRemoveMember = async () => {
    if (!selectedMember) {
      toast.error('Please select a member to remove')
      return
    }

    setIsLoading(true)
    try {
      const result = await removeMember(selectedMember)
      //@ts-ignore
      if (result.success) {
        //@ts-ignore
        toast.success(result.message)
        setOpen(false)
        setSelectedMember('')
        
        if (onSuccess) {
          onSuccess()
        }
      } else {
        toast.error('Could not remove member')
      }
    } catch (error: any) {
      console.error('Error removing member:', error)
      toast.error(error.message || 'Error removing member')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <UserPlusIcon className="mr-2 h-4 w-4" />
            Edit
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Manage space members</DialogTitle>
          <DialogDescription>
            Add or remove members from &quot;{spaceName}&quot;
          </DialogDescription>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="add">
              <UserPlusIcon className="mr-2 h-4 w-4" />
              Add Member
            </TabsTrigger>
            <TabsTrigger value="remove">
              <UserMinusIcon className="mr-2 h-4 w-4" />
              Remove Member
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="add" className="mt-4">
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  placeholder="colleague@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !isLoading) {
                      e.preventDefault()
                      handleAddMember()
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  The user must already have an account in the system
                </p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="role">Role</Label>
                <Select
                  value={role}
                  onValueChange={value => setRole(value as 'ADMIN' | 'MEMBER')}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MEMBER">
                      Member (can view and contribute)
                    </SelectItem>
                    <SelectItem value="ADMIN">
                      Admin (can manage space and members)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-between mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="button" onClick={handleAddMember} disabled={isLoading}>
                {isLoading ? 'Adding...' : 'Add Member'}
              </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="remove" className="mt-4">
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="member">Select member to remove</Label>
                <Select
                  value={selectedMember}
                  onValueChange={setSelectedMember}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a member" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map(member => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name || member.email} ({member.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-text-destructive">
                  This action cannot be undone
                </p>
              </div>
            </div>
            <div className="flex justify-between mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button 
                type="button" 
                variant="destructive"
                onClick={handleRemoveMember} 
                disabled={isLoading || !selectedMember}
              >
                {isLoading ? 'Removing...' : 'Remove Member'}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
