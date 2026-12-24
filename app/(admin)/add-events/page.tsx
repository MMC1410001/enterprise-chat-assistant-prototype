'use client'

import type React from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Calendar, Clock, Edit, Link, MapPin, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

interface Event {
  id: string
  title: string
  description: string
  url?: string
  location: string
  startTime: string
  endTime: string
}

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Fetch events on component mount
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await fetch('/api/v1/our-events?showAll=true')
        if (!response.ok) throw new Error('Failed to fetch events')
        const data = await response.json()
        setEvents(data)
      } catch (error) {
        toast('Failed to load events')
      } finally {
        setIsLoading(false)
      }
    }
    fetchEvents()
  }, [])

  const getTodayDateTimeLocal = () => {
    const now = new Date()
    now.setSeconds(0, 0) // Remove seconds and ms for input compatibility
    return now.toISOString().slice(0, 16)
  }

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    url: '',
    location: '',
    startTime: getTodayDateTimeLocal(),
    endTime: getTodayDateTimeLocal()
  })

  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.title || !formData.startTime || !formData.endTime) {
      toast('Please fill in all required fields.')
      return
    }
    if (formData.startTime > formData.endTime) {
      toast('Start date must be before end date.')
      return
    }

    if (formData.endTime < new Date().toISOString()) {
      toast('End date must be in the future.')
      return
    }

    try {
      const response = await fetch('/api/v1/our-events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      if (!response.ok) throw new Error('Failed to create event')

      const { event: newEvent } = await response.json()
      setEvents(prev => [...prev, newEvent])
      setFormData({
        title: '',
        description: '',
        url: '',
        location: '',
        startTime: getTodayDateTimeLocal(),
        endTime: getTodayDateTimeLocal()
      })

      toast('Event added successfully!')
    } catch (error) {
      toast('Failed to create event')
    }
  }

  const handleEdit = (event: Event) => {
    setEditingEvent(event)
    setFormData({
      title: event.title,
      description: event.description,
      url: event.url || '',
      location: event.location,
      startTime: event.startTime,
      endTime: event.endTime
    })
    setIsEditDialogOpen(true)
  }

  const handleUpdate = async () => {
    if (!editingEvent) return

    if (!formData.title || !formData.startTime || !formData.endTime) {
      toast('Please fill in all required fields.')
      return
    }

    try {
      const response = await fetch('/api/v1/our-events', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          id: editingEvent.id,
          ...formData
        })
      })

      if (!response.ok) throw new Error('Failed to update event')

      const { event: updatedEvent } = await response.json()
      setEvents(prev =>
        prev.map(event => (event.id === editingEvent.id ? updatedEvent : event))
      )

      setIsEditDialogOpen(false)
      setEditingEvent(null)
      setFormData({
        title: '',
        description: '',
        url: '',
        location: '',
        startTime: getTodayDateTimeLocal(),
        endTime: getTodayDateTimeLocal()
      })

      toast('Event updated successfully!')
    } catch (error) {
      toast('Failed to update event')
    }
  }

  const handleDelete = async (eventId: string) => {
    try {
      const response = await fetch('/api/v1/our-events', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ id: eventId })
      })

      if (!response.ok) throw new Error('Failed to delete event')

      setEvents(prev => prev.filter(event => event.id !== eventId))
      toast('Event deleted successfully!')
    } catch (error) {
      toast('Failed to delete event')
    }
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }

  const isEventOngoing = (event: Event) => {
    const now = new Date()
    return now >= new Date(event.startTime) && now <= new Date(event.endTime)
  }

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="max-w-4xl w-full mx-auto px-4 space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground">
            Event Manager acmefinance
          </h1>
          <p className="text-gray-600 mt-2">
            Create, manage, and organize events
          </p>
        </div>

        {/* Add Event Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Add New Event
            </CardTitle>
            <CardDescription>
              Fill in the details below to create a new event
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Event Title *</Label>
                  <Input
                    id="title"
                    placeholder="Enter event title"
                    value={formData.title}
                    onChange={e => handleInputChange('title', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    placeholder="Enter event location"
                    value={formData.location}
                    onChange={e =>
                      handleInputChange('location', e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Date & Time *</Label>
                  <Input
                    id="startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={e =>
                      handleInputChange('startTime', e.target.value)
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Date & Time *</Label>
                  <Input
                    id="endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={e => handleInputChange('endTime', e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="url">Event URL</Label>
                <Input
                  id="url"
                  type="url"
                  placeholder="https://example.com/event"
                  value={formData.url}
                  onChange={e => handleInputChange('url', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Enter event description"
                  value={formData.description}
                  onChange={e =>
                    handleInputChange('description', e.target.value)
                  }
                  rows={3}
                />
              </div>

              <Button type="submit" className="w-full">
                Add Event
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Events List */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold text-foreground">
            {/* {events.filter(e => isEventOngoing(e)).length} Ongoing Events */}
            All Events
          </h2>

          {isLoading ? (
            <Card>
              <CardContent className="text-center py-8">
                <p className="text-gray-500">Loading events...</p>
              </CardContent>
            </Card>
          ) : events.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <p className="text-gray-500">
                  No events found. Create your first event above!
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {events
                // .filter(e => isEventOngoing(e))
                .map(event => (
                  <Card
                    key={event.id}
                    className="hover:shadow-md transition-shadow"
                  >
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-xl">
                            {event.title}
                          </CardTitle>
                          <CardDescription className="mt-2">
                            {event.description}
                          </CardDescription>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(event)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Are you sure?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  This action cannot be undone. This will
                                  permanently delete the event "{event.title}".
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(event.id)}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Starts: {formatDateTime(event.startTime)}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          Ends: {formatDateTime(event.endTime)}
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            {event.location}
                          </div>
                        )}
                        {event.url && (
                          <div className="flex items-center gap-1">
                            <Link className="h-4 w-4" />
                            <a
                              href={event.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              Event Link
                            </a>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </div>

        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Edit Event</DialogTitle>
              <DialogDescription>
                Make changes to your event here. Click save when you're done.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-title">Event Title *</Label>
                <Input
                  id="edit-title"
                  value={formData.title}
                  onChange={e => handleInputChange('title', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-location">Location</Label>
                <Input
                  id="edit-location"
                  value={formData.location}
                  onChange={e => handleInputChange('location', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-startTime">Start Date & Time *</Label>
                  <Input
                    id="edit-startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={e =>
                      handleInputChange('startTime', e.target.value)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-endTime">End Date & Time *</Label>
                  <Input
                    id="edit-endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={e => handleInputChange('endTime', e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-url">Event URL</Label>
                <Input
                  id="edit-url"
                  type="url"
                  value={formData.url}
                  onChange={e => handleInputChange('url', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={formData.description}
                  onChange={e =>
                    handleInputChange('description', e.target.value)
                  }
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="button" onClick={handleUpdate}>
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
