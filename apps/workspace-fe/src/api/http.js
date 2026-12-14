import keycloak from '@/lib/keycloak';
import axios from 'axios';

// Create a pre-configured Axios instance with a common base URL
// and default headers for all requests.
const http = axios.create({
    baseURL: import.meta.env.VITE_BACKEND_URL, // Backend server URL from environment variables
    headers: { 'Content-Type': 'application/json' }, // All requests send/receive JSON data
});

http.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (error.response?.status !== 401 || originalRequest._retried) {
            return Promise.reject(error);
        }

        originalRequest._retried = true;

        try {
            await keycloak.updateToken(-1);
        } catch {
            keycloak.login();
            return Promise.reject(error);
        }

        return http(originalRequest);
    },
);

export default http;
