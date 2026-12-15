#!/usr/bin/env python3
"""Small local server for the game. Python's built-in one drops connections when a page asks for many files at once."""
import functools, http.server, os, sys, webbrowser

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True

class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def log_message(self, *a):
        pass

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    here = os.path.dirname(os.path.abspath(__file__))
    with Server(('', port), functools.partial(Handler, directory=here)) as s:
        url = f'http://localhost:{port}'
        print(f'Nge Bawa is running at {url}  (Ctrl+C to stop)')
        if '--no-open' not in sys.argv:
            webbrowser.open(url)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass
