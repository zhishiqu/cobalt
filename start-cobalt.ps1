$ErrorActionPreference = "Stop"

$Root = $PSScriptRoot
$ComposeFile = Join-Path $Root ".env.wechat-resolver.compose.yml"
$StateDir = Join-Path $env:LOCALAPPDATA "cobalt\dev"

function Test-DockerEngine {
    & $env:ComSpec /d /c "docker info >nul 2>nul"
    return $LASTEXITCODE -eq 0
}

function Get-TrackedService {
    param([string]$Name)

    $StateFile = Join-Path $StateDir "$Name.json"
    if (-not (Test-Path $StateFile)) {
        return $null
    }

    try {
        $State = Get-Content $StateFile -Raw | ConvertFrom-Json
        $Process = Get-Process -Id $State.Id -ErrorAction SilentlyContinue
        if ($Process -and $Process.StartTime.ToString("o") -eq $State.StartedAt) {
            return $State
        }
    } catch {
        # 损坏的状态文件按未运行处理。
    }

    Remove-Item $StateFile -Force -ErrorAction SilentlyContinue
    return $null
}

function Test-PortAvailable {
    param([int]$Port)

    if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) {
        return $false
    }

    $IPv4Listener = $null
    $IPv6Listener = $null
    try {
        # IPv4 和 IPv6 任一地址族被占用时，都换用下一个端口。
        $IPv4Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
        $IPv4Listener.Start()
        $IPv6Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::IPv6Any, $Port)
        $IPv6Listener.Server.DualMode = $false
        $IPv6Listener.Start()
        return $true
    } catch {
        return $false
    } finally {
        if ($IPv6Listener) { $IPv6Listener.Stop() }
        if ($IPv4Listener) { $IPv4Listener.Stop() }
    }
}

function Get-AvailablePort {
    param([int]$PreferredPort)

    for ($Port = $PreferredPort; $Port -le 65535; $Port++) {
        if (Test-PortAvailable -Port $Port) {
            return $Port
        }
        Write-Host "端口 $Port 已被占用，尝试端口 $($Port + 1)。"
    }
    throw "从 $PreferredPort 开始未找到可用端口。"
}

function Get-ExistingResolverPort {
    $ContainerId = & docker compose -f $ComposeFile ps -q resolver | Select-Object -First 1
    if (-not $ContainerId) {
        return $null
    }

    $PortLine = & docker port $ContainerId "8051/tcp" | Select-Object -First 1
    if ($PortLine -match ":(\d+)\s*$") {
        return [int]$Matches[1]
    }
    return $null
}

function Start-DevService {
    param(
        [string]$Name,
        [string]$WorkingDirectory,
        [string]$Script,
        [int]$Port,
        [hashtable]$AdditionalState = @{}
    )

    $Existing = Get-TrackedService -Name $Name
    if ($Existing) {
        Write-Host "$Name 已在运行（PID: $($Existing.Id)，端口: $Port），跳过启动。"
        return
    }

    $StateFile = Join-Path $StateDir "$Name.json"
    $StdoutLog = Join-Path $StateDir "$Name.out.log"
    $StderrLog = Join-Path $StateDir "$Name.err.log"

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

    $State = [ordered]@{
        Id = $Process.Id
        StartedAt = $Process.StartTime.ToString("o")
        Root = $Root
        Port = $Port
    }
    foreach ($Key in $AdditionalState.Keys) {
        $State[$Key] = $AdditionalState[$Key]
    }
    [pscustomobject]$State | ConvertTo-Json | Set-Content $StateFile -Encoding UTF8

    $Ready = $false
    for ($Attempt = 0; $Attempt -lt 60; $Attempt++) {
        if ($Process.HasExited) {
            throw "$Name 启动失败，请查看日志：$StderrLog"
        }
        if (Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue) {
            $Ready = $true
            break
        }
        Start-Sleep -Seconds 1
    }
    if (-not $Ready) {
        throw "$Name 在 60 秒内未监听端口 $Port，请查看日志：$StderrLog"
    }

    Write-Host "$Name 已启动（PID: $($Process.Id)，端口: $Port）。"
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

$ApiState = Get-TrackedService -Name "api"
$WebState = Get-TrackedService -Name "web"

# 已在运行的服务继续使用原端口，避免重复执行启动脚本时改变连接地址。
if ($ApiState) {
    $ApiPort = if ($ApiState.Port) { [int]$ApiState.Port } else { 9000 }
} elseif ($WebState -and $WebState.ApiPort) {
    $ApiPort = [int]$WebState.ApiPort
} else {
    $ApiPort = Get-AvailablePort -PreferredPort 9000
}

if ($ApiState) {
    $ResolverPort = if ($ApiState.ResolverPort) { [int]$ApiState.ResolverPort } else { 8051 }
} else {
    $ResolverPort = Get-ExistingResolverPort
    if (-not $ResolverPort) {
        $ResolverPort = Get-AvailablePort -PreferredPort 8051
    }
}

$WebHost = "127.0.0.1"
if ($WebState) {
    $WebPort = if ($WebState.Port) { [int]$WebState.Port } else { 5173 }
    if ($WebState.Host) {
        $WebHost = $WebState.Host
    } else {
        $WebHost = "localhost"
    }
} else {
    $WebPort = Get-AvailablePort -PreferredPort 5173
}

$ApiUrl = "http://127.0.0.1:$ApiPort/"
$ResolverUrl = "http://127.0.0.1:$ResolverPort/api/v1/parse"

# 子进程继承这些值，优先级高于 api/.env 和 web/.env。
$env:API_PORT = [string]$ApiPort
$env:API_URL = $ApiUrl
$env:WECHAT_CHANNELS_RESOLVER_URL = $ResolverUrl
$env:WEB_DEFAULT_API = $ApiUrl
$env:WECHAT_RESOLVER_PORT = [string]$ResolverPort

Write-Host "正在启动微信视频号解析服务（端口: $ResolverPort）……"
& docker compose -f $ComposeFile up -d --build
if ($LASTEXITCODE -ne 0) {
    throw "微信视频号解析服务启动失败。"
}

Start-DevService `
    -Name "api" `
    -WorkingDirectory (Join-Path $Root "api") `
    -Script "start" `
    -Port $ApiPort `
    -AdditionalState @{ ApiPort = $ApiPort; ResolverPort = $ResolverPort }

Start-DevService `
    -Name "web" `
    -WorkingDirectory (Join-Path $Root "web") `
    -Script "dev --host 127.0.0.1 --port $WebPort --strictPort" `
    -Port $WebPort `
    -AdditionalState @{ ApiPort = $ApiPort; Host = $WebHost }

Write-Host ""
Write-Host "所有服务已启动："
Write-Host "前端：          https://${WebHost}:$WebPort"
Write-Host "API：           $ApiUrl"
Write-Host "视频号解析服务：http://127.0.0.1:$ResolverPort"
Write-Host "运行日志目录：  $StateDir"
