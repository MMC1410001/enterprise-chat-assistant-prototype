import { RSS } from '@/lib/types'
import { NextResponse } from 'next/server'
import Parser from 'rss-parser'

const parser = new Parser()

const rssFeeds = [
  {
    url: 'https://api.example.com/rss/topstories',
    title: 'Top Stories'
  },
  // {
  //   url: 'https://api.example.com/rss/fintech',
  //   title: 'FinTech'
  // },
  // {
  //   url: 'https://api.example.com/rss/financial-services',
  //   title: 'Financial Services'
  // },
  // {
  //   url: 'https://api.example.com/rss/insurance',
  //   title: 'Insurance'
  // },
  // {
  //   url: "https://api.example.com/rss/policy",
  //   title: "Policy"
  // }
]

export const revalidate = 36000;

export async function GET() {
  try {
    const res = {} as { [key: string]: Array<RSS> }
    for (const feed of rssFeeds) {
      const parsed = await parser.parseURL(feed.url)
      res[feed.title] = parsed.items.map(item => ({
        title: item.title,
        link: item.link,
        description: item.description,
        date: item.pubDate ? new Date(item.pubDate) : null
      }))
    }
    return NextResponse.json(res, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=36000, stale-while-revalidate=3600'
      }
    })
  } catch (error) {
    console.error('RSS Feed Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch RSS feeds' },
      { status: 500 }
    )
  }
}
