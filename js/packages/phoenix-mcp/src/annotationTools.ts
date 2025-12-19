import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const CREATE_SPAN_ANNOTATIONS_DESCRIPTION = `Create annotations for spans.

Span annotations add scores, labels, or explanations to individual spans. 
Use this to record evaluation results, human feedback, or automated assessments.

Example usage:
  Add a quality score of 0.9 to span "span123"
  Annotate spans with relevance labels

Expected return:
  Confirmation of annotation creation.`;

const CREATE_TRACE_ANNOTATIONS_DESCRIPTION = `Create annotations for traces.

Trace annotations add scores, labels, or explanations to entire traces.
Use this for overall evaluation of a complete operation.

Example usage:
  Add an overall quality score to trace "trace123"

Expected return:
  Confirmation of annotation creation.`;

const CREATE_SESSION_ANNOTATIONS_DESCRIPTION = `Create annotations for sessions.

Session annotations add scores, labels, or explanations to user sessions.
Use this for session-level feedback or evaluation.

Example usage:
  Add a satisfaction score to session "session123"

Expected return:
  Confirmation of annotation creation.`;

const CREATE_SPAN_NOTE_DESCRIPTION = `Create a note on a span.

Span notes are free-form text comments attached to spans. Use this to add 
contextual notes, observations, or explanations.

Example usage:
  Add a note to span "span123" saying "This response was particularly helpful"

Expected return:
  Confirmation of note creation.`;

const GET_TRACE_ANNOTATIONS_DESCRIPTION = `Get annotations for specific traces.

Example usage:
  Get all annotations for traces ["trace1", "trace2"] in project "my-project"

Expected return:
  Array of trace annotations.`;

const GET_SESSION_ANNOTATIONS_DESCRIPTION = `Get annotations for specific sessions.

Example usage:
  Get all annotations for sessions ["session1"] in project "my-project"

Expected return:
  Array of session annotations.`;

const CREATE_DOCUMENT_ANNOTATIONS_DESCRIPTION = `Create annotations for documents within spans.

Document annotations are applied to specific documents (e.g., retrieved chunks in RAG).
Use this to annotate individual document relevance or quality.

Example usage:
  Annotate retrieved documents with relevance scores

Expected return:
  Confirmation of annotation creation.`;

export const initializeAnnotationTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "create-span-annotations",
    CREATE_SPAN_ANNOTATIONS_DESCRIPTION,
    {
      annotations: z.array(z.object({
        span_id: z.string().describe("The ID of the span to annotate"),
        name: z.string().describe("Name of the annotation (e.g., 'quality', 'relevance')"),
        annotator_kind: z.enum(["HUMAN", "LLM"]).default("HUMAN").describe("Who/what created the annotation"),
        label: z.string().optional().describe("Label value for categorical annotations"),
        score: z.number().optional().describe("Numeric score value"),
        explanation: z.string().optional().describe("Text explanation for the annotation"),
        metadata: z.record(z.unknown()).optional().describe("Additional metadata"),
      })).describe("Array of annotations to create"),
    },
    async ({ annotations }) => {
      const response = await client.POST("/v1/span_annotations", {
        body: { data: annotations },
      });
      return {
        content: [
          { type: "text", text: `Created ${annotations.length} span annotation(s) successfully.` },
        ],
      };
    }
  );

  server.tool(
    "create-trace-annotations",
    CREATE_TRACE_ANNOTATIONS_DESCRIPTION,
    {
      annotations: z.array(z.object({
        trace_id: z.string().describe("The ID of the trace to annotate"),
        name: z.string().describe("Name of the annotation"),
        annotator_kind: z.enum(["HUMAN", "LLM"]).default("HUMAN"),
        label: z.string().optional(),
        score: z.number().optional(),
        explanation: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
      })).describe("Array of trace annotations to create"),
    },
    async ({ annotations }) => {
      const response = await client.POST("/v1/trace_annotations", {
        body: { data: annotations },
      });
      return {
        content: [
          { type: "text", text: `Created ${annotations.length} trace annotation(s) successfully.` },
        ],
      };
    }
  );

  server.tool(
    "create-session-annotations",
    CREATE_SESSION_ANNOTATIONS_DESCRIPTION,
    {
      annotations: z.array(z.object({
        session_id: z.string().describe("The ID of the session to annotate"),
        name: z.string().describe("Name of the annotation"),
        annotator_kind: z.enum(["HUMAN", "LLM"]).default("HUMAN"),
        label: z.string().optional(),
        score: z.number().optional(),
        explanation: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
      })).describe("Array of session annotations to create"),
    },
    async ({ annotations }) => {
      const response = await client.POST("/v1/session_annotations", {
        body: { data: annotations },
      });
      return {
        content: [
          { type: "text", text: `Created ${annotations.length} session annotation(s) successfully.` },
        ],
      };
    }
  );

  server.tool(
    "create-span-note",
    CREATE_SPAN_NOTE_DESCRIPTION,
    {
      span_id: z.string().describe("The ID of the span to add a note to"),
      note: z.string().describe("The note text"),
    },
    async ({ span_id, note }) => {
      await client.POST("/v1/span_notes", {
        body: {
          data: {
            span_id,
            note,
          },
        },
      });
      return {
        content: [
          { type: "text", text: `Note added to span ${span_id} successfully.` },
        ],
      };
    }
  );

  server.tool(
    "get-trace-annotations",
    GET_TRACE_ANNOTATIONS_DESCRIPTION,
    {
      projectIdentifier: z.string().describe("Project name or ID"),
      traceIds: z.array(z.string()).describe("Array of trace IDs to get annotations for"),
      cursor: z.string().optional(),
      limit: z.number().min(1).max(1000).default(100).optional(),
    },
    async ({ projectIdentifier, traceIds, cursor, limit = 100 }) => {
      const response = await client.GET("/v1/projects/{project_identifier}/trace_annotations", {
        params: {
          path: { project_identifier: projectIdentifier },
          query: {
            trace_ids: traceIds,
            cursor,
            limit,
          },
        },
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              annotations: response.data?.data ?? [],
              nextCursor: response.data?.next_cursor ?? null,
            }, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "get-session-annotations",
    GET_SESSION_ANNOTATIONS_DESCRIPTION,
    {
      projectIdentifier: z.string().describe("Project name or ID"),
      sessionIds: z.array(z.string()).describe("Array of session IDs to get annotations for"),
      cursor: z.string().optional(),
      limit: z.number().min(1).max(1000).default(100).optional(),
    },
    async ({ projectIdentifier, sessionIds, cursor, limit = 100 }) => {
      const response = await client.GET("/v1/projects/{project_identifier}/session_annotations", {
        params: {
          path: { project_identifier: projectIdentifier },
          query: {
            session_ids: sessionIds,
            cursor,
            limit,
          },
        },
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              annotations: response.data?.data ?? [],
              nextCursor: response.data?.next_cursor ?? null,
            }, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "create-document-annotations",
    CREATE_DOCUMENT_ANNOTATIONS_DESCRIPTION,
    {
      annotations: z.array(z.object({
        span_id: z.string().describe("The span ID containing the document"),
        document_position: z.number().describe("Position of the document in the span (0-indexed)"),
        name: z.string().describe("Name of the annotation (e.g., 'relevance')"),
        annotator_kind: z.enum(["HUMAN", "LLM"]).default("HUMAN"),
        label: z.string().optional(),
        score: z.number().optional(),
        explanation: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
      })).describe("Array of document annotations to create"),
    },
    async ({ annotations }) => {
      await client.POST("/v1/document_annotations", {
        body: { data: annotations },
      });
      return {
        content: [
          { type: "text", text: `Created ${annotations.length} document annotation(s) successfully.` },
        ],
      };
    }
  );
};

