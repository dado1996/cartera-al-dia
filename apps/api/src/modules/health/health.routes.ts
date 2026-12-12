import type { FastifyPluginAsync } from "fastify";
import type { HealthResponse } from "@cartera-al-dia/contracts";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Reply: HealthResponse }>(
    "/api/health",
    {
      schema: {
        response: {
          200: {
            type: "object",
            properties: {
              status: {
                type: "string",
                enum: ["ok"],
              },
              timestamp: {
                type: "string",
              },
            },
            required: ["status", "timestamp"],
            additionalProperties: false,
          },
        },
      },
    },
    async () => {
      return {
        status: "ok",
        timestamp: new Date().toISOString(),
      };
    },
  );
};
