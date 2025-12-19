/**
 * Playground Wizard Modal
 *
 * This is a standalone component with NO imports from @phoenix/store or PlaygroundContext.
 * It handles the wizard chat flow and passes generated config back via callback.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { css } from "@emotion/react";

import {
  GenerationProgress,
  PromptConfig,
  WizardGeneratedConfig,
  WizardMessage,
  WizardPlan,
  WizardPhase,
} from "./types";
import {
  WIZARD_CONVERSATION_SYSTEM_PROMPT,
  WIZARD_PLAN_GENERATION_PROMPT,
  WIZARD_SINGLE_PROMPT_GENERATION,
} from "./wizardPrompts";

// ============================================================================
// Styles (standalone, no Phoenix component imports)
// ============================================================================

const overlayCSS = css`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
`;

const modalCSS = css`
  background: var(--ac-global-background-color-default);
  border-radius: var(--ac-global-rounding-large);
  width: 700px;
  max-width: 90vw;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
`;

const headerCSS = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--ac-global-border-color-light);

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
  }
`;

const closeButtonCSS = css`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: var(--ac-global-text-color-700);
  border-radius: 4px;

  &:hover {
    background: var(--ac-global-background-color-light);
  }

  svg {
    width: 20px;
    height: 20px;
  }
`;

const contentCSS = css`
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 500px;
`;

const messagesCSS = css`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const messageCSS = css`
  max-width: 85%;
  display: flex;
  flex-direction: column;
  gap: 4px;

  &[data-role="user"] {
    align-self: flex-end;
  }

  &[data-role="assistant"] {
    align-self: flex-start;
  }
`;

const messageLabelCSS = css`
  font-size: 11px;
  color: var(--ac-global-text-color-500);
  font-weight: 500;

  &[data-role="user"] {
    text-align: right;
  }
`;

const bubbleCSS = css`
  padding: 10px 14px;
  border-radius: 16px;
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;

  &[data-role="user"] {
    background: var(--ac-global-color-primary);
    color: white;
    border-bottom-right-radius: 4px;
  }

  &[data-role="assistant"] {
    background: var(--ac-global-background-color-light);
    border: 1px solid var(--ac-global-border-color-light);
    border-bottom-left-radius: 4px;
  }
`;

const inputAreaCSS = css`
  padding: 16px;
  border-top: 1px solid var(--ac-global-border-color-light);
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const inputRowCSS = css`
  display: flex;
  gap: 8px;
`;

const textInputCSS = css`
  flex: 1;
  padding: 10px 14px;
  border: 1px solid var(--ac-global-border-color-default);
  border-radius: 8px;
  font-size: 14px;
  background: var(--ac-global-background-color-default);
  color: var(--ac-global-text-color-900);

  &:focus {
    outline: none;
    border-color: var(--ac-global-color-primary);
  }

  &:disabled {
    opacity: 0.6;
  }
`;

const buttonCSS = css`
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  display: flex;
  align-items: center;
  gap: 6px;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;

const sendButtonCSS = css`
  ${buttonCSS}
  background: var(--ac-global-background-color-light);
  border: 1px solid var(--ac-global-border-color-default);
  color: var(--ac-global-text-color-900);

  &:hover:not(:disabled) {
    background: var(--ac-global-background-color-dark);
  }
`;

const applyButtonCSS = css`
  ${buttonCSS}
  background: var(--ac-global-color-primary);
  border: none;
  color: white;
  align-self: flex-end;

  &:hover:not(:disabled) {
    filter: brightness(1.1);
  }
`;

const loadingContainerCSS = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 16px;
  padding: 32px;
`;

const progressContainerCSS = css`
  width: 100%;
  max-width: 400px;
  margin-top: 16px;
`;

const progressBarCSS = css`
  width: 100%;
  height: 8px;
  background: var(--ac-global-border-color-light);
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 8px;
`;

const progressFillCSS = css`
  height: 100%;
  background: var(--ac-global-color-primary);
  border-radius: 4px;
  transition: width 0.3s ease;
`;

const progressStepsCSS = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
`;

const progressStepCSS = css`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--ac-global-text-color-500);

  &[data-active="true"] {
    color: var(--ac-global-text-color-900);
    font-weight: 500;
  }

  &[data-complete="true"] {
    color: var(--ac-global-color-success, #22c55e);
  }

  svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
`;

const spinnerCSS = css`
  width: 40px;
  height: 40px;
  border: 3px solid var(--ac-global-border-color-light);
  border-top-color: var(--ac-global-color-primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`;

const successContainerCSS = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 16px;
  text-align: center;
`;

const successIconCSS = css`
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--ac-global-color-success, #22c55e);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;

  svg {
    width: 32px;
    height: 32px;
  }
`;

const errorBannerCSS = css`
  background: var(--ac-global-color-danger-100, #fee2e2);
  border: 1px solid var(--ac-global-color-danger, #ef4444);
  color: var(--ac-global-color-danger, #ef4444);
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  margin: 0 16px;
`;

const typingCSS = css`
  display: flex;
  gap: 4px;
  padding: 10px 14px;
  background: var(--ac-global-background-color-light);
  border-radius: 16px;
  border-bottom-left-radius: 4px;
  width: fit-content;

  span {
    width: 8px;
    height: 8px;
    background: var(--ac-global-text-color-500);
    border-radius: 50%;
    animation: bounce 1.4s infinite ease-in-out both;
  }

  span:nth-of-type(1) {
    animation-delay: -0.32s;
  }
  span:nth-of-type(2) {
    animation-delay: -0.16s;
  }

  @keyframes bounce {
    0%,
    80%,
    100% {
      transform: scale(0);
    }
    40% {
      transform: scale(1);
    }
  }
`;

// ============================================================================
// Review Phase Styles
// ============================================================================

const reviewContainerCSS = css`
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
`;

const reviewHeaderCSS = css`
  padding: 16px;
  border-bottom: 1px solid var(--ac-global-border-color-light);
  flex-shrink: 0;

  h3 {
    margin: 0 0 4px 0;
    font-size: 16px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;

    svg {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }
  }

  p {
    margin: 0;
    font-size: 13px;
    color: var(--ac-global-text-color-500);
  }
`;

const reviewScrollCSS = css`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`;

const promptCardCSS = css`
  margin-bottom: 16px;
  border: 1px solid var(--ac-global-border-color-default);
  border-radius: 8px;
  background: var(--ac-global-background-color-light);
`;

const promptHeaderCSS = css`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--ac-global-border-color-light);
  background: var(--ac-global-background-color-dark);
  border-radius: 8px 8px 0 0;
`;

const labelBadgeCSS = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background-color: var(--ac-global-color-primary);
  color: white;
  font-weight: bold;
  font-size: 14px;
`;

const modelBadgeCSS = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  background: var(--ac-global-background-color-default);
  border-radius: 4px;
  font-size: 11px;
  color: var(--ac-global-text-color-700);
`;

const promptContentCSS = css`
  padding: 12px;
`;

const fieldGroupCSS = css`
  margin-bottom: 12px;

  &:last-child {
    margin-bottom: 0;
  }
`;

const labelCSS = css`
  font-size: 11px;
  font-weight: 600;
  color: var(--ac-global-text-color-500);
  text-transform: uppercase;
  margin-bottom: 4px;
  display: block;
`;

const textareaCSS = css`
  width: 100%;
  min-height: 80px;
  font-family: "Monaco", "Menlo", monospace;
  font-size: 12px;
  line-height: 1.5;
  background: var(--ac-global-background-color-default);
  border: 1px solid var(--ac-global-border-color-default);
  border-radius: 6px;
  padding: 8px;
  resize: vertical;
  color: var(--ac-global-text-color-900);

  &:focus {
    outline: none;
    border-color: var(--ac-global-color-primary);
  }
`;

const inlineInputCSS = css`
  padding: 6px 10px;
  border: 1px solid var(--ac-global-border-color-default);
  border-radius: 6px;
  font-size: 13px;
  background: var(--ac-global-background-color-default);
  color: var(--ac-global-text-color-900);

  &:focus {
    outline: none;
    border-color: var(--ac-global-color-primary);
  }
`;

const inlineFieldsRowCSS = css`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;

  > div {
    flex: 1;
    min-width: 120px;
  }
`;

const addPromptButtonCSS = css`
  width: 100%;
  padding: 12px;
  border: 2px dashed var(--ac-global-border-color-default);
  border-radius: 8px;
  background: transparent;
  color: var(--ac-global-text-color-500);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  transition: all 0.2s;

  &:hover {
    border-color: var(--ac-global-color-primary);
    color: var(--ac-global-color-primary);
  }
`;

const reviewFooterCSS = css`
  padding: 16px;
  border-top: 1px solid var(--ac-global-border-color-light);
  display: flex;
  justify-content: space-between;
  flex-shrink: 0;
`;

const removeButtonCSS = css`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: var(--ac-global-text-color-500);
  margin-left: auto;
  border-radius: 4px;

  &:hover {
    background: var(--ac-global-color-danger-100, #fee2e2);
    color: var(--ac-global-color-danger, #ef4444);
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;

// ============================================================================
// Icons
// ============================================================================

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const SendIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const WandIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M15 4V2" />
    <path d="M15 16v-2" />
    <path d="M8 9h2" />
    <path d="M20 9h2" />
    <path d="M17.8 11.8 19 13" />
    <path d="M15 9h0" />
    <path d="M17.8 6.2 19 5" />
    <path d="m3 21 9-9" />
    <path d="M12.2 6.2 11 5" />
  </svg>
);

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const ArrowBackIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const ClipboardIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
  </svg>
);

const SpinnerIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    style={{ animation: "spin 1s linear infinite" }}
  >
    <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
    <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round" />
  </svg>
);

const CircleIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10" strokeOpacity="0.3" />
  </svg>
);

// ============================================================================
// Component
// ============================================================================

const INITIAL_MESSAGE: WizardMessage = {
  id: "initial",
  role: "assistant",
  content: `Hi! I'm here to help you set up your prompt in the playground.

Tell me about what you're trying to build - what's the goal or task you want your AI to accomplish?

I can also help you set up multiple prompt variations (A, B, C, D) if you want to compare different approaches side-by-side.`,
  timestamp: new Date(),
};

let msgIdCounter = 0;
const genMsgId = () => `msg-${++msgIdCounter}`;

const LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onApplyConfig: (config: WizardGeneratedConfig) => void;
  modelConfig: {
    provider: string;
    modelName: string;
    credentials: Array<{ envVarName: string; value: string }>;
  };
}

export function PlaygroundWizardModal({
  isOpen,
  onClose,
  onApplyConfig,
  modelConfig,
}: Props) {
  const [messages, setMessages] = useState<WizardMessage[]>([INITIAL_MESSAGE]);
  const [phase, setPhase] = useState<WizardPhase>("chat");
  const [inputValue, setInputValue] = useState("");
  const [isResponding, setIsResponding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedConfig, setGeneratedConfig] =
    useState<WizardGeneratedConfig | null>(null);
  const [generationProgress, setGenerationProgress] =
    useState<GenerationProgress | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<WizardPlan | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isResponding]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setTimeout(() => {
        setMessages([{ ...INITIAL_MESSAGE, id: genMsgId() }]);
        setPhase("chat");
        setInputValue("");
        setError(null);
        setGeneratedConfig(null);
        setGenerationProgress(null);
        setGeneratedPlan(null);
      }, 300);
    }
  }, [isOpen]);

  const callLLM = useCallback(
    async (
      systemPrompt: string,
      chatMessages: Array<{ role: "user" | "assistant"; content: string }>,
      temperature: number = 0.7
    ): Promise<string> => {
      // Use the Phoenix GraphQL API for chat completion
      const response = await fetch("/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `
            mutation ChatCompletion($input: ChatCompletionInput!) {
              chatCompletion(input: $input) {
                repetitions {
                  content
                  errorMessage
                }
              }
            }
          `,
          variables: {
            input: {
              messages: [
                { role: "SYSTEM", content: systemPrompt },
                ...chatMessages.map((m) => ({
                  role: m.role === "user" ? "USER" : "AI",
                  content: m.content,
                })),
              ],
              model: {
                providerKey: modelConfig.provider,
                name: modelConfig.modelName,
              },
              credentials: modelConfig.credentials,
              invocationParameters: [
                { invocationName: "temperature", valueFloat: temperature },
              ],
              repetitions: 1,
            },
          },
        }),
      });

      const result = await response.json();

      if (result.errors) {
        throw new Error(result.errors[0]?.message || "API error");
      }

      const rep = result.data?.chatCompletion?.repetitions?.[0];
      if (rep?.errorMessage) {
        throw new Error(rep.errorMessage);
      }

      return rep?.content || "";
    },
    [modelConfig]
  );

  const handleSend = useCallback(async () => {
    const text = inputValue.trim();
    if (!text || isResponding) return;

    const userMsg: WizardMessage = {
      id: genMsgId(),
      role: "user",
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsResponding(true);
    setError(null);

    try {
      const chatHistory = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const response = await callLLM(
        WIZARD_CONVERSATION_SYSTEM_PROMPT,
        chatHistory
      );

      setMessages((prev) => [
        ...prev,
        {
          id: genMsgId(),
          role: "assistant",
          content: response,
          timestamp: new Date(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get response");
    } finally {
      setIsResponding(false);
    }
  }, [inputValue, isResponding, messages, callLLM]);

  /**
   * Helper to parse JSON from LLM response (handles markdown code blocks)
   */
  const parseJsonResponse = (response: string): unknown => {
    let jsonStr = response;
    const match = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (match) {
      jsonStr = match[1].trim();
    }
    return JSON.parse(jsonStr);
  };

  /**
   * Multi-step generation:
   * 1. Generate high-level plan
   * 2. Generate each prompt individually for better quality
   */
  const handleGeneratePlan = useCallback(async () => {
    setPhase("planning");
    setError(null);
    setGenerationProgress({
      currentStep: "planning",
      message: "Creating strategic plan...",
    });

    try {
      const chatHistory = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Step 1: Generate the high-level plan
      const planResponse = await callLLM(
        WIZARD_PLAN_GENERATION_PROMPT,
        chatHistory,
        0.5 // Lower temperature for more consistent planning
      );

      const plan = parseJsonResponse(planResponse) as WizardPlan;
      setGeneratedPlan(plan);

      // Step 2: Generate each prompt in detail
      setPhase("generating");
      const totalPrompts = plan.variations.length;
      const generatedPrompts: PromptConfig[] = [];

      for (let i = 0; i < plan.variations.length; i++) {
        const variation = plan.variations[i];
        
        setGenerationProgress({
          currentStep: "generating",
          currentPromptIndex: i,
          totalPrompts,
          currentPromptLabel: variation.label,
          message: `Crafting prompt ${variation.label}: ${variation.title}...`,
        });

        // Build the context for generating this specific prompt
        const promptGenerationContext = `
SHARED CONTEXT (applies to all variations):
${plan.sharedContext}

VARIATION: ${variation.label} - ${variation.title}

STRATEGY:
${variation.strategy}

KEY DIFFERENTIATORS:
${variation.keyDifferentiators.map((d) => `- ${d}`).join("\n")}

Generate a comprehensive, production-ready system prompt that implements this strategy. The prompt should be detailed (200-500+ words) and include all necessary guidance for the AI.`;

        const promptResponse = await callLLM(
          WIZARD_SINGLE_PROMPT_GENERATION,
          [{ role: "user", content: promptGenerationContext }],
          0.6 // Moderate temperature for creative but consistent output
        );

        const promptResult = parseJsonResponse(promptResponse) as {
          systemPrompt: string;
        };

        generatedPrompts.push({
          label: variation.label,
          systemPrompt: promptResult.systemPrompt,
          userMessageTemplate: plan.userMessageTemplate,
          modelProvider: variation.modelProvider,
          modelName: variation.modelName,
          tools: [],
          invocationParameters: {
            temperature: variation.temperature ?? 0.7,
            maxTokens: variation.maxTokens ?? 2000,
          },
        });
      }

      // Create final config
      const config: WizardGeneratedConfig = {
        description: plan.description,
        prompts: generatedPrompts,
      };

      setGeneratedConfig(config);
      setGenerationProgress(null);
      setPhase("review");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate configuration"
      );
      setGenerationProgress(null);
      setPhase("chat");
    }
  }, [messages, callLLM]);

  const handleApply = useCallback(() => {
    if (!generatedConfig) return;

    setPhase("applying");

    // Small delay to show applying state
    setTimeout(() => {
      onApplyConfig(generatedConfig);
      setPhase("complete");
    }, 500);
  }, [generatedConfig, onApplyConfig]);

  const handleBackToChat = useCallback(() => {
    setPhase("chat");
    setError(null);
  }, []);

  const updatePrompt = useCallback((index: number, updates: Partial<PromptConfig>) => {
    if (!generatedConfig) return;
    const newPrompts = [...generatedConfig.prompts];
    newPrompts[index] = { ...newPrompts[index], ...updates };
    setGeneratedConfig({ ...generatedConfig, prompts: newPrompts });
  }, [generatedConfig]);

  const addPrompt = useCallback(() => {
    if (!generatedConfig) return;
    const lastPrompt = generatedConfig.prompts[generatedConfig.prompts.length - 1];
    const newLabel = LABELS[generatedConfig.prompts.length] || `${generatedConfig.prompts.length + 1}`;
    const newPrompt: PromptConfig = {
      label: newLabel,
      systemPrompt: lastPrompt?.systemPrompt || "",
      userMessageTemplate: lastPrompt?.userMessageTemplate || "",
      modelProvider: lastPrompt?.modelProvider || "OPENAI",
      modelName: lastPrompt?.modelName || "gpt-4o",
      tools: [],
      invocationParameters: {
        temperature: lastPrompt?.invocationParameters?.temperature ?? 0.7,
        maxTokens: lastPrompt?.invocationParameters?.maxTokens ?? 1000,
      },
    };
    setGeneratedConfig({
      ...generatedConfig,
      prompts: [...generatedConfig.prompts, newPrompt],
    });
  }, [generatedConfig]);

  const removePrompt = useCallback((index: number) => {
    if (!generatedConfig || generatedConfig.prompts.length <= 1) return;
    const newPrompts = generatedConfig.prompts.filter((_, i) => i !== index);
    // Re-label prompts
    const relabeledPrompts = newPrompts.map((p, i) => ({
      ...p,
      label: LABELS[i] || `${i + 1}`,
    }));
    setGeneratedConfig({ ...generatedConfig, prompts: relabeledPrompts });
  }, [generatedConfig]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!isOpen) return null;

  const canGeneratePlan = messages.length >= 3 && !isResponding;

  return (
    <div css={overlayCSS} onClick={onClose}>
      <div css={modalCSS} onClick={(e) => e.stopPropagation()}>
        <div css={headerCSS}>
          <h2>
            <WandIcon />
            Playground Wizard
          </h2>
          <button css={closeButtonCSS} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div css={contentCSS}>
          {phase === "chat" && (
            <>
              <div css={messagesCSS}>
                {messages.map((msg) => (
                  <div key={msg.id} css={messageCSS} data-role={msg.role}>
                    <div css={messageLabelCSS} data-role={msg.role}>
                      {msg.role === "user" ? "You" : "Wizard"}
                    </div>
                    <div css={bubbleCSS} data-role={msg.role}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {isResponding && (
                  <div css={messageCSS} data-role="assistant">
                    <div css={messageLabelCSS} data-role="assistant">
                      Wizard
                    </div>
                    <div css={typingCSS}>
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {error && <div css={errorBannerCSS}>{error}</div>}

              <div css={inputAreaCSS}>
                <div css={inputRowCSS}>
                  <input
                    css={textInputCSS}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Describe what you want to build..."
                    disabled={isResponding}
                  />
                  <button
                    css={sendButtonCSS}
                    onClick={handleSend}
                    disabled={isResponding || !inputValue.trim()}
                  >
                    <SendIcon />
                  </button>
                </div>
                <button
                  css={applyButtonCSS}
                  onClick={handleGeneratePlan}
                  disabled={!canGeneratePlan}
                >
                  <ClipboardIcon />
                  Generate Plan
                </button>
              </div>
            </>
          )}

          {(phase === "planning" || phase === "generating") && (
            <div css={loadingContainerCSS}>
              <div css={spinnerCSS} />
              <p style={{ fontSize: 16, fontWeight: 500 }}>
                {generationProgress?.message || "Processing..."}
              </p>

              {generationProgress && (
                <div css={progressContainerCSS}>
                  {generationProgress.currentStep === "generating" &&
                    generationProgress.totalPrompts && (
                      <div css={progressBarCSS}>
                        <div
                          css={progressFillCSS}
                          style={{
                            width: `${
                              ((generationProgress.currentPromptIndex ?? 0) /
                                generationProgress.totalPrompts) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                    )}

                  <div css={progressStepsCSS}>
                    <div
                      css={progressStepCSS}
                      data-active={phase === "planning"}
                      data-complete={phase === "generating"}
                    >
                      {phase === "generating" ? <CheckIcon /> : <SpinnerIcon />}
                      <span>Creating strategic plan</span>
                    </div>

                    {generatedPlan?.variations.map((variation, i) => {
                      const isComplete =
                        generationProgress?.currentStep === "generating" &&
                        (generationProgress.currentPromptIndex ?? 0) > i;
                      const isActive =
                        generationProgress?.currentStep === "generating" &&
                        generationProgress.currentPromptIndex === i;
                      return (
                        <div
                          key={variation.label}
                          css={progressStepCSS}
                          data-active={isActive}
                          data-complete={isComplete}
                        >
                          {isComplete ? (
                            <CheckIcon />
                          ) : isActive ? (
                            <SpinnerIcon />
                          ) : (
                            <CircleIcon />
                          )}
                          <span>
                            Prompt {variation.label}: {variation.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {phase === "review" && generatedConfig && (
            <div css={reviewContainerCSS}>
              <div css={reviewHeaderCSS}>
                <h3>
                  <ClipboardIcon />
                  Review Configuration
                </h3>
                <p>
                  Review and edit the plan below. You can modify prompts, add
                  comparisons, or go back to chat for more changes.
                </p>
              </div>

              <div css={reviewScrollCSS}>
                {generatedConfig.prompts.map((prompt, index) => (
                  <div key={prompt.label} css={promptCardCSS}>
                    <div css={promptHeaderCSS}>
                      <span css={labelBadgeCSS}>{prompt.label}</span>
                      <strong>Prompt {prompt.label}</strong>
                      <span css={modelBadgeCSS}>
                        {prompt.modelProvider} / {prompt.modelName}
                      </span>
                      <span css={modelBadgeCSS}>
                        temp: {prompt.invocationParameters?.temperature ?? 0.7}
                      </span>
                      {generatedConfig.prompts.length > 1 && (
                        <button
                          css={removeButtonCSS}
                          onClick={() => removePrompt(index)}
                          title="Remove this prompt"
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </div>

                    <div css={promptContentCSS}>
                      <div css={fieldGroupCSS}>
                        <label css={labelCSS}>System Prompt</label>
                        <textarea
                          css={textareaCSS}
                          value={prompt.systemPrompt || ""}
                          onChange={(e) =>
                            updatePrompt(index, {
                              systemPrompt: e.target.value,
                            })
                          }
                          placeholder="Enter the system prompt..."
                        />
                      </div>

                      <div css={fieldGroupCSS}>
                        <label css={labelCSS}>User Message Template</label>
                        <textarea
                          css={textareaCSS}
                          value={prompt.userMessageTemplate || ""}
                          onChange={(e) =>
                            updatePrompt(index, {
                              userMessageTemplate: e.target.value,
                            })
                          }
                          placeholder="Enter the user message template with {{variables}}..."
                          style={{ minHeight: 60 }}
                        />
                      </div>

                      <div css={inlineFieldsRowCSS}>
                        <div>
                          <label css={labelCSS}>Provider</label>
                          <select
                            css={inlineInputCSS}
                            style={{ width: "100%" }}
                            value={prompt.modelProvider || "OPENAI"}
                            onChange={(e) =>
                              updatePrompt(index, {
                                modelProvider: e.target.value,
                              })
                            }
                          >
                            <option value="OPENAI">OpenAI</option>
                            <option value="ANTHROPIC">Anthropic</option>
                            <option value="GOOGLE">Google</option>
                            <option value="AZURE_OPENAI">Azure OpenAI</option>
                            <option value="DEEPSEEK">DeepSeek</option>
                            <option value="XAI">xAI</option>
                            <option value="OLLAMA">Ollama</option>
                            <option value="AWS">AWS</option>
                          </select>
                        </div>
                        <div>
                          <label css={labelCSS}>Model</label>
                          <input
                            css={inlineInputCSS}
                            style={{ width: "100%" }}
                            type="text"
                            value={prompt.modelName || ""}
                            onChange={(e) =>
                              updatePrompt(index, { modelName: e.target.value })
                            }
                            placeholder="e.g., gpt-4o"
                          />
                        </div>
                        <div>
                          <label css={labelCSS}>Temperature</label>
                          <input
                            css={inlineInputCSS}
                            style={{ width: "100%" }}
                            type="number"
                            min="0"
                            max="2"
                            step="0.1"
                            value={
                              prompt.invocationParameters?.temperature ?? 0.7
                            }
                            onChange={(e) =>
                              updatePrompt(index, {
                                invocationParameters: {
                                  ...prompt.invocationParameters,
                                  temperature: parseFloat(e.target.value),
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {generatedConfig.prompts.length < 4 && (
                  <button css={addPromptButtonCSS} onClick={addPrompt}>
                    <PlusIcon />
                    Add Another Prompt for Comparison
                  </button>
                )}
              </div>

              {error && <div css={errorBannerCSS}>{error}</div>}

              <div css={reviewFooterCSS}>
                <button
                  css={sendButtonCSS}
                  onClick={handleBackToChat}
                >
                  <ArrowBackIcon />
                  Back to Chat
                </button>
                <button css={applyButtonCSS} onClick={handleApply}>
                  <CheckIcon />
                  Apply {generatedConfig.prompts.length} Prompt
                  {generatedConfig.prompts.length > 1 ? "s" : ""}
                </button>
              </div>
            </div>
          )}

          {phase === "applying" && (
            <div css={loadingContainerCSS}>
              <div css={spinnerCSS} />
              <p>Applying configuration...</p>
              <p
                style={{
                  fontSize: 13,
                  color: "var(--ac-global-text-color-500)",
                }}
              >
                Setting up your playground
              </p>
            </div>
          )}

          {phase === "complete" && (
            <div css={successContainerCSS}>
              <div css={successIconCSS}>
                <CheckIcon />
              </div>
              <p style={{ fontSize: 18, fontWeight: 600 }}>
                Configuration Applied!
              </p>
              <p style={{ color: "var(--ac-global-text-color-500)" }}>
                {generatedConfig?.prompts.length === 1
                  ? "Your playground is now set up and ready to use"
                  : `${generatedConfig?.prompts.length} prompts have been configured for comparison`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
