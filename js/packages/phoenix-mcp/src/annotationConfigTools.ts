import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const LIST_ANNOTATION_CONFIGS_DESCRIPTION = `List all annotation configurations.

Annotation configurations define the schema for annotations (scores, labels, explanations) 
that can be applied to spans, traces, or sessions.

Example usage:
  Show me all annotation configurations
  List the annotation configs available

Expected return:
  Array of annotation configuration objects.`;

const CREATE_CATEGORICAL_ANNOTATION_CONFIG_DESCRIPTION = `Create a categorical annotation configuration.

Categorical configs define labels that can be applied to spans/traces (e.g., "good", "bad", "needs_review").

Example usage:
  Create an annotation config called "quality" with labels good, bad, neutral

Expected return:
  The created annotation configuration object.`;

const CREATE_CONTINUOUS_ANNOTATION_CONFIG_DESCRIPTION = `Create a continuous (numeric) annotation configuration.

Continuous configs define a numeric score range for annotations (e.g., 0-100 quality score).

Example usage:
  Create an annotation config called "relevance-score" with range 0 to 1

Expected return:
  The created annotation configuration object.`;

const CREATE_FREEFORM_ANNOTATION_CONFIG_DESCRIPTION = `Create a freeform annotation configuration.

Freeform configs allow free-text annotations without constraints.

Example usage:
  Create an annotation config called "notes" for free-text feedback

Expected return:
  The created annotation configuration object.`;

const GET_ANNOTATION_CONFIG_DESCRIPTION = `Get an annotation configuration by ID or name.

Example usage:
  Get the annotation config named "quality-score"

Expected return:
  The annotation configuration object with full details.`;

const DELETE_ANNOTATION_CONFIG_DESCRIPTION = `Delete an annotation configuration.

WARNING: This will remove the configuration. Existing annotations using this config will remain.

Example usage:
  Delete the annotation config with ID "config123"

Expected return:
  Confirmation of deletion.`;

export const initializeAnnotationConfigTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "list-annotation-configs",
    LIST_ANNOTATION_CONFIGS_DESCRIPTION,
    {},
    async () => {
      const response = await client.GET("/v1/annotation_configs");
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data ?? [], null, 2) },
        ],
      };
    }
  );

  server.tool(
    "create-categorical-annotation-config",
    CREATE_CATEGORICAL_ANNOTATION_CONFIG_DESCRIPTION,
    {
      name: z.string().describe("Name of the annotation configuration"),
      description: z.string().optional().describe("Description of the annotation config"),
      optimization_direction: z.enum(["MAXIMIZE", "MINIMIZE", "NONE"]).default("NONE").describe("Direction for optimization"),
      values: z.array(z.object({
        label: z.string().describe("Label name (e.g., 'good', 'bad')"),
        score: z.number().optional().describe("Optional numeric score for this label"),
      })).describe("The allowed label values"),
    },
    async (params) => {
      const response = await client.POST("/v1/annotation_configs", {
        body: {
          type: "CATEGORICAL",
          name: params.name,
          description: params.description ?? null,
          optimization_direction: params.optimization_direction,
          values: params.values,
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "create-continuous-annotation-config",
    CREATE_CONTINUOUS_ANNOTATION_CONFIG_DESCRIPTION,
    {
      name: z.string().describe("Name of the annotation configuration"),
      description: z.string().optional().describe("Description of the annotation config"),
      optimization_direction: z.enum(["MAXIMIZE", "MINIMIZE", "NONE"]).default("MAXIMIZE").describe("Direction for optimization"),
      lower_bound: z.number().describe("Minimum score value"),
      upper_bound: z.number().describe("Maximum score value"),
    },
    async (params) => {
      const response = await client.POST("/v1/annotation_configs", {
        body: {
          type: "CONTINUOUS",
          name: params.name,
          description: params.description ?? null,
          optimization_direction: params.optimization_direction,
          lower_bound: params.lower_bound,
          upper_bound: params.upper_bound,
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "create-freeform-annotation-config",
    CREATE_FREEFORM_ANNOTATION_CONFIG_DESCRIPTION,
    {
      name: z.string().describe("Name of the annotation configuration"),
      description: z.string().optional().describe("Description of the annotation config"),
    },
    async (params) => {
      const response = await client.POST("/v1/annotation_configs", {
        body: {
          type: "FREEFORM",
          name: params.name,
          description: params.description ?? null,
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "get-annotation-config",
    GET_ANNOTATION_CONFIG_DESCRIPTION,
    {
      config_identifier: z.string().describe("The ID or name of the annotation config"),
    },
    async ({ config_identifier }) => {
      const response = await client.GET("/v1/annotation_configs/{config_identifier}", {
        params: {
          path: { config_identifier },
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "delete-annotation-config",
    DELETE_ANNOTATION_CONFIG_DESCRIPTION,
    {
      config_id: z.string().describe("The ID of the annotation config to delete"),
    },
    async ({ config_id }) => {
      await client.DELETE("/v1/annotation_configs/{config_id}", {
        params: {
          path: { config_id },
        },
      });
      return {
        content: [
          { type: "text", text: `Annotation config ${config_id} deleted successfully.` },
        ],
      };
    }
  );
};

