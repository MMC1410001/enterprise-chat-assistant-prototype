import { Redis } from "@upstash/redis";
import { requireEnv } from "../utils/env";

class RedisSingleton {
    private static instance: Redis;
    private static url: string;
    private static token: string;

    private constructor() {
        if (!RedisSingleton.url) {
            RedisSingleton.url = requireEnv("UPSTASH_REDIS_REST_URL");
        }
        if (!RedisSingleton.token) {
            RedisSingleton.token = requireEnv("UPSTASH_REDIS_REST_TOKEN");
        }
        RedisSingleton.instance = new Redis({
            url: RedisSingleton.url,
            token: RedisSingleton.token
        });
    }

    public static getInstance(): Redis {
        if (!RedisSingleton.instance) {
            new RedisSingleton();
        }
        return RedisSingleton.instance;
    }
}

export default RedisSingleton;