export class AppError extends Error {
    constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
export const reject = (status, code, message) => { throw new AppError(status, code, message); };
export const invalid = message => reject(400, 'VALIDATION', message);
export const forbidden = () => reject(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
export const unauthorized = () => reject(401, 'UNAUTHORIZED', 'A valid authentication token is required.');
