/** @type {import('next').NextConfig} */
const nextConfig = {
    experimental: {
        serverActions: {
            bodySizeLimit: '10mb',
        },
    }, 
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'lh3.googleusercontent.com',
                pathname: '/**',
                port: '',
            }
        ]
    },
    compiler: {
        removeConsole: process.env.NODE_ENV === 'production',
    }
};

export default nextConfig;
