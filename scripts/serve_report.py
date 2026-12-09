#!/usr/bin/env python3
"""Serve the generated report on loopback until dev_down.sh requests shutdown."""
import os
import sys
import time
from contextlib import contextmanager
from fcntl import LOCK_EX, flock
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

state = Path(".local/status-server.running")
stop = state.with_suffix(".stop")


@contextmanager
def lock_state():
    # Lock the directory so replacing a stale marker cannot invalidate the lock.
    fd = os.open(state.parent, os.O_RDONLY)
    try:
        flock(fd, LOCK_EX)
        yield
    finally:
        os.close(fd)


def clear_state():
    stop.unlink(missing_ok=True)
    state.unlink(missing_ok=True)


def running_pid():
    try:
        pid = int(state.read_text())
        if pid > 0:
            try:
                os.kill(pid, 0)
            except PermissionError:
                pass
            return pid
    except (FileNotFoundError, ValueError, OverflowError, ProcessLookupError):
        pass
    clear_state()
    return None


def shutdown():
    if state.parent.is_dir():
        with lock_state():
            pid = running_pid()
            if pid is not None:
                stop.touch()
        if pid is not None:
            for _ in range(30):
                with lock_state():
                    if running_pid() != pid:
                        print("Status server stopped.")
                        return
                time.sleep(0.1)
            sys.exit("The server did not confirm shutdown.")
    print("Status server is stopped.")


if sys.argv[1:] == ["--stop"]:
    shutdown()
else:
    directory, port = sys.argv[1:]
    handler = partial(SimpleHTTPRequestHandler, directory=directory)
    with ThreadingHTTPServer(("127.0.0.1", int(port)), handler) as server:
        server.timeout = 0.25
        with lock_state():
            if running_pid() is not None:
                sys.exit("Status server is already running.")
            state.write_text(f"{os.getpid()}\n")
        try:
            print(f"Status report serving at http://127.0.0.1:{server.server_port}/", flush=True)
            while not stop.exists():
                server.handle_request()
        except KeyboardInterrupt:
            pass
        finally:
            with lock_state():
                clear_state()
