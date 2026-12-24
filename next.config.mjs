const nextConfig = { headers: async () => [{ source: "/tmp/:f*", headers: [{ key: "Access-Control-Allow-Origin", value: "https://elevenlabs.io" }] }] };
export default nextConfig;
