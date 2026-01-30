import { WebSocketServer, WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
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
    VALIDATION,
} from '../../shared/types.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 8080;

/**
 * In-memory message storage for the last 10 messages.
 * This is the single source of truth for chat history.
 */
let messageHistory: IMessage[] = [];

/**
 * Map of connected clients to their usernames.
 * Key: WebSocket connection
 * Value: Username (or empty string if not joined yet)
 */
const clients = new Map<WebSocket, string>();

/**
 * Create and configure the WebSocket server.
 */
const wss = new WebSocketServer({ port: PORT });

console.log(`🚀 WebSocket server starting on port ${PORT}...`);

/**
 * Utility function to send a typed message to a client.
 */
function sendMessage<T>(ws: WebSocket, type: WSEventType, payload: T): void {
    if (ws.readyState === WebSocket.OPEN) {
        const message: WSMessage<T> = { type, payload };
        ws.send(JSON.stringify(message));
    }
}

/**
 * Broadcast a message to all connected clients.
 */
function broadcast<T>(type: WSEventType, payload: T): void {
    const message: WSMessage<T> = { type, payload };
    const messageString = JSON.stringify(message);

    clients.forEach((_, client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(messageString);
        }
    });
}

/**
 * Broadcast the current user count and list to all clients.
 */
function broadcastUserUpdates(): void {
    // Broadcast count
    const countPayload: UserCountPayload = { count: clients.size };
    broadcast(WSEventType.USER_COUNT, countPayload);

    // Broadcast list of named users (only those who have joined)
    const namedUsers = Array.from(clients.values()).filter((name): name is string => !!name && name.length > 0);
    const listPayload: UserListPayload = { users: namedUsers };
    broadcast(WSEventType.USER_LIST, listPayload);
}

/**
 * Validate incoming message content.
 */
function validateMessage(payload: SendMessagePayload): string | null {
    if (!payload || typeof payload !== 'object') {
        return 'Invalid message format';
    }

    const { user, content } = payload;

    if (!user || typeof user !== 'string' || user.trim().length < VALIDATION.MIN_USERNAME_LENGTH) {
        return 'Invalid username';
    }

    if (!content || typeof content !== 'string' || content.trim().length < VALIDATION.MIN_MESSAGE_LENGTH) {
        return 'Invalid content';
    }

    return null;
}

/**
 * Add a message to history.
 */
function addMessageToHistory(message: IMessage): void {
    messageHistory.push(message);
    if (messageHistory.length > VALIDATION.MAX_STORED_MESSAGES) {
        messageHistory = messageHistory.slice(-VALIDATION.MAX_STORED_MESSAGES);
    }
}

/**
 * Handle incoming messages from a client.
 */
function handleMessage(ws: WebSocket, data: string): void {
    try {
        const parsed: WSMessage<any> = JSON.parse(data);

        switch (parsed.type) {
            case WSEventType.JOIN: {
                const payload = parsed.payload as JoinPayload;
                const name = payload.user?.trim();

                if (name && name.length >= VALIDATION.MIN_USERNAME_LENGTH) {
                    clients.set(ws, name);
                    broadcastUserUpdates();
                    console.log(`👤 User joined: ${name}`);
                }
                break;
            }

            case WSEventType.SEND_MESSAGE: {
                const payload = parsed.payload as SendMessagePayload;
                const validationError = validateMessage(payload);

                if (validationError) {
                    sendMessage<ErrorPayload>(ws, WSEventType.ERROR, {
                        code: 'VALIDATION_ERROR',
                        message: validationError,
                    });
                    return;
                }

                // Ensure the user is "joined" if they send a message
                if (!clients.get(ws)) {
                    clients.set(ws, payload.user.trim());
                    broadcastUserUpdates();
                }

                const newMessage: IMessage = {
                    id: uuidv4(),
                    user: payload.user.trim(),
                    content: payload.content.trim(),
                    timestamp: Date.now(),
                };

                addMessageToHistory(newMessage);
                broadcast(WSEventType.NEW_MESSAGE, { message: newMessage });
                console.log(`📨 Message from ${newMessage.user}: ${newMessage.content.substring(0, 50)}...`);
                break;
            }

            default:
                console.warn(`Unknown event type: ${parsed.type}`);
        }
    } catch (error) {
        console.error('Error parsing message:', error);
    }
}

/**
 * Handle new WebSocket connections.
 */
wss.on('connection', (ws: WebSocket) => {
    // Add client with empty name
    clients.set(ws, '');

    // Send initial history
    sendMessage(ws, WSEventType.INITIAL_MESSAGES, { messages: messageHistory });

    // Broadcast update (count increases)
    broadcastUserUpdates();

    ws.on('message', (data: Buffer) => {
        handleMessage(ws, data.toString());
    });

    ws.on('close', () => {
        clients.delete(ws);
        broadcastUserUpdates();
    });

    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        clients.delete(ws);
        broadcastUserUpdates();
    });
});

console.log(`✅ WebSocket server is running on ws://localhost:${PORT}`);
