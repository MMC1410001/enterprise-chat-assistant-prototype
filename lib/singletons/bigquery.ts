import { BigQuery } from '@google-cloud/bigquery';
import path from 'path';

class BigQuerySingleton {
    private static instance: BigQuerySingleton;
    private static bigquery: BigQuery;
    private static path: string;

    private constructor(serviceFilePath?: string) {
        if (!BigQuerySingleton.path) {
            BigQuerySingleton.path = serviceFilePath || path.join(process.cwd(), 'service-account-kpi.json');
        }
        BigQuerySingleton.bigquery = new BigQuery({
            keyFilename: BigQuerySingleton.path
        });
    }

    public static getInstance(serviceFilePath?: string): BigQuery {
        if (!BigQuerySingleton.instance) {
            BigQuerySingleton.instance = new BigQuerySingleton(serviceFilePath);
        }
        return BigQuerySingleton.bigquery;
    }
}

export default BigQuerySingleton;