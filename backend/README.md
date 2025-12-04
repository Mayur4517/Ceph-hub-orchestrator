Ceph Hub Backend — Command Execution API

This backend exposes simple HTTP endpoints to run local shell commands and remote SSH commands.

Quick start (development, no containers):

1. Install dependencies

```bash
cd packages/ceph-hub-backend
npm install
```

2. (Optional) Set a bearer token to protect exec/ssh endpoints:

```bash
export BEARER_TOKEN="my-secret-token"
```

3. Start server

```bash
npm start
```

Endpoints

- POST /api/exec
  - Body: { command: string, args?: string[], cwd?: string, timeoutMs?: number }
  - Runs a local command using spawn (shell=false). Returns JSON: { command, args, cwd, code, signal, stdout, stderr, killedByTimeout }

- POST /api/ssh
  - Body: { host, port?, username, password?, privateKey?, passphrase?, command }
  - Uses `ssh2` to connect and run the command. Returns JSON: { host, username, command, exitCode, stdout, stderr }

Security notes

- These endpoints execute arbitrary commands on the host. In development the BEARER_TOKEN is optional. For any real deployment, set `BEARER_TOKEN` and place the server behind a firewall or reverse proxy with authentication.
- Consider implementing a command whitelist or RBAC for production.

Why this exists

You asked to remove the cockpit dependency and run commands locally (no containers). This backend provides the primitives to do so. After we validate and test these endpoints you can wire the frontend to call them.
