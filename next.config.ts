import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Conferência da assinatura da Amazon (rota /api/alexa): fica fora do pacote para carregar os certificados do Node direto
  serverExternalPackages: ["ask-sdk-express-adapter", "ask-sdk-core"],
};

export default nextConfig;
