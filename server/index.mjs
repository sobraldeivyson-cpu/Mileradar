import { createServer } from 'node:http';
import { loadConfig } from './config.mjs';
import { createApplication } from './application.mjs';

const flag = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name)+1] : undefined;
const port = Number(flag('--port') ?? process.env.PORT ?? 3000);
const host = flag('--host') || process.env.HOST || '127.0.0.1';
process.umask(0o077);
const app = createApplication(loadConfig());
const server = createServer(app.handle);
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.on('error', error => {
  app.close();
  console.error('Falha ao iniciar o servidor:', error.message);
  process.exitCode = 1;
});
server.listen(port,host,()=>console.log('MileRadar em http://'+host+':'+server.address().port));
