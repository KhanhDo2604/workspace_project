import { io } from 'socket.io-client';
import keycloak from './keycloak';

export const createSocket = (namespace = '/') => {
    const socket = io(namespace, {
        path: '/socket.io',
        transports: ['websocket'],
        auth: async (callback) => {
            try {
                await keycloak.updateToken(30);
            } catch {
                keycloak.login();
                return;
            }
            callback({ token: keycloak.token });
        },
    });

    socket.on('connect_error', (error) => {
        console.error(`Socket connection to "${namespace}" failed:`, error.message);
    });
    return socket;
};
