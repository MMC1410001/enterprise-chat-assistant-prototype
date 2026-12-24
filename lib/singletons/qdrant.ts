import { QdrantClient } from '@qdrant/js-client-rest';
const qdrantUrl = `http://203.0.113.10/6333`;

export const connection = new QdrantClient({ url: qdrantUrl!, timeout: 30_000 });
