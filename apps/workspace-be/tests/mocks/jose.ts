export class JOSEError extends Error {}

export const errors = { JOSEError };
export const createRemoteJWKSet = jest.fn(() => jest.fn());
export const jwtVerify = jest.fn();
