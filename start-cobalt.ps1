$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
$ComposeFile = Join-Path $Root ".env.wechat-resolver.compose.yml"
$StateDir = Join-Path $env:LOCALAPPDATA "cobalt\dev"

function Test-DockerEngine {
    & docker info 2>$null | Out-Null
    return $LASTEXITCODE -eq 0
}

function Start-DevService {
    param(
        [string]$Name,
        [string]$WorkingDirectory,
        [string]$Script
    )

    $StateFile = Join-Path $StateDir "$Name.json"
    $StdoutLog = Join-Path $StateDir "$Name.out.log"
    $StderrLog = Join-Path $StateDir "$Name.err.log"

    if (Test-Path $StateFile) {
        try {
            $State = Get-Content $StateFile -Raw | ConvertFrom-Json
            $RunningProcess = Get-Process -Id $State.Id -ErrorAction SilentlyContinue
            if ($RunningProcess -and $RunningProcess.StartTime.ToString("o") -eq $State.StartedAt) {
                Write-Host "$Name 已在运行（PID: $($State.Id)），跳过启动。"
                return
            }
        } catch {
            # 损坏的状态文件不应阻止重新启动。
        }
        Remove-Item $StateFile -Force -ErrorAction SilentlyContinue
    }

    # 通过 cmd 启动 pnpm，停止时可按进程树一并结束 Node.js 子进程。
    $Arguments = '/d /c ""{0}" {1}"' -f $PnpmPath, $Script
    $Process = Start-Process `
        -FilePath $env:ComSpec `
        -ArgumentList $Arguments `
        -WorkingDirectory $WorkingDirectory `
        -WindowStyle Hidden `
        -RedirectStandardOutput $StdoutLog `
        -RedirectStandardError $StderrLog `
        -PassThru

    [pscustomobject]@{
        Id = $Process.Id
        StartedAt = $Process.StartTime.ToString("o")
        Root = $Root
    } | ConvertTo-Json | Set-Content $StateFile -Encoding UTF8

    Start-Sleep -Seconds 2
    if ($Process.HasExited) {
        throw "$Name 启动失败，请查看日志：$StderrLog"
    }

    Write-Host "$Name 已启动（PID: $($Process.Id)）。"
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "未找到 docker 命令，请先安装并启动 Docker Desktop。"
}
if (-not (Get-Command pnpm.cmd -ErrorAction SilentlyContinue)) {
    throw "未找到 pnpm 命令，请先安装 pnpm 9 或更高版本。"
}
if (-not (Test-Path $ComposeFile)) {
    throw "未找到 Docker Compose 文件：$ComposeFile"
}

$PnpmPath = (Get-Command pnpm.cmd).Source
New-Item -ItemType Directory -Path $StateDir -Force | Out-Null

if (-not (Test-DockerEngine)) {
    $DockerDesktop = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
    if (-not (Test-Path $DockerDesktop)) {
        throw "Docker 引擎未运行，且未在默认位置找到 Docker Desktop，请手动启动后重试。"
    }

    if (-not (Get-Process -Name "Docker Desktop" -ErrorAction SilentlyContinue)) {
        Start-Process $DockerDesktop | Out-Null
    }

    Write-Host "正在等待 Docker Desktop 引擎就绪……"
    $DockerReady = $false
    for ($Attempt = 0; $Attempt -lt 60; $Attempt++) {
        if (Test-DockerEngine) {
            $DockerReady = $true
            break
        }
        Start-Sleep -Seconds 2
    }
    if (-not $DockerReady) {
        throw "Docker Desktop 在 120 秒内未就绪，请检查 Docker Desktop 的状态。"
    }
}

Write-Host "正在启动微信视频号解析服务……"
& docker compose -f $ComposeFile up -d --build
if ($LASTEXITCODE -ne 0) {
    throw "微信视频号解析服务启动失败。"
}

Start-DevService -Name "api" -WorkingDirectory (Join-Path $Root "api") -Script "start"
Start-DevService -Name "web" -WorkingDirectory (Join-Path $Root "web") -Script "dev"

Write-Host ""
Write-Host "所有服务已启动："
Write-Host "前端：          https://localhost:5173"
Write-Host "API：           http://127.0.0.1:9000"
Write-Host "视频号解析服务：http://127.0.0.1:8051"
Write-Host "运行日志目录：  $StateDir"
