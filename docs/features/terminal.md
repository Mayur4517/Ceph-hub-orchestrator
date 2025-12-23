# Web Terminal

Sometimes, a GUI isn't enough. Ceph Hub includes a fully-featured, low-latency web terminal that connects you directly to the cluster's shell.

## Architecture

The terminal is not just a simple SSH client. It is powered by `node-pty` and `xterm.js` over WebSockets.

1.  **Frontend**: `xterm.js` renders the terminal canvas and captures keystrokes.
2.  **Transport**: Keystrokes are sent via `socket.io` to the backend.
3.  **Backend**: `node-pty` spawns a pseudo-terminal session.
4.  **Connection**: The backend initiates an SSH session to the cluster's manager node using the stored keys.

## Usage

### Launching
Click the **Terminal (>_)** icon in the top navigation bar or on any cluster card.

### Features
*   **Auto-Authentication**: Logged in instantly as `root` (via key-based auth).
*   **Context Aware**: Opens shell on the active Manager node of the selected cluster.
*   **Clipboard**: Support for Copy/Paste (browser permissions required).
*   **Resizing**: responsive terminal that adjusts to your window size.

### Security
! The terminal provides **root access**. Access is restricted to users with the `admin` role. All sessions are logged in the backend audit log.
