$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
$ComposeFile = Join-Path $Root ".env.wechat-resolver.compose.yml"
$StateDir = Join-Path $env:LOCALAPPDATA "cobalt\dev"

function Stop-DevService {
    param([string]$Name)

    $StateFile = Join-Path $StateDir "$Name.json"
    if (-not (Test-Path $StateFile)) {
        Write-Host "$Name 没有由启动脚本创建的运行记录，跳过。"
        return
    }

    try {
        $State = Get-Content $StateFile -Raw | ConvertFrom-Json
    } catch {
        Remove-Item $StateFile -Force
        Write-Warning "$Name 的运行记录已损坏，已清理。"
        return
    }

    $Process = Get-Process -Id $State.Id -ErrorAction SilentlyContinue
    if ($Process) {
        if ($Process.StartTime.ToString("o") -ne $State.StartedAt) {
            Write-Warning "$Name 的 PID 已被其他进程使用，未执行停止操作。"
        } else {
            # taskkill /T 会同时结束 pnpm、cmd 和 Node.js 子进程。
            & taskkill.exe /PID $State.Id /T /F 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) {
                Write-Host "$Name 已停止。"
            } else {
                Write-Warning "$Name 停止失败，请手动检查 PID $($State.Id)。"
                return
            }
        }
    } else {
        Write-Host "$Name 已经停止。"
    }

    Remove-Item $StateFile -Force -ErrorAction SilentlyContinue
}

Stop-DevService -Name "web"
Stop-DevService -Name "api"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Warning "未找到 docker 命令，无法停止视频号解析容器。"
    return
}

& $env:ComSpec /d /c "docker info >nul 2>nul"
if ($LASTEXITCODE -ne 0) {
    Write-Warning "Docker 引擎未运行，视频号解析容器会随 Docker Desktop 停止，无需额外操作。"
    return
}

Write-Host "正在停止微信视频号解析服务……"
& docker compose -f $ComposeFile down
if ($LASTEXITCODE -ne 0) {
    throw "微信视频号解析服务停止失败。"
}

Write-Host ""
Write-Host "本项目的前端、API 和 Docker 解析服务均已停止。"
