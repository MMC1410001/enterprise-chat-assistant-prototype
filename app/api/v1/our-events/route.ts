import prisma from '@/lib/singletons/prisma';
import { Events } from '@/lib/types';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const showAll = searchParams.get('showAll') === 'true';

  const where = showAll
    ? {}
    : {
      endTime: {
        gte: new Date()
      }
    };

  const events = await prisma.event.findMany({ where });
  return NextResponse.json(events, { status: 200 });
}

export async function POST(req: NextRequest) {
  const { title, description, url, location, startTime, endTime }: Events = await req.json();

  try {

    const createdEvent = await prisma.event.create({
      data: {
        title,
        description: description || "",
        url,
        location: location || process.env.DEFAULT_EVENT_LOCATION || "",
        startTime: new Date(startTime),
        endTime: new Date(endTime)
      },
    })
    return NextResponse.json({ message: "Event created successfully", event: createdEvent }, { status: 201 })
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Error creating event" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { id } = await req.json();

    await prisma.event.delete({
      where: { id }
    });

    return NextResponse.json({ message: "Event deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error('Error deleting event:', error);
    return NextResponse.json({ error: 'Failed to delete event', details: error }, { status: 500 });
  }
}


export async function PATCH(req: NextRequest) {
  try {
    const { id, title, description, url, location, startTime, endTime }: Partial<Events> = await req.json();

    const updatedEvent = await prisma.event.update({
      where: { id: id as string },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(url && { url }),
        ...(location && { location }),
        ...(startTime && { startTime: new Date(startTime) }),
        ...(endTime && { endTime: new Date(endTime) })
      },
    });

    return NextResponse.json({ message: "Event updated successfully", event: updatedEvent }, { status: 200 });
  } catch (error) {
    console.error('Error updating event:', error);
    return NextResponse.json({ error: 'Failed to update event', details: error }, { status: 500 });
  }
}
