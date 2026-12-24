// app/[spaceId]/[threadId]/page.tsx
import PrFaqModule from "@/components/pr-faq-module";
import { PRFAQView } from "@/components/prfaq-view";
import { getChat } from "@/lib/actions/chat-db";
import { convertToUIMessages } from "@/lib/utils";
import { getAuthSession } from "@/lib/utils/auth";
import { notFound } from "next/navigation";

export default async function ThreadPage({
  params
}) {
  const session = await getAuthSession();
  const { threadId, spaceId} = process.env.NODE_ENV === 'development' ? await params : params;

  const thread = await getChat(threadId, session?.user?.id);

  const isOwner = thread?.userId === session?.user?.id;
  
  if (!thread) {
    notFound();
  }

  // Convert messages
  const savedMessages = convertToUIMessages(thread.messages || []);
  
  // Check if PRFAQ thread
  const isPRFAQ = thread.type === 'PRFAQ';
  console.log('isPRFAQ', isPRFAQ);
  
  // Extract PRFAQ data
  let prfaqData = null;
  if (isPRFAQ && thread.messages?.length) {
    const systemMessage = thread.messages.find(msg => msg.role === 'SYSTEM');
    if (systemMessage) {
      try {
        const parsedContent = JSON.parse(systemMessage.content);
        if (parsedContent.type === 'PRFAQ_METADATA') {
          prfaqData = {
            problemStatement: parsedContent.problemStatement,
            solution: parsedContent.solution,
            links: parsedContent.links,
            fileNames: parsedContent.fileNames
          };
        }
      } catch (error) {
        console.error('Failed to parse PRFAQ data:', error);
      }
    }
  }

  return (
    <>
      {isPRFAQ && prfaqData ? (
        <div className="pt-16">
          <PRFAQView data={prfaqData} threadId={threadId} />
        </div>
      ) : (
          <PrFaqModule
            threadId={threadId}
            spaceId={spaceId}
            initialMessages={savedMessages}
            initialMarkdown={thread.markdown}
            isOwner={isOwner}
            spaceName={thread.space.name}
            currentMarkdownVersion={thread.currentMarkdownVersion}
          />
      )}
    </>
  );
}