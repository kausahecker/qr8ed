param(
  [Parameter(Mandatory=$true)]
  [ValidateSet('play','pause','playpause','next','prev')]
  [string]$Action
)

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$asyncOp = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod })[0]
$asTask = $asTaskGeneric.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$netTask = $asTask.Invoke($null, @($asyncOp))
$null = $netTask.Wait(-1)
$manager = $netTask.Result
$session = $manager.GetCurrentSession()

if (-not $session) {
  Write-Output '{"ok":false,"error":"no_session"}'
  exit 0
}

$asTaskBool = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod })[0].MakeGenericMethod([bool])

switch ($Action) {
  'play' {
    $op = $session.TryPlayAsync()
    $t = $asTaskBool.Invoke($null, @($op))
    $null = $t.Wait(-1)
    $ok = $t.Result
  }
  'pause' {
    $op = $session.TryPauseAsync()
    $t = $asTaskBool.Invoke($null, @($op))
    $null = $t.Wait(-1)
    $ok = $t.Result
  }
  'playpause' {
    $op = $session.TryTogglePlayPauseAsync()
    $t = $asTaskBool.Invoke($null, @($op))
    $null = $t.Wait(-1)
    $ok = $t.Result
  }
  'next' {
    $op = $session.TrySkipNextAsync()
    $t = $asTaskBool.Invoke($null, @($op))
    $null = $t.Wait(-1)
    $ok = $t.Result
  }
  'prev' {
    $op = $session.TrySkipPreviousAsync()
    $t = $asTaskBool.Invoke($null, @($op))
    $null = $t.Wait(-1)
    $ok = $t.Result
  }
}

Write-Output "{`"ok`":$($ok.ToString().ToLower())}"
