import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const LIST_DATASETS_DESCRIPTION = `Get a list of all datasets.

Datasets are collections of 'dataset examples' that each example includes an input, 
(expected) output, and optional metadata. They are primarily used as inputs for experiments.

Example usage:
  Show me all available datasets

Expected return:
  Array of dataset objects with metadata.
  Example: [
    {
      "id": "RGF0YXNldDox",
      "name": "my-dataset",
      "description": "A dataset for testing",
      "metadata": {},
      "created_at": "2024-03-20T12:00:00Z",
      "updated_at": "2024-03-20T12:00:00Z"
    }
  ]`;

const GET_DATASET_EXAMPLES_DESCRIPTION = `Get examples from a dataset.

Dataset examples are an array of objects that each include an input, 
(expected) output, and optional metadata. These examples are typically used to represent 
input to an application or model (e.g. prompt template variables, a code file, or image) 
and used to test or benchmark changes.

Example usage:
  Show me all examples from dataset RGF0YXNldDox

Expected return:
  Object containing dataset ID, version ID, and array of examples.
  Example: {
    "dataset_id": "datasetid1234",
    "version_id": "datasetversionid1234",
    "examples": [
      {
        "id": "exampleid1234",
        "input": {
          "text": "Sample input text"
        },
        "output": {
          "text": "Expected output text"
        },
        "metadata": {},
        "updated_at": "YYYY-MM-DDTHH:mm:ssZ"
      }
    ]
  }`;

const GET_DATASET_EXPERIMENTS_DESCRIPTION = `List experiments run on a dataset.

Example usage:
  Show me all experiments run on dataset RGF0YXNldDox

Expected return:
  Array of experiment objects with metadata.
  Example: [
    {
      "id": "experimentid1234",
      "dataset_id": "datasetid1234",
      "dataset_version_id": "datasetversionid1234",
      "repetitions": 1,
      "metadata": {},
      "project_name": "Experiment-abc123",
      "created_at": "YYYY-MM-DDTHH:mm:ssZ",
      "updated_at": "YYYY-MM-DDTHH:mm:ssZ"
    }
  ]`;

const ADD_DATASET_EXAMPLES_DESCRIPTION = `Add examples to an existing dataset.

This tool adds one or more examples to an existing dataset. Each example includes an input,
output, and metadata. The metadata will automatically include information indicating that
these examples were synthetically generated via MCP. When calling this tool, check existing
examples using the "get-dataset-examples" tool to ensure that you are not adding duplicate
examples and following existing patterns for how data should be structured.

Example usage:
  Look at the analyze "my-dataset" and augment them with new examples to cover relevant edge cases

Expected return:
  Confirmation of successful addition of examples to the dataset.
  Example: {
    "dataset_name": "my-dataset",
    "message": "Successfully added examples to dataset"
  }`;

const GET_DATASET_DESCRIPTION = `Get a dataset by ID.

Example usage:
  Get details for dataset "RGF0YXNldDox"

Expected return:
  Dataset object with full details including name, description, and metadata.`;

const DELETE_DATASET_DESCRIPTION = `Delete a dataset by ID.

WARNING: This action is irreversible. All examples in the dataset will be deleted.

Example usage:
  Delete dataset "RGF0YXNldDox"

Expected return:
  Confirmation of deletion.`;

const CREATE_DATASET_DESCRIPTION = `Create a new dataset with examples.

Creates a dataset with the provided examples. Each example should have an input and output.

Example usage:
  Create a dataset called "qa-pairs" with some question-answer examples

Expected return:
  The created dataset details including ID.`;

const LIST_DATASET_VERSIONS_DESCRIPTION = `List all versions of a dataset.

Datasets are versioned - this shows the history of changes.

Example usage:
  Show me all versions of dataset "RGF0YXNldDox"

Expected return:
  Array of dataset versions with timestamps.`;

const EXPORT_DATASET_CSV_DESCRIPTION = `Export a dataset as CSV format.

Downloads the dataset examples in CSV format for use in spreadsheets or other tools.

Example usage:
  Export dataset "RGF0YXNldDox" as CSV

Expected return:
  CSV formatted string of the dataset.`;

const EXPORT_DATASET_OPENAI_EVALS_DESCRIPTION = `Export a dataset in OpenAI Evals JSONL format.

Exports the dataset in a format compatible with OpenAI's evaluation framework.

Example usage:
  Export dataset for OpenAI evals

Expected return:
  JSONL formatted string.`;

const EXPORT_DATASET_OPENAI_FT_DESCRIPTION = `Export a dataset in OpenAI Fine-tuning JSONL format.

Exports the dataset in a format ready for OpenAI fine-tuning jobs.

Example usage:
  Export dataset for fine-tuning

Expected return:
  JSONL formatted string.`;

export const initializeDatasetTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "list-datasets",
    LIST_DATASETS_DESCRIPTION,
    {
      limit: z.number().min(1).max(100).default(100),
    },
    async ({ limit }) => {
      const response = await client.GET("/v1/datasets", {
        params: {
          query: { limit },
        },
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data?.data, null, 2),
          },
        ],
      };
    }
  );
  server.tool(
    "get-dataset-examples",
    GET_DATASET_EXAMPLES_DESCRIPTION,
    {
      datasetId: z.string(),
    },
    async ({ datasetId }) => {
      const response = await client.GET("/v1/datasets/{id}/examples", {
        params: {
          path: { id: datasetId },
        },
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    }
  );
  server.tool(
    "get-dataset-experiments",
    GET_DATASET_EXPERIMENTS_DESCRIPTION,
    {
      datasetId: z.string(),
    },
    async ({ datasetId }) => {
      const response = await client.GET(
        "/v1/datasets/{dataset_id}/experiments",
        {
          params: {
            path: { dataset_id: datasetId },
          },
        }
      );
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(response.data, null, 2),
          },
        ],
      };
    }
  );
  server.tool(
    "add-dataset-examples",
    ADD_DATASET_EXAMPLES_DESCRIPTION,
    {
      datasetName: z.string(),
      examples: z.array(
        z.object({
          input: z.record(z.any()),
          output: z.record(z.any()),
          metadata: z.record(z.any()).optional(),
        })
      ),
    },
    async ({ datasetName, examples }) => {
      // Add MCP metadata to each example
      const examplesWithMetadata = examples.map((example) => ({
        ...example,
        metadata: {
          ...example.metadata,
          source: "Synthetic Example added via MCP",
        },
      }));

      const response = await client.POST("/v1/datasets/upload", {
        body: {
          action: "append",
          name: datasetName,
          inputs: examplesWithMetadata.map((e) => e.input),
          outputs: examplesWithMetadata.map((e) => e.output),
          metadata: examplesWithMetadata.map((e) => e.metadata),
        },
        params: {
          query: {
            sync: true,
          },
        },
      });

      if (!response.data?.data?.dataset_id) {
        throw new Error(
          "Failed to add examples to dataset: No dataset ID received"
        );
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                dataset_name: datasetName,
                dataset_id: response.data.data.dataset_id,
                message: "Successfully added examples to dataset",
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.tool(
    "get-dataset",
    GET_DATASET_DESCRIPTION,
    {
      datasetId: z.string().describe("The ID of the dataset"),
    },
    async ({ datasetId }) => {
      const response = await client.GET("/v1/datasets/{id}", {
        params: {
          path: { id: datasetId },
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
    "delete-dataset",
    DELETE_DATASET_DESCRIPTION,
    {
      datasetId: z.string().describe("The ID of the dataset to delete"),
    },
    async ({ datasetId }) => {
      await client.DELETE("/v1/datasets/{id}", {
        params: {
          path: { id: datasetId },
        },
      });
      return {
        content: [
          { type: "text", text: `Dataset ${datasetId} deleted successfully.` },
        ],
      };
    }
  );

  server.tool(
    "create-dataset",
    CREATE_DATASET_DESCRIPTION,
    {
      name: z.string().describe("Name for the new dataset"),
      description: z.string().optional().describe("Description of the dataset"),
      examples: z.array(
        z.object({
          input: z.record(z.any()).describe("Input data for the example"),
          output: z.record(z.any()).describe("Expected output for the example"),
          metadata: z.record(z.any()).optional().describe("Optional metadata"),
        })
      ).describe("Array of examples to add to the dataset"),
    },
    async ({ name, description, examples }) => {
      const examplesWithMetadata = examples.map((example) => ({
        ...example,
        metadata: {
          ...example.metadata,
          source: "Created via MCP",
        },
      }));

      const response = await client.POST("/v1/datasets/upload", {
        body: {
          action: "create",
          name,
          description,
          inputs: examplesWithMetadata.map((e) => e.input),
          outputs: examplesWithMetadata.map((e) => e.output),
          metadata: examplesWithMetadata.map((e) => e.metadata),
        },
        params: {
          query: { sync: true },
        },
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              dataset_name: name,
              dataset_id: response.data?.data?.dataset_id,
              message: "Dataset created successfully",
            }, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "list-dataset-versions",
    LIST_DATASET_VERSIONS_DESCRIPTION,
    {
      datasetId: z.string().describe("The ID of the dataset"),
    },
    async ({ datasetId }) => {
      const response = await client.GET("/v1/datasets/{id}/versions", {
        params: {
          path: { id: datasetId },
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data ?? [], null, 2) },
        ],
      };
    }
  );

  server.tool(
    "export-dataset-csv",
    EXPORT_DATASET_CSV_DESCRIPTION,
    {
      datasetId: z.string().describe("The ID of the dataset to export"),
    },
    async ({ datasetId }) => {
      const response = await client.GET("/v1/datasets/{id}/csv", {
        params: {
          path: { id: datasetId },
        },
        parseAs: "text",
      });
      return {
        content: [
          { type: "text", text: response.data as string },
        ],
      };
    }
  );

  server.tool(
    "export-dataset-openai-evals",
    EXPORT_DATASET_OPENAI_EVALS_DESCRIPTION,
    {
      datasetId: z.string().describe("The ID of the dataset to export"),
    },
    async ({ datasetId }) => {
      const response = await client.GET("/v1/datasets/{id}/jsonl/openai_evals", {
        params: {
          path: { id: datasetId },
        },
        parseAs: "text",
      });
      return {
        content: [
          { type: "text", text: response.data as string },
        ],
      };
    }
  );

  server.tool(
    "export-dataset-openai-ft",
    EXPORT_DATASET_OPENAI_FT_DESCRIPTION,
    {
      datasetId: z.string().describe("The ID of the dataset to export"),
    },
    async ({ datasetId }) => {
      const response = await client.GET("/v1/datasets/{id}/jsonl/openai_ft", {
        params: {
          path: { id: datasetId },
        },
        parseAs: "text",
      });
      return {
        content: [
          { type: "text", text: response.data as string },
        ],
      };
    }
  );
};
