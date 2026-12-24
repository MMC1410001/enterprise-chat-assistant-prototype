import { SpaceView } from "@/components/space-view";
import { getSpaceAllData } from "@/lib/actions/space";
import { getAuthSession } from "@/lib/utils/auth";
import { notFound, redirect } from "next/navigation";

interface SpacePageProps {
  params: {
    spaceId: string;
  };
}

export default async function SpacePage({ params }: any) {
  const session = await getAuthSession();
  const { spaceId } = process.env.ENV === 'production' ? params : await params;

  if (!session?.user) {
    redirect('/sign-in');
  }

  try {
    const { space, threads, members } = await getSpaceAllData(spaceId);
    if (!space) {
      notFound();
    }

    return (
      <SpaceView 
        space={space}
        threads={threads}
        members={members}
        spaceId={spaceId}
      />
    );
  } catch (error) {
    console.error("Error loading space:", error);
    notFound();
  }
}