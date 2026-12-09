import { createContext, useContext } from "react";
import { ChatContextType } from "../types/chat";

export interface OpenSupportChatOptions {
  contextType?: ChatContextType;
  contextId?: number;
  initialMessage?: string;
}

export interface SupportChatContextValue {
  isOpen: boolean;
  openSupportChat: (options?: OpenSupportChatOptions) => void;
  closeSupportChat: () => void;
}

export const SupportChatContext = createContext<SupportChatContextValue | undefined>(undefined);

export const useSupportChat = (): SupportChatContextValue | undefined => {
  return useContext(SupportChatContext);
};
