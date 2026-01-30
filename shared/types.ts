/**
 * Shared TypeScript interfaces used across the entire stack.
 * This ensures full-stack type safety for our real-time chat application.
 */

/**
 * Core message interface representing a chat message.
 * Used by both frontend and backend.
 */
export interface IMessage {
  id: string;
  user: string;
  content: string;
  timestamp: number;
}

/**
 * WebSocket event types for type-safe message handling.
 */
export enum WSEventType {
  // Server -> Client events
  INITIAL_MESSAGES = 'initial_messages',
  NEW_MESSAGE = 'new_message',
  ERROR = 'error',
  USER_COUNT = 'user_count',
  USER_LIST = 'user_list',

  // Client -> Server events
  SEND_MESSAGE = 'send_message',
  JOIN = 'join',
}

/**
 * Base WebSocket message structure.
 */
export interface WSMessage<T = unknown> {
  type: WSEventType;
  payload: T;
}

/**
 * Initial messages payload sent to newly connected clients.
 */
export interface InitialMessagesPayload {
  messages: IMessage[];
}

/**
 * New message payload for broadcasting.
 */
export interface NewMessagePayload {
  message: IMessage;
}

/**
 * Send message payload from client.
 */
export interface SendMessagePayload {
  user: string;
  content: string;
}

/**
 * Error payload for validation errors.
 */
export interface ErrorPayload {
  code: string;
  message: string;
}

/**
 * User count payload for connection updates.
 */
export interface UserCountPayload {
  count: number;
}

/**
 * User list payload for sidebar.
 */
export interface UserListPayload {
  users: string[];
}

/**
 * Join payload when user enters name.
 */
export interface JoinPayload {
  user: string;
}

/**
 * Validation constants shared across the stack.
 */
export const VALIDATION = {
  MAX_MESSAGE_LENGTH: 500,
  MAX_USERNAME_LENGTH: 50,
  MIN_MESSAGE_LENGTH: 1,
  MIN_USERNAME_LENGTH: 1,
  MAX_STORED_MESSAGES: 10,
} as const;
