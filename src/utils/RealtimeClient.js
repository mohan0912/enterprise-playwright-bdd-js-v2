const WebSocket = require('ws');
const EventSource = require('eventsource');

/**
 * RealtimeClient - Provides WebSocket and Server-Sent Events (SSE) connections.
 * 
 * Offers simple, promise-based WebSocket and SSE utilities for real-time communication testing.
 */
class RealtimeClient {
  // ---------------- WebSocket ----------------

  /**
   * Establish a WebSocket connection.
   * 
   * @param {string} url - The WebSocket URL to connect to.
   * @returns {Promise<WebSocket>} Resolves with an active WebSocket instance.
   * 
   * @example
   * const ws = await RealtimeClient.websocket('wss://example.com/socket');
   * ws.send('Hello!');
   */
  static websocket(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);

      ws.on('open', () => {
        console.log(`✅ Connected to WebSocket: ${url}`);
        resolve(ws);
      });

      ws.on('error', (err) => {
        reject(new Error(`❌ WebSocket error: ${err.message || err}`));
      });
    });
  }

  // ---------------- SSE ----------------

  /**
   * Establish a Server-Sent Events (SSE) connection.
   * 
   * @param {string} url - The SSE endpoint URL.
   * @returns {EventSource} EventSource instance for listening to server-sent messages.
   * 
   * @example
   * const sse = RealtimeClient.sse('https://example.com/events');
   * sse.onmessage = (msg) => console.log('New message:', msg.data);
   */
  static sse(url) {
    const es = new EventSource(url);

    es.onopen = () => {
      console.log(`✅ Connected to SSE: ${url}`);
    };

    es.onerror = (err) => {
      console.error('❌ SSE error:', err);
    };

    return es;
  }
}

module.exports = { RealtimeClient };
