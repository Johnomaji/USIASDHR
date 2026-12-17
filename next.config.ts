import type { NextConfig } from "next";

// No remotePatterns: every image is served from /public, so the image
// optimizer only ever fetches local files. A wildcard host here would let
// anyone use /_next/image as a proxy for arbitrary URLs. Course cover images
// are checked to be local paths in src/actions/admin.ts for the same reason.
const nextConfig: NextConfig = {
  // The certificate PDF reads its seal from /public at runtime, which the
  // server bundle does not include unless asked.
  outputFileTracingIncludes: {
    // Brackets escaped: the key is a glob, where [code] would be a character class.
    '/verify/\\[code\\]/pdf': ['./public/certificate-seal.png'],
  },
};

export default nextConfig;
