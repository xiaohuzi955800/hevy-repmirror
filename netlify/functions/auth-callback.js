import { callbackHandler } from '../../lib/handlers.js';
import { toNetlifyFunction } from '../../lib/netlify-adapter.js';

export default toNetlifyFunction(callbackHandler);
