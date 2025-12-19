import { PhoenixClient } from "@arizeai/phoenix-client";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";

const LIST_PROJECTS_DESCRIPTION = `Get a list of all projects.

Projects are containers for organizing traces, spans, and other observability data. 
Each project has a unique name and can contain traces from different applications or experiments.

Example usage:
  Show me all available projects

Expected return:
  Array of project objects with metadata.
  Example: [
    {
      "id": "UHJvamVjdDox",
      "name": "default",
      "description": "Default project for traces"
    },
    {
      "id": "UHJvamVjdDoy", 
      "name": "my-experiment",
      "description": "Project for my ML experiment"
    }
  ]`;

const CREATE_PROJECT_DESCRIPTION = `Create a new project.

Projects are containers for organizing traces, spans, and other observability data.
Use this to create a new project for a specific application, experiment, or use case.

Example usage:
  Create a new project called "my-chatbot" with description "Traces for my chatbot app"

Expected return:
  The newly created project object.
  Example: {
    "id": "UHJvamVjdDoz",
    "name": "my-chatbot",
    "description": "Traces for my chatbot app"
  }`;

const GET_PROJECT_DESCRIPTION = `Get details of a specific project by name or ID.

Example usage:
  Get details for the project named "default"

Expected return:
  Project object with full details.
  Example: {
    "id": "UHJvamVjdDox",
    "name": "default",
    "description": "Default project for traces"
  }`;

const UPDATE_PROJECT_DESCRIPTION = `Update an existing project's name or description.

Example usage:
  Update project "my-chatbot" to have description "Production chatbot traces"

Expected return:
  The updated project object.`;

const DELETE_PROJECT_DESCRIPTION = `Delete a project and all its associated data.

WARNING: This action is irreversible. All traces, spans, and annotations in the project will be permanently deleted.

Example usage:
  Delete the project named "test-project"

Expected return:
  Confirmation of deletion.`;

export const initializeProjectTools = ({
  client,
  server,
}: {
  client: PhoenixClient;
  server: McpServer;
}) => {
  server.tool(
    "list-projects",
    LIST_PROJECTS_DESCRIPTION,
    {
      limit: z.number().min(1).max(100).default(100).optional(),
      cursor: z.string().optional(),
      includeExperimentProjects: z.boolean().default(false).optional(),
    },
    async ({ limit = 100, cursor, includeExperimentProjects = false }) => {
      const response = await client.GET("/v1/projects", {
        params: {
          query: {
            limit,
            cursor,
            include_experiment_projects: includeExperimentProjects,
          },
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
    "create-project",
    CREATE_PROJECT_DESCRIPTION,
    {
      name: z.string().describe("The name of the project to create"),
      description: z.string().optional().describe("Optional description for the project"),
    },
    async ({ name, description }) => {
      const response = await client.POST("/v1/projects", {
        body: {
          name,
          description,
        },
      });
      return {
        content: [
          {
            type: "text",
            text: `Successfully created project "${name}":\n${JSON.stringify(response.data?.data, null, 2)}`,
          },
        ],
      };
    }
  );

  server.tool(
    "get-project",
    GET_PROJECT_DESCRIPTION,
    {
      projectIdentifier: z.string().describe("The name or ID of the project"),
    },
    async ({ projectIdentifier }) => {
      const response = await client.GET("/v1/projects/{project_identifier}", {
        params: {
          path: {
            project_identifier: projectIdentifier,
          },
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
    "update-project",
    UPDATE_PROJECT_DESCRIPTION,
    {
      projectIdentifier: z.string().describe("The name or ID of the project to update"),
      name: z.string().optional().describe("New name for the project"),
      description: z.string().optional().describe("New description for the project"),
    },
    async ({ projectIdentifier, name, description }) => {
      const response = await client.PUT("/v1/projects/{project_identifier}", {
        params: {
          path: {
            project_identifier: projectIdentifier,
          },
        },
        body: {
          ...(name && { name }),
          ...(description && { description }),
        },
      });
      return {
        content: [
          {
            type: "text",
            text: `Successfully updated project:\n${JSON.stringify(response.data?.data, null, 2)}`,
          },
        ],
      };
    }
  );

  server.tool(
    "delete-project",
    DELETE_PROJECT_DESCRIPTION,
    {
      projectIdentifier: z.string().describe("The name or ID of the project to delete"),
    },
    async ({ projectIdentifier }) => {
      await client.DELETE("/v1/projects/{project_identifier}", {
        params: {
          path: {
            project_identifier: projectIdentifier,
          },
        },
      });
      return {
        content: [
          {
            type: "text",
            text: `Successfully deleted project "${projectIdentifier}"`,
          },
        ],
      };
    }
  );
};
