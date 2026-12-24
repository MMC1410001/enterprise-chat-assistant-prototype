import { getAuthSession } from '@/lib/utils/auth';
import { supabase } from '@/lib/utils/supabase';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // Get the authenticated user session
    const session = await getAuthSession();

    // Check if user is authenticated
    // if (!session?.user?.id) {
    //   return NextResponse.json({
    //     success: false,
    //     error: "Unauthorized: You must be signed in to view space details"
    //   }, { status: 401 });
    // }

    const url = new URL(request.url);
    const spaceId = url.searchParams.get('spaceId');

    if (!spaceId) {
      return NextResponse.json({
        success: false,
        error: "Space ID is required"
      }, { status: 400 });
    }

    // Log API request for debugging with timestamp and request info
    // console.log(`[${new Date().toISOString()}] Space details API called for spaceId: ${spaceId}`, {
    //   headers: Object.fromEntries(request.headers),
    //   url: request.url,
    //   referrer: request.headers.get('referer') || 'unknown'
    // });

    // Fetch space details from Supabase
    const { data: spaceData, error: spaceError } = await supabase
      .from('spaces')
      .select('*')
      .eq('spaceid', spaceId)
      .single();

    if (spaceError) {
      console.error('Error fetching space details from Supabase:', spaceError);
      return NextResponse.json({
        success: false,
        error: "Failed to fetch space details"
      }, { status: 500 });
    }

    if (!spaceData) {
      return NextResponse.json({
        success: false,
        error: "Space not found"
      }, { status: 404 });
    }

    // Fetch documents for this space
    const { data: documents, error: documentsError } = await supabase
      .from('space_documents')
      .select('*')
      .eq('spaceid', spaceId);

    if (documentsError) {
      console.error('Error fetching documents from Supabase:', documentsError);
      // Continue anyway, just without documents
    }

    // Create the response with data
    const response = NextResponse.json({
      success: true,
      space: {
        id: spaceData.spaceid,
        title: spaceData.title,
        description: spaceData.desc,
        mode: spaceData.mode,
        details: spaceData.details || {},
        links: spaceData.links || [],
        createdAt: spaceData.created_at,
        // Add any additional metadata that might be useful for the UI
        metadata: {
          lastUpdated: spaceData.updated_at || spaceData.created_at,
          viewCount: spaceData.view_count || 0
        }
      },
      documents: documents || []
    });

    // Add stronger cache control headers to prevent excessive requests
    response.headers.set('Cache-Control', 'private, max-age=60'); // Increase cache time to 60 seconds
    response.headers.set('Surrogate-Control', 'no-store');
    response.headers.set('Vary', 'Accept, Cookie');
    response.headers.set('ETag', `"space-${spaceId}-${Date.now()}"`); // Add ETag for caching

    return response;
  } catch (error) {
    console.error("Error fetching space details:", error);
    return NextResponse.json({
      success: false,
      error: "Internal Server Error"
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Get the authenticated user session
    const session = await getAuthSession();

    // Check if user is authenticated
    // if (!session?.user?.id) {
    //   return NextResponse.json({
    //     success: false,
    //     error: "Unauthorized: You must be signed in to update space details"
    //   }, { status: 401 });
    // }

    // Parse the request body
    const body = await request.json();
    const { spaceId, details, links } = body;

    if (!spaceId) {
      return NextResponse.json({
        success: false,
        error: "Space ID is required"
      }, { status: 400 });
    }

    // Fetch the current space to check if it exists
    const { data: existingSpace, error: fetchError } = await supabase
      .from('spaces')
      .select('*')
      .eq('spaceid', spaceId)
      .single();

    if (fetchError || !existingSpace) {
      return NextResponse.json({
        success: false,
        error: "Space not found"
      }, { status: 404 });
    }

    // Prepare update data
    const updateData: any = {};

    // Update details if provided
    if (details) {
      updateData.details = {
        ...existingSpace.details,
        ...details
      };
    }

    // Update links if provided
    if (links) {
      updateData.links = links;
    }

    // Update the space in Supabase
    const { data: updatedSpace, error: updateError } = await supabase
      .from('spaces')
      .update(updateData)
      .eq('spaceid', spaceId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating space details in Supabase:', updateError);
      return NextResponse.json({
        success: false,
        error: "Failed to update space details"
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      space: {
        id: updatedSpace.spaceid,
        title: updatedSpace.title,
        description: updatedSpace.desc,
        mode: updatedSpace.mode,
        details: updatedSpace.details || {},
        links: updatedSpace.links || [],
        createdAt: updatedSpace.created_at,
        metadata: {
          lastUpdated: updatedSpace.updated_at || updatedSpace.created_at,
          viewCount: updatedSpace.view_count || 0
        }
      }
    });
  } catch (error) {
    console.error("Error updating space details:", error);
    return NextResponse.json({
      success: false,
      error: "Internal Server Error"
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get the authenticated user session
    const session = await getAuthSession();

    // Check if user is authenticated
    // if (!session?.user?.id) {
    //   return NextResponse.json({
    //     success: false,
    //     error: "Unauthorized: You must be signed in to add files or links"
    //   }, { status: 401 });
    // }

    // Parse the request body
    const body = await request.json();
    const { spaceId, fileData, linkUrl } = body;

    if (!spaceId) {
      return NextResponse.json({
        success: false,
        error: "Space ID is required"
      }, { status: 400 });
    }
    console.log('body', body);
    console.log('fileData', fileData);
    // Check if we're adding a file or a link
    if (fileData) {
      // Add file to space_documents table
      const { data: newDocument, error: documentError } = await supabase
        .from('space_documents')
        .insert([{
          spaceid: spaceId,
          filename: fileData.filename,
          filetype: fileData.filetype,
          filesize: fileData.filesize,
          fileurl: fileData.fileurl,
          //uploaded_by: session.user.id
        }])
        .select()
        .single();

      if (documentError) {
        console.error('Error adding document to Supabase:', documentError);
        return NextResponse.json({
          success: false,
          error: "Failed to add document"
        }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        document: newDocument
      });
    }
    else if (linkUrl) {
      // Fetch current space to get existing links
      const { data: existingSpace, error: fetchError } = await supabase
        .from('spaces')
        .select('links')
        .eq('spaceid', spaceId)
        .single();

      if (fetchError) {
        console.error('Error fetching space links from Supabase:', fetchError);
        return NextResponse.json({
          success: false,
          error: "Failed to fetch space links"
        }, { status: 500 });
      }

      // Add new link to existing links
      //const currentLinks = existingSpace.links || [];
      //const updatedLinks = [...currentLinks, linkUrl];

      // Update links in the space
      const { data: updatedSpace, error: updateError } = await supabase
        .from('spaces')
        //.update({ links: updatedLinks })
        //.eq('spaceid', spaceId)
        .select('links')
        .single();

      if (updateError) {
        console.error('Error updating space links in Supabase:', updateError);
        return NextResponse.json({
          success: false,
          error: "Failed to add link"
        }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        //links: updatedSpace.links
      });
    }
    else {
      return NextResponse.json({
        success: false,
        error: "Either fileData or linkUrl must be provided"
      }, { status: 400 });
    }
  } catch (error) {
    console.error("Error adding file or link:", error);
    return NextResponse.json({
      success: false,
      error: "Internal Server Error"
    }, { status: 500 });
  }
}