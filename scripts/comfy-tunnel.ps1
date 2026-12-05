# Auto-reconnecting SSH reverse tunnel: exposes local 127.0.0.1:8188 (ComfyUI)
# onto 127.0.0.1:8188 of the US West server (aliyun-root) without opening public ports.
$ErrorActionPreference = 'Continue'
while ($true) {
  $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  Write-Output "[$ts] Starting ComfyUI reverse tunnel (127.0.0.1:8188 -> aliyun-root:127.0.0.1:8188)..."
  ssh -N -T `
    -o BatchMode=yes `
    -o ConnectTimeout=10 `
    -o ExitOnForwardFailure=yes `
    -o ServerAliveInterval=15 `
    -o ServerAliveCountMax=3 `
    -R 127.0.0.1:8188:127.0.0.1:8188 `
    aliyun-root
  $ts2 = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  Write-Output "[$ts2] Tunnel exited ($LASTEXITCODE), reconnecting in 5s..."
  Start-Sleep -Seconds 5
}
