import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const LIST_EXPERIMENTS_DESCRIPTION = `Get a list of all the experiments run on a given dataset.

Experiments are collections of experiment runs, each experiment run corresponds to a single 
dataset example. The dataset example is passed to an implied \`task\` which in turn 
produces an output.

Example usage:
  Show me all the experiments I've run on dataset RGF0YXNldDox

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

const DELETE_EXPERIMENT_DESCRIPTION = `Delete an experiment by ID.

WARNING: This action is irreversible. All experiment runs and results will be deleted.

Example usage:
  Delete experiment "RXhwZXJpbWVudDox"

Expected return:
  Confirmation of deletion.`;

const CREATE_EXPERIMENT_DESCRIPTION = `Create a new experiment on a dataset.

Creates an experiment that can then have runs added to it.

Example usage:
  Create an experiment on dataset "RGF0YXNldDox"

Expected return:
  The created experiment object with ID.`;

const LIST_EXPERIMENT_RUNS_DESCRIPTION = `List runs for an experiment.

Experiment runs are individual executions against dataset examples.

Example usage:
  Show me all runs for experiment "RXhwZXJpbWVudDox"

Expected return:
  Array of experiment run objects.`;

const EXPORT_EXPERIMENT_CSV_DESCRIPTION = `Export an experiment as CSV format.

Downloads the experiment results in CSV format.

Example usage:
  Export experiment "RXhwZXJpbWVudDox" as CSV

Expected return:
  CSV formatted string of the experiment results.`;

const EXPORT_EXPERIMENT_JSON_DESCRIPTION = `Export an experiment as JSON format.

Downloads the full experiment data including all runs and annotations.

Example usage:
  Export experiment "RXhwZXJpbWVudDox" as JSON

Expected return:
  JSON formatted experiment data.`;

const GET_INCOMPLETE_RUNS_DESCRIPTION = `Get incomplete runs for an experiment.

Returns runs that haven't finished yet or failed.

Example usage:
  Show me incomplete runs for experiment "RXhwZXJpbWVudDox"

Expected return:
  Array of incomplete run objects.`;

const CREATE_EXPERIMENT_EVALUATION_DESCRIPTION = `Create or update an evaluation for an experiment run.

Add evaluation scores/labels to experiment results.

Example usage:
  Add a correctness score of 0.9 to experiment run

Expected return:
  Confirmation of evaluation creation.`;

const GET_EXPERIMENT_DESCRIPTION = `Get an experiment by its ID.

The tool returns experiment metadata in the first content block and a JSON object with the 
experiment data in the second. The experiment data contains both the results of each 
experiment run and the annotations made by an evaluator to score or label the results, 
for example, comparing the output of an experiment run to the expected output from the 
dataset example.

Example usage:
  Show me the experiment results for experiment RXhwZXJpbWVudDo4

Expected return:
  Object containing experiment metadata and results.
  Example: {
    "metadata": {
      "id": "experimentid1234",
      "dataset_id": "datasetid1234",
      "dataset_version_id": "datasetversionid1234",
      "repetitions": 1,
      "metadata": {},
      "project_name": "Experiment-abc123",
      "created_at": "YYYY-MM-DDTHH:mm:ssZ",
      "updated_at": "YYYY-MM-DDTHH:mm:ssZ"
    },
    "experimentResult": [
      {
        "example_id": "exampleid1234",
        "repetition_number": 0,
        "input": "Sample input text",
        "reference_output": "Expected output text",
        "output": "Actual output text",
        "error": null,
        "latency_ms": 1000,
        "start_time": "2025-03-20T12:00:00Z",
        "end_time": "2025-03-20T12:00:01Z",
        "trace_id": "trace-123",
        "prompt_token_count": 10,
        "completion_token_count": 20,
        "annotations": [
          {
            "name": "quality",
            "annotator_kind": "HUMAN",
            "label": "good",
            "score": 0.9,
            "explanation": "Output matches expected format",
            "trace_id": "trace-456",
            "error": null,
            "metadata": {},
            "start_time": "YYYY-MM-DDTHH:mm:ssZ",
            "end_time": "YYYY-MM-DDTHH:mm:ssZ"
          }
        ]
      }
    ]
  }`;

export const initializeExperimentTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "list-experiments-for-dataset",
    LIST_EXPERIMENTS_DESCRIPTION,
    {
      dataset_id: z.string(),
    },
    async ({ dataset_id }) => {
      const response = await client.GET(
        "/v1/datasets/{dataset_id}/experiments",
        {
          params: {
            path: {
              dataset_id,
            },
          },
        }
      );
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data?.data, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "get-experiment-by-id",
    GET_EXPERIMENT_DESCRIPTION,
    {
      experiment_id: z.string(),
    },
    async ({ experiment_id }) => {
      const [experimentMetadataResponse, experimentDataResponse] =
        await Promise.all([
          client.GET("/v1/experiments/{experiment_id}", {
            params: {
              path: {
                experiment_id,
              },
            },
          }),
          client.GET("/v1/experiments/{experiment_id}/json", {
            params: {
              path: {
                experiment_id,
              },
            },
          }),
        ]);
      const text = JSON.stringify({
        metadata: experimentMetadataResponse.data?.data,
        experimentResult: experimentDataResponse.data,
      });
      return {
        content: [{ type: "text", text }],
      };
    }
  );

  server.tool(
    "delete-experiment",
    DELETE_EXPERIMENT_DESCRIPTION,
    {
      experiment_id: z.string().describe("The ID of the experiment to delete"),
    },
    async ({ experiment_id }) => {
      await client.DELETE("/v1/experiments/{experiment_id}", {
        params: {
          path: { experiment_id },
        },
      });
      return {
        content: [
          { type: "text", text: `Experiment ${experiment_id} deleted successfully.` },
        ],
      };
    }
  );

  server.tool(
    "create-experiment",
    CREATE_EXPERIMENT_DESCRIPTION,
    {
      dataset_id: z.string().describe("The ID of the dataset to run the experiment on"),
      name: z.string().optional().describe("Name for the experiment"),
      description: z.string().optional().describe("Description of the experiment"),
      repetitions: z.number().default(1).describe("Number of times to repeat each example"),
      metadata: z.record(z.unknown()).optional().describe("Additional metadata"),
    },
    async ({ dataset_id, name, description, repetitions, metadata }) => {
      const response = await client.POST("/v1/datasets/{dataset_id}/experiments", {
        params: {
          path: { dataset_id },
        },
        body: {
          name,
          description,
          repetitions,
          metadata,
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
    "list-experiment-runs",
    LIST_EXPERIMENT_RUNS_DESCRIPTION,
    {
      experiment_id: z.string().describe("The ID of the experiment"),
    },
    async ({ experiment_id }) => {
      const response = await client.GET("/v1/experiments/{experiment_id}/runs", {
        params: {
          path: { experiment_id },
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
    "export-experiment-csv",
    EXPORT_EXPERIMENT_CSV_DESCRIPTION,
    {
      experiment_id: z.string().describe("The ID of the experiment to export"),
    },
    async ({ experiment_id }) => {
      const response = await client.GET("/v1/experiments/{experiment_id}/csv", {
        params: {
          path: { experiment_id },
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
    "export-experiment-json",
    EXPORT_EXPERIMENT_JSON_DESCRIPTION,
    {
      experiment_id: z.string().describe("The ID of the experiment to export"),
    },
    async ({ experiment_id }) => {
      const response = await client.GET("/v1/experiments/{experiment_id}/json", {
        params: {
          path: { experiment_id },
        },
      });
      return {
        content: [
          { type: "text", text: JSON.stringify(response.data, null, 2) },
        ],
      };
    }
  );

  server.tool(
    "get-incomplete-experiment-runs",
    GET_INCOMPLETE_RUNS_DESCRIPTION,
    {
      experiment_id: z.string().describe("The ID of the experiment"),
    },
    async ({ experiment_id }) => {
      const response = await client.GET("/v1/experiments/{experiment_id}/incomplete-runs", {
        params: {
          path: { experiment_id },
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
    "create-experiment-evaluation",
    CREATE_EXPERIMENT_EVALUATION_DESCRIPTION,
    {
      experiment_run_id: z.string().describe("The ID of the experiment run"),
      name: z.string().describe("Name of the evaluation"),
      annotator_kind: z.enum(["HUMAN", "LLM", "CODE"]).default("LLM"),
      start_time: z.string().describe("ISO timestamp when evaluation started"),
      end_time: z.string().describe("ISO timestamp when evaluation ended"),
      result: z.object({
        score: z.number().optional(),
        label: z.string().optional(),
        explanation: z.string().optional(),
      }).optional().describe("Evaluation result"),
      error: z.string().optional(),
      metadata: z.record(z.unknown()).optional(),
    },
    async (params) => {
      await client.POST("/v1/experiment_evaluations", {
        body: {
          experiment_run_id: params.experiment_run_id,
          name: params.name,
          annotator_kind: params.annotator_kind,
          start_time: params.start_time,
          end_time: params.end_time,
          result: params.result,
          error: params.error,
          metadata: params.metadata,
        },
      });
      return {
        content: [
          { type: "text", text: `Created experiment evaluation "${params.name}" successfully.` },
        ],
      };
    }
  );
};
