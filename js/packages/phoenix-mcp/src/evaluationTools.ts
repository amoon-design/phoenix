import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const LIST_EVALUATIONS_DESCRIPTION = `Get evaluations from a project.

Evaluations are scores, labels, or explanations applied to spans, traces, or documents.
This retrieves evaluation results for analysis.

Example usage:
  Get all evaluations from project "my-project"
  Get evaluations for specific spans

Expected return:
  Array of evaluation objects with scores, labels, and explanations.`;

export const initializeEvaluationTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "list-evaluations",
    LIST_EVALUATIONS_DESCRIPTION,
    {
      projectName: z.string().optional().describe("Name of the project to get evaluations from (defaults to 'default')"),
    },
    async ({ projectName }) => {
      const response = await client.GET("/v1/evaluations", {
        params: {
          query: {
            project_name: projectName,
          },
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data ?? [], null, 2) },
        ],
      };
    }
  );
};

