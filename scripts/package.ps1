param(
  [string]$OutDir = "release",
  [string]$Version = "V1.0"
)

$ErrorActionPreference = "Stop"

$root = (Resolve-Path .).Path
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$stageName = "集群性能监控与预警平台${Version}-轻量包"
$stageDir = Join-Path $root $OutDir
$workDir = Join-Path $stageDir "_staging_$stamp"
$targetDir = Join-Path $workDir $stageName

New-Item -ItemType Directory -Force $targetDir | Out-Null

function Copy-Tree([string]$src, [string]$dst) {
  New-Item -ItemType Directory -Force $dst | Out-Null
  robocopy $src $dst /E /NFL /NDL /NJH /NJS /NP /R:2 /W:1 `
    /XD node_modules .npm-cache dist build __pycache__ .venv venv .git tests test __tests__ cypress playwright target `
    | Out-Null
}

# 根目录必要文件
Copy-Item -Force (Join-Path $root "docker-compose.yml") (Join-Path $targetDir "docker-compose.yml")
Copy-Item -Force (Join-Path $root "README.md") (Join-Path $targetDir "README.md")
Copy-Item -Force (Join-Path $root ".dockerignore") (Join-Path $targetDir ".dockerignore")

# 业务代码
Copy-Tree (Join-Path $root "backend") (Join-Path $targetDir "backend")
Copy-Tree (Join-Path $root "frontend") (Join-Path $targetDir "frontend")
Copy-Tree (Join-Path $root "agent") (Join-Path $targetDir "agent")

# 生成压缩包
$zipPath = Join-Path $stageDir ("${stageName}-${stamp}.zip")
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
Compress-Archive -Path (Join-Path $workDir $stageName) -DestinationPath $zipPath

Write-Host "已生成：$zipPath"
