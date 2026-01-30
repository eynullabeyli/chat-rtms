import { useState, useEffect, useCallback, useRef } from 'react';
import {
    IMessage,
    WSEventType,
    WSMessage,
    InitialMessagesPayload,
    NewMessagePayload,
    SendMessagePayload,
    ErrorPayload,
    UserCountPayload,
    UserListPayload,
    JoinPayload,
} from '@shared/types';

/**
 * Connection status for the WebSocket.
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

/**
 * Error state for chat operations.
 */
export interface ChatError {
    code: string;
    message: string;
    timestamp: number;
}

/**
 * Return type for the useChatSocket hook.
 */
export interface UseChatSocketReturn {
    messages: IMessage[];
    status: ConnectionStatus;
    userCount: number;
    connectedUsers: string[];
    error: ChatError | null;
    sendMessage: (user: string, content: string) => void;
    joinChat: (user: string) => void;
    clearError: () => void;
}

/**
 * Configuration options for the hook.
 */
interface UseChatSocketOptions {
    url: string;
    reconnectAttempts?: number;
    reconnectInterval?: number;
}

/**
 * Custom React hook that abstracts all WebSocket connection logic.
 * Handles connection lifecycle, message state, and reconnection logic.
 */
export function useChatSocket(options: UseChatSocketOptions): UseChatSocketReturn {
    const {
        url,
        reconnectAttempts = 5,
        reconnectInterval = 3000,
    } = options;

    const [messages, setMessages] = useState<IMessage[]>([]);
    const [status, setStatus] = useState<ConnectionStatus>('connecting');
    const [userCount, setUserCount] = useState<number>(0);
    const [connectedUsers, setConnectedUsers] = useState<string[]>([]);
    const [error, setError] = useState<ChatError | null>(null);

    const wsRef = useRef<WebSocket | null>(null);
    const reconnectCountRef = useRef<number>(0);
    const reconnectTimeoutRef = useRef<number | null>(null);
    const isUnmountingRef = useRef<boolean>(false);
    const activeUsernameRef = useRef<string | null>(null);

    /**
     * Clear any pending reconnect timeout.
     */
    const clearReconnectTimeout = useCallback(() => {
        if (reconnectTimeoutRef.current !== null) {
            window.clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }
    }, []);

    /**
     * Handle incoming WebSocket messages.
     */
    const handleMessage = useCallback((event: MessageEvent) => {
        try {
            const data: WSMessage = JSON.parse(event.data);

            switch (data.type) {
                case WSEventType.INITIAL_MESSAGES: {
                    const payload = data.payload as InitialMessagesPayload;
                    setMessages(payload.messages);
                    break;
                }
                case WSEventType.NEW_MESSAGE: {
                    const payload = data.payload as NewMessagePayload;
                    setMessages((prev) => [...prev, payload.message]);
                    break;
                }
                case WSEventType.ERROR: {
                    const payload = data.payload as ErrorPayload;
                    setError({
                        code: payload.code,
                        message: payload.message,
                        timestamp: Date.now(),
                    });
                    break;
                }
                case WSEventType.USER_COUNT: {
                    const payload = data.payload as UserCountPayload;
                    setUserCount(payload.count);
                    break;
                }
                case WSEventType.USER_LIST: {
                    const payload = data.payload as UserListPayload;
                    setConnectedUsers(payload.users);
                    break;
                }
                default:
                    console.warn('Unknown message type:', data.type);
            }
        } catch (err) {
            console.error('Failed to parse WebSocket message:', err);
        }
    }, []);

    /**
     * Join the chat (announce username).
     */
    const joinChat = useCallback((user: string) => {
        // Store username for auto-rejoin logic
        activeUsernameRef.current = user;

        if (wsRef.current?.readyState === WebSocket.OPEN) {
            const payload: JoinPayload = { user };
            const message: WSMessage<JoinPayload> = {
                type: WSEventType.JOIN,
                payload,
            };
            wsRef.current.send(JSON.stringify(message));
        }
    }, []);

    /**
     * Establish WebSocket connection.
     */
    const connect = useCallback(() => {
        if (isUnmountingRef.current) return;

        // Close existing connection if any
        if (wsRef.current) {
            wsRef.current.close();
        }

        setStatus(reconnectCountRef.current > 0 ? 'reconnecting' : 'connecting');

        try {
            const ws = new WebSocket(url);
            wsRef.current = ws;

            ws.onopen = () => {
                console.log('WebSocket connected');
                setStatus('connected');
                reconnectCountRef.current = 0;
                setError(null);

                // Auto-rejoin if we have an active username (recovering session)
                if (activeUsernameRef.current) {
                    console.log(`♻️ Restoring session for user: ${activeUsernameRef.current}`);
                    const payload: JoinPayload = { user: activeUsernameRef.current };
                    const message: WSMessage<JoinPayload> = {
                        type: WSEventType.JOIN,
                        payload,
                    };
                    ws.send(JSON.stringify(message));
                }
            };

            ws.onmessage = handleMessage;

            ws.onclose = (event) => {
                console.log('WebSocket closed:', event.code, event.reason);

                if (!isUnmountingRef.current) {
                    setStatus('disconnected');
                    // Don't clear users immediately to prevent UI flicker during reconnection
                    // setConnectedUsers([]);

                    // Attempt to reconnect
                    if (reconnectCountRef.current < reconnectAttempts) {
                        reconnectCountRef.current += 1;
                        console.log(`Reconnecting... Attempt ${reconnectCountRef.current}/${reconnectAttempts}`);

                        reconnectTimeoutRef.current = window.setTimeout(() => {
                            connect();
                        }, reconnectInterval);
                    } else {
                        setError({
                            code: 'CONNECTION_FAILED',
                            message: 'Unable to connect to the server. Please refresh the page.',
                            timestamp: Date.now(),
                        });
                    }
                }
            };

            ws.onerror = (event) => {
                console.error('WebSocket error:', event);
            };
        } catch (err) {
            console.error('Failed to create WebSocket:', err);
            setStatus('disconnected');
        }
    }, [url, handleMessage, reconnectAttempts, reconnectInterval]);

    /**
     * Send a message through the WebSocket.
     */
    const sendMessage = useCallback((user: string, content: string) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) {
            setError({
                code: 'NOT_CONNECTED',
                message: 'Not connected to the server. Please wait...',
                timestamp: Date.now(),
            });
            return;
        }

        // Ensure username is consistent
        activeUsernameRef.current = user;

        const payload: SendMessagePayload = { user, content };
        const message: WSMessage<SendMessagePayload> = {
            type: WSEventType.SEND_MESSAGE,
            payload,
        };

        wsRef.current.send(JSON.stringify(message));
    }, []);

    /**
     * Clear the current error.
     */
    const clearError = useCallback(() => {
        setError(null);
    }, []);

    /**
     * Initialize connection on mount and cleanup on unmount.
     */
    useEffect(() => {
        isUnmountingRef.current = false;
        connect();

        return () => {
            isUnmountingRef.current = true;
            clearReconnectTimeout();

            if (wsRef.current) {
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [connect, clearReconnectTimeout]);

    return {
        messages,
        status,
        userCount,
        connectedUsers,
        error,
        sendMessage,
        joinChat,
        clearError,
    };
}
