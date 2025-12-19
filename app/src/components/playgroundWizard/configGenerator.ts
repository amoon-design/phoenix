import type { LlmProviderToolDefinition } from "@phoenix/schemas";
import type { PlaygroundStore } from "@phoenix/store";
import type { Tool } from "@phoenix/store/playground/types";
import type { ModelProvider } from "@phoenix/pages/playground/__generated__/PlaygroundOutputSubscription.graphql";

import { WizardGeneratedConfig } from "./types";

// Simple ID generators to avoid importing from the store
// (which would cause circular dependencies)
let messageIdCounter = 0;
let toolIdCounter = 0;

function generateMessageId(): number {
  return ++messageIdCounter;
}

function generateToolId(): number {
  return ++toolIdCounter;
}

/**
 * Maps string provider names to the ModelProvider type
 */
function normalizeProvider(provider?: string): ModelProvider {
  if (!provider) return "OPENAI";

  const normalized = provider.toUpperCase().replace(/[^A-Z_]/g, "");

  switch (normalized) {
    case "OPENAI":
      return "OPENAI";
    case "ANTHROPIC":
      return "ANTHROPIC";
    case "GOOGLE":
    case "GEMINI":
      return "GOOGLE";
    case "AZURE_OPENAI":
    case "AZUREOPENAI":
    case "AZURE":
      return "AZURE_OPENAI";
    case "DEEPSEEK":
      return "DEEPSEEK";
    case "XAI":
    case "GROK":
      return "XAI";
    case "OLLAMA":
      return "OLLAMA";
    case "AWS":
    case "BEDROCK":
    case "AWS_BEDROCK":
      return "AWS";
    default:
      return "OPENAI";
  }
}

/**
 * Creates OpenAI-format tool definitions from the wizard config
 * Uses type assertion since the LlmProviderToolDefinition type is very strict
 * and the wizard-generated config comes from AI-generated JSON
 */
function createToolDefinitions(
  tools: WizardGeneratedConfig["tools"],
  _provider: ModelProvider
): Tool[] {
  if (!tools || tools.length === 0) return [];

  return tools.map((tool) => {
    // Create an OpenAI-format tool definition
    // The type assertion is needed because the wizard config comes from AI-generated JSON
    // which may not exactly match the strict Zod schema
    const definition = {
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: {
          type: "object" as const,
          properties:
            (tool.parameters as { properties?: Record<string, unknown> })
              ?.properties ?? {},
          required:
            (tool.parameters as { required?: string[] })?.required ?? [],
        },
      },
    } as unknown as LlmProviderToolDefinition;

    return {
      id: generateToolId(),
      definition,
    };
  });
}

/**
 * Applies the wizard-generated configuration to the playground store
 */
export function applyConfigToPlayground(
  config: WizardGeneratedConfig,
  store: PlaygroundStore
) {
  const state = store.getState();
  const firstInstance = state.instances[0];

  if (!firstInstance) {
    throw new Error("No playground instance found");
  }

  const instanceId = firstInstance.id;
  const provider = normalizeProvider(config.modelProvider);

  // 1. Update the model provider if changed
  if (provider !== firstInstance.model.provider) {
    state.updateProvider({
      instanceId,
      provider,
      modelConfigByProvider: {},
    });
  }

  // 2. Update model name if specified
  if (config.modelName) {
    state.updateModel({
      instanceId,
      patch: {
        modelName: config.modelName,
      },
    });
  }

  // 3. Update invocation parameters
  if (config.invocationParameters) {
    const { temperature, maxTokens, topP } = config.invocationParameters;

    if (temperature !== undefined) {
      state.upsertInvocationParameterInput({
        instanceId,
        invocationParameterInput: {
          invocationName: "temperature",
          valueFloat: temperature,
        },
      });
    }

    if (maxTokens !== undefined) {
      // Different providers use different parameter names
      const maxTokensParamName =
        provider === "ANTHROPIC" ? "max_tokens" : "max_tokens";
      state.upsertInvocationParameterInput({
        instanceId,
        invocationParameterInput: {
          invocationName: maxTokensParamName,
          valueInt: maxTokens,
        },
      });
    }

    if (topP !== undefined) {
      state.upsertInvocationParameterInput({
        instanceId,
        invocationParameterInput: {
          invocationName: "top_p",
          valueFloat: topP,
        },
      });
    }
  }

  // 4. Update tools if specified
  if (config.tools && config.tools.length > 0) {
    const toolDefinitions = createToolDefinitions(config.tools, provider);
    state.updateInstance({
      instanceId,
      patch: {
        tools: toolDefinitions,
        toolChoice: "auto",
      },
      dirty: true,
    });
  }

  // 5. Update messages (system prompt and user template)
  // Get current message IDs from the instance
  const currentState = store.getState();
  const instance = currentState.instances.find((i) => i.id === instanceId);

  if (instance && instance.template.__type === "chat") {
    const messageIds = instance.template.messageIds;
    const messages = currentState.allInstanceMessages;

    // Find existing system and user messages
    const existingSystemMsgId = messageIds.find(
      (id) => messages[id]?.role === "system"
    );
    const existingUserMsgId = messageIds.find(
      (id) => messages[id]?.role === "user"
    );

    // Update or add system message
    if (config.systemPrompt) {
      if (existingSystemMsgId !== undefined) {
        state.updateMessage({
          instanceId,
          messageId: existingSystemMsgId,
          patch: {
            content: config.systemPrompt,
          },
        });
      } else {
        // Add new system message at the beginning
        state.addMessage({
          playgroundInstanceId: instanceId,
          messages: [
            {
              id: generateMessageId(),
              role: "system",
              content: config.systemPrompt,
            },
          ],
        });
      }
    }

    // Update or add user message template
    if (config.userMessageTemplate) {
      if (existingUserMsgId !== undefined) {
        state.updateMessage({
          instanceId,
          messageId: existingUserMsgId,
          patch: {
            content: config.userMessageTemplate,
          },
        });
      } else {
        // Add new user message
        state.addMessage({
          playgroundInstanceId: instanceId,
          messages: [
            {
              id: generateMessageId(),
              role: "user",
              content: config.userMessageTemplate,
            },
          ],
        });
      }
    }
  }

  // 6. Mark the instance as dirty (has unsaved changes)
  state.setDirty(instanceId, true);
}

/**
 * Extracts variable names from a template string
 * Supports {{variableName}} syntax
 */
export function extractVariablesFromTemplate(template: string): string[] {
  const regex = /\{\{([^}]+)\}\}/g;
  const variables: string[] = [];
  let match;

  while ((match = regex.exec(template)) !== null) {
    const variableName = match[1].trim();
    if (variableName && !variables.includes(variableName)) {
      variables.push(variableName);
    }
  }

  return variables;
}
