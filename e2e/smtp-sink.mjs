/** Accepts mail on port 4126 and lists it as JSON on port 4125. Test use only. */
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';

const messages = [];
createServer((socket) => {
  let buffer = '';
  let inData = false;
  let to = '';
  const reply = (line) => socket.write(`${line}\r\n`);
  socket.on('error', () => socket.destroy());
  socket.setEncoding('utf8');
  reply('220 sink');
  socket.on('data', (chunk) => {
    buffer += chunk;
    for (;;) {
      const end = buffer.indexOf(inData ? '\r\n.\r\n' : '\r\n');
      if (end < 0) return;
      const text = buffer.slice(0, end);
      buffer = buffer.slice(end + (inData ? 5 : 2));
      if (inData) {
        const body = text.replace(/=\r\n/g, '').replace(/=3D/g, '=');
        messages.push({ to, body });
        inData = false;
        reply('250 stored');
      } else if (/^DATA/i.test(text)) {
        inData = true;
        reply('354 go ahead');
      } else if (/^QUIT/i.test(text)) {
        reply('221 bye');
        socket.end();
      } else {
        to = /^RCPT TO:<(.+)>/i.exec(text)?.[1] ?? to;
        reply('250 ok');
      }
    }
  });
}).listen(4126, '127.0.0.1');

createHttpServer((_request, response) => {
  response.setHeader('content-type', 'application/json').end(JSON.stringify(messages));
}).listen(4125, '127.0.0.1');
