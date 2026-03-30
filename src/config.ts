export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

export const api = (path: string) => `${BASE_PATH}/api${path}`;
