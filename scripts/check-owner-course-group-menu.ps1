$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$routerPath = Join-Path $repo 'apps/web-owner/src/router/index.ts'
$pagePath = Join-Path $repo 'apps/web-owner/src/views/course-group/index.vue'
$menuTitle = -join ([char[]](0x62FC, 0x56E2, 0x7BA1, 0x7406))

$checks = @(
  @{ Path = $routerPath; Pattern = 'CourseGroup'; Message = 'owner router should register CourseGroup route name' },
  @{ Path = $routerPath; Pattern = 'course-group'; Message = 'owner router should register course-group path' },
  @{ Path = $routerPath; Pattern = $menuTitle; Message = 'owner router should expose course group menu title' },
  @{ Path = $pagePath; Pattern = 'courseGroupApi'; Message = 'course group page should use courseGroupApi' },
  @{ Path = $pagePath; Pattern = 'courseApi'; Message = 'course group page should use courseApi for course options' },
  @{ Path = $pagePath; Pattern = 'getRules'; Message = 'course group page should load rules' },
  @{ Path = $pagePath; Pattern = 'getSessions'; Message = 'course group page should load sessions' },
  @{ Path = $pagePath; Pattern = 'createRule'; Message = 'course group page should create rules' },
  @{ Path = $pagePath; Pattern = 'updateRule'; Message = 'course group page should update rules' },
  @{ Path = $pagePath; Pattern = 'updateRuleStatus'; Message = 'course group page should toggle rule status' },
  @{ Path = $pagePath; Pattern = 'cancelSession'; Message = 'course group page should cancel pending sessions' }
)

$failed = $false

foreach ($check in $checks) {
  if (-not (Test-Path $check.Path)) {
    Write-Error "$($check.Message): file missing $($check.Path)"
    $failed = $true
    continue
  }

  $content = Get-Content -Raw -Encoding UTF8 $check.Path
  if ($content -notmatch [regex]::Escape($check.Pattern)) {
    Write-Error "$($check.Message): missing pattern '$($check.Pattern)'"
    $failed = $true
  }
}

if ($failed) {
  exit 1
}

Write-Output 'owner course group menu check passed'
