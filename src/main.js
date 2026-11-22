import { createServer } from './server.js';
const port=Number(process.env.OPENCHAMBER_SERVICE_PORT);
const token=process.env.OPENCHAMBER_SERVICE_TOKEN;
if(!Number.isInteger(port) || port<1 || port>65535 || !token) throw new Error('OPENCHAMBER_SERVICE_PORT and OPENCHAMBER_SERVICE_TOKEN are required');
createServer({token}).listen(port,'127.0.0.1');
