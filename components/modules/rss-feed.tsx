"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { RSS } from "@/lib/types";
import { etNewsLetterURL } from "@/lib/constants/values";



export default function RSSFeedComponent() {
  const [feeds, setFeeds] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [hasFailedRSS, setHasFailed] = useState<boolean>(false);

  useEffect(() => {
    const fetchFeeds = async () => {
      setLoading(true);
      try {
        const response = await fetch("/api/v1/rss");
        const data = await response.json();
        setFeeds(data);
      } catch (error) {
        setHasFailed(true);
        console.error("Failed to fetch RSS feeds:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchFeeds();
  }, []);

  const feedTitles = Object.keys(feeds);

  if (!loading && hasFailedRSS) {
    return <></>
  }

  return (
    <div className="py-6 h-[300px]">
      <h2 className="text-lg font-bold mb-4">Latest News</h2>
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue={feedTitles[0]} className="w-full">
          <TabsList>
            {feedTitles.map(title => (
              <TabsTrigger key={title} value={title}>
                {title}
              </TabsTrigger>
            ))}
            <TabsTrigger value={"See more"} onClick={()=> {
              window.open(etNewsLetterURL, '_blank');
            }}>See more</TabsTrigger>
          </TabsList>
          {feedTitles.map(title => (
            <TabsContent key={title} value={title}>
              <ScrollArea className="h-[230px]">
                <div className="space-y-4">
                  {feeds[title]?.slice(0, 5).map((item: RSS, index: number) => (
                    <Card key={index}>
                      <CardContent className="p-2 px-5">
                        <a href={item.link} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-primary/80 hover:underline">
                          {item.title}
                        </a>
                        <p className="text-xs text-gray-500 mt-1">{new Date(item.date).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
