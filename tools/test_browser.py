"""Run from the Nihongo jouzu repository root with its Python environment."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
from werkzeug.serving import make_server, WSGIRequestHandler

root = Path.cwd()
sys.path.insert(0, str(root))
from server.app import create_app


class Quiet(WSGIRequestHandler):
    def log_request(self, *args, **kwargs):
        pass


def run(directory, suite):
    app = create_app(dict(DATABASE=str(Path(directory) / 'test.sqlite3'),
                          BEHIND_PROXY=False, COOKIE_SECURE=False,
                          TRUSTED_HOSTS=['127.0.0.1']))
    server = make_server('127.0.0.1', 0, app, threaded=True, request_handler=Quiet)
    app.config['PUBLIC_ORIGIN'] = f'http://127.0.0.1:{server.server_port}'
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        env = dict(os.environ, NIHONGO_TEST_URL=app.config['PUBLIC_ORIGIN'])
        check = Path(__file__).with_name(suite + '.browser.cjs')
        subprocess.run(['node', check], env=env, timeout=100, check=True)
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


if __name__ == '__main__':
    for suite in ['sync', 'accounts']:
        with tempfile.TemporaryDirectory() as directory:
            run(directory, suite)
