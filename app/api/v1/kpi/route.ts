import BigQuerySingleton from '@/lib/singletons/bigquery';
import RedisSingleton from '@/lib/singletons/redis';
import { getAuthSession } from '@/lib/utils/auth';
import { NextRequest, NextResponse } from 'next/server';
import path from 'path';

const TABLE = 'acme-analytics.app_analytics.acmeassist_kpis'
const KPI_REDIS_KEY = 'acmeassist_kpi'

export async function GET(request: NextRequest) {
    const session = await getAuthSession();
    if (!session?.user) {
        return new NextResponse("Unauthorized", { status: 401 })
    }
    const redis = RedisSingleton.getInstance();
    try {

        if (redis && await redis.get(KPI_REDIS_KEY)) {
            const data = JSON.parse(JSON.stringify(await redis.get(KPI_REDIS_KEY)));
            return NextResponse.json({
                data
            }, {
                status: 200,
                headers: {
                    'Cache-Control': 'public, max-age=0, s-maxage=86400',
                    'X-Cache': 'HIT',
                    'X-Cache-Source': 'Redis'
                }
            });
        }

        const bigquery = BigQuerySingleton.getInstance(path.join(process.cwd(), '/serviceAccountKey.json'));
        const query = `
      SELECT *
      FROM \`${TABLE}\`
      LIMIT 10
    `;
        const [rows] = await bigquery.query(query);

        if (redis) {
            await redis.set(KPI_REDIS_KEY, JSON.stringify(rows), { ex: 86400 });
        }

        return NextResponse.json(rows, {
            status: 200,
            headers: {
                'Cache-Control': 'public, max-age=86400',
                'X-Cache': 'MISS',
                'X-Cache-Source': 'BigQuery'
            }
        });
    } catch (error) {
        console.error('Error fetching BigQuery tables:', error);
        return NextResponse.json(
            { error: 'Failed to fetch BigQuery tables' },
            { status: 500 }
        );
    }
}
