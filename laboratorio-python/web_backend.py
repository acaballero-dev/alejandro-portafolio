"""Transport for the Thonny CPython backend inside one browser worker."""

import os
import sys
import lab_io

from thonny.common import EOFCommand, InputSubmission, ToplevelCommand
from thonny.plugins.cpython_backend.cp_back import MainCPythonBackend


class BrowserBackend(MainCPythonBackend):
    def send_message(self, message):
        if message.event_type == "ProgramOutput":
            lab_io.write(message.stream_name, message.data)

    def _fetch_next_incoming_message(self, timeout=None):
        line = lab_io.read_line()
        return EOFCommand() if line is None else InputSubmission(data=line + "\n")

    def _load_plugins(self):
        # The desktop plug-ins require GUI or host processes. Run uses the core backend.
        pass


def run_file(path):
    # The desktop launcher starts a fresh process for Run. Each web run has its own worker.
    while "" in sys.path:
        sys.path.remove("")
    backend = BrowserBackend(os.path.dirname(path), {})
    try:
        result = backend._cmd_Run(ToplevelCommand("Run", args=[path], tty_mode=True))
    except SystemExit as exc:
        if exc.code not in (0, None):
            lab_io.write("stderr", f"SystemExit: {exc.code}\n")
        return exc.code in (0, None)
    if "user_exception" in result:
        for text, *_ in result.user_exception["items"]:
            lab_io.write("stderr", text)
        return False
    return True
