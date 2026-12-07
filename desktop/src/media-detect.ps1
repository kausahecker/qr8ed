Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$asyncOp = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod })[0]
$asTask = $asTaskGeneric.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$netTask = $asTask.Invoke($null, @($asyncOp))
$null = $netTask.Wait(-1)
$manager = $netTask.Result
$sessions = $manager.GetSessions()
$results = @()
foreach ($session in $sessions) {
  $asyncInfo = $session.TryGetMediaPropertiesAsync()
  $asTask2Generic = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod })[0]
  $asTask2 = $asTask2Generic.MakeGenericMethod([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
  $netTask2 = $asTask2.Invoke($null, @($asyncInfo))
  $null = $netTask2.Wait(-1)
  $info = $netTask2.Result
  $playback = $session.GetPlaybackInfo()
  $status = $playback.PlaybackStatus
  if ($info.Title -and $status -eq 'Playing') {
    $appId = $session.SourceAppUserModelId
    $results += @{
      track = $info.Title
      artist = if ($info.Artist) { $info.Artist } else { 'Unknown Artist' }
      album = if ($info.AlbumTitle) { $info.AlbumTitle } else { $null }
      appId = $appId
    }
  }
}
if ($results.Count -eq 0) {
  Write-Output '[]'
} else {
  $results | ConvertTo-Json -Compress
}
