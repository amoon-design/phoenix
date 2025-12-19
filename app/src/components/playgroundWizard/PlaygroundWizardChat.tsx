import { useCallback, useEffect, useRef, useState } from "react";
import { Input } from "react-aria-components";
import { css } from "@emotion/react";

import { Button } from "@phoenix/components/button";
import { TextField } from "@phoenix/components/field";
import { Icon, Icons } from "@phoenix/components/icon";
import { Flex } from "@phoenix/components/layout";
import { ConnectedMarkdownBlock } from "@phoenix/components/markdown";
import { View } from "@phoenix/components/view";

import { WizardMessage } from "./types";

const chatContainerCSS = css`
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
`;

const messagesContainerCSS = css`
  flex: 1 1 auto;
  overflow-y: auto;
  padding: var(--ac-global-dimension-size-200);
  display: flex;
  flex-direction: column;
  gap: var(--ac-global-dimension-size-200);
`;

const messageCSS = css`
  display: flex;
  flex-direction: column;
  gap: var(--ac-global-dimension-size-50);
  max-width: 85%;

  &[data-role="user"] {
    align-self: flex-end;
  }

  &[data-role="assistant"] {
    align-self: flex-start;
  }
`;

const messageBubbleCSS = css`
  padding: var(--ac-global-dimension-size-100)
    var(--ac-global-dimension-size-150);
  font-size: var(--ac-global-font-size-s);
  line-height: var(--ac-global-line-height-m);
  word-wrap: break-word;
  white-space: pre-wrap;

  &[data-role="user"] {
    background-color: var(--ac-global-color-primary);
    color: var(--ac-global-color-grey-50);
    border-radius: var(--ac-global-rounding-large)
      var(--ac-global-rounding-large) 0 var(--ac-global-rounding-large);
  }

  &[data-role="assistant"] {
    background-color: var(--ac-global-background-color-light);
    color: var(--ac-global-text-color-900);
    border-radius: var(--ac-global-rounding-large)
      var(--ac-global-rounding-large) var(--ac-global-rounding-large) 0;
    border: 1px solid var(--ac-global-border-color-light);

    /* Markdown styling */
    p {
      margin: 0;
    }
    p + p {
      margin-top: var(--ac-global-dimension-size-100);
    }
    ul,
    ol {
      margin: var(--ac-global-dimension-size-50) 0;
      padding-left: var(--ac-global-dimension-size-200);
    }
    code {
      background-color: var(--ac-global-color-grey-200);
      padding: 2px 4px;
      border-radius: var(--ac-global-rounding-small);
      font-size: var(--ac-global-font-size-xs);
    }
  }
`;

const messageRoleLabelCSS = css`
  font-size: var(--ac-global-font-size-xs);
  color: var(--ac-global-text-color-500);
  font-weight: 500;

  &[data-role="user"] {
    text-align: right;
  }
`;

const inputContainerCSS = css`
  flex: 0 0 auto;
  padding: var(--ac-global-dimension-size-200);
  border-top: 1px solid var(--ac-global-border-color-light);
  background-color: var(--ac-global-background-color-dark);
`;

const typingIndicatorCSS = css`
  display: flex;
  align-items: center;
  gap: var(--ac-global-dimension-size-50);
  padding: var(--ac-global-dimension-size-100)
    var(--ac-global-dimension-size-150);
  background-color: var(--ac-global-background-color-light);
  border-radius: var(--ac-global-rounding-large);
  border: 1px solid var(--ac-global-border-color-light);
  max-width: 100px;

  .dot {
    width: 6px;
    height: 6px;
    background-color: var(--ac-global-text-color-500);
    border-radius: 50%;
    animation: bounce 1.4s infinite ease-in-out both;
  }

  .dot:nth-of-type(1) {
    animation-delay: -0.32s;
  }

  .dot:nth-of-type(2) {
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

function TypingIndicator() {
  return (
    <div css={typingIndicatorCSS}>
      <span className="dot" />
      <span className="dot" />
      <span className="dot" />
    </div>
  );
}

function ChatMessage({ message }: { message: WizardMessage }) {
  const isUser = message.role === "user";

  return (
    <div css={messageCSS} data-role={message.role}>
      <div css={messageRoleLabelCSS} data-role={message.role}>
        {isUser ? "You" : "Wizard"}
      </div>
      <div css={messageBubbleCSS} data-role={message.role}>
        {isUser ? (
          message.content
        ) : (
          <ConnectedMarkdownBlock>{message.content}</ConnectedMarkdownBlock>
        )}
      </div>
    </div>
  );
}

interface PlaygroundWizardChatProps {
  messages: WizardMessage[];
  isAiResponding: boolean;
  error: string | null;
  onSendMessage: (message: string) => void;
  onApply: () => void;
}

export function PlaygroundWizardChat({
  messages,
  isAiResponding,
  error,
  onSendMessage,
  onApply,
}: PlaygroundWizardChatProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState("");

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAiResponding]);

  const handleSend = useCallback(() => {
    const value = inputValue.trim();
    if (!value || isAiResponding) return;

    onSendMessage(value);
    setInputValue("");
  }, [inputValue, isAiResponding, onSendMessage]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // User needs at least 1 back-and-forth to apply (initial AI message + user message + AI response)
  const canApply = messages.length >= 3 && !isAiResponding;

  return (
    <div css={chatContainerCSS}>
      <div css={messagesContainerCSS}>
        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} />
        ))}
        {isAiResponding && (
          <div css={messageCSS} data-role="assistant">
            <div css={messageRoleLabelCSS} data-role="assistant">
              Wizard
            </div>
            <TypingIndicator />
          </div>
        )}
        {error && (
          <View
            backgroundColor="danger"
            padding="size-100"
            borderRadius="medium"
          >
            <Flex direction="row" gap="size-100" alignItems="center">
              <Icon svg={<Icons.AlertCircleOutline />} color="danger" />
              <span>{error}</span>
            </Flex>
          </View>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div css={inputContainerCSS}>
        <Flex direction="column" gap="size-100">
          <Flex direction="row" gap="size-100">
            <View flex="1 1 auto">
              <TextField
                size="M"
                aria-label="Message input"
                isDisabled={isAiResponding}
              >
                <Input
                  ref={inputRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Describe what you want to build..."
                  onKeyDown={handleKeyDown}
                />
              </TextField>
            </View>
            <Button
              size="M"
              variant="default"
              isDisabled={isAiResponding || !inputValue.trim()}
              onPress={handleSend}
              aria-label={isAiResponding ? "Sending..." : "Send"}
              leadingVisual={
                isAiResponding ? (
                  <Icon svg={<Icons.LoadingOutline />} />
                ) : (
                  <Icon svg={<Icons.PaperPlaneOutline />} />
                )
              }
            />
          </Flex>
          <Flex direction="row" justifyContent="end">
            <Button
              size="M"
              variant="primary"
              isDisabled={!canApply}
              onPress={onApply}
              leadingVisual={<Icon svg={<Icons.CheckmarkOutline />} />}
            >
              Apply Configuration
            </Button>
          </Flex>
        </Flex>
      </div>
    </div>
  );
}
