Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumerator {}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IntPtr device);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    int Activate([In] ref Guid iid, [In] int ctx, [In] IntPtr p, [Out] out IntPtr iface);
    int OpenPropertyStore(int access, out IntPtr props);
    int GetId([Out, MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
}

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr n);
    int UnregisterControlChangeNotify(IntPtr n);
    int GetChannelCount(out uint count);
    int SetMasterVolumeLevel(float level, ref Guid ctx);
    int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
    int GetMasterVolumeLevel(out float level);
    int GetMasterVolumeLevelScalar(out float level);
    int SetChannelVolumeLevel(uint ch, float level, ref Guid ctx);
    int SetChannelVolumeLevelScalar(uint ch, float level, ref Guid ctx);
    int GetChannelVolumeLevel(uint ch, out float level);
    int GetChannelVolumeLevelScalar(uint ch, out float level);
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
    int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
    int GetVolumeStepInfo(out uint step, out uint stepCount);
    int VolumeStepUp(ref Guid ctx);
    int VolumeStepDown(ref Guid ctx);
    int QueryHardwareSupport(out uint mask);
    int GetVolumeRange(out float min, out float max, out float inc);
}

public static class VolumeControl {
    private static IAudioEndpointVolume GetEndpointVolume() {
        var en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
        IntPtr devPtr;
        en.GetDefaultAudioEndpoint(0, 1, out devPtr);
        var dev = (IMMDevice)Marshal.GetObjectForIUnknown(devPtr);
        var iid = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");
        IntPtr volPtr;
        dev.Activate(ref iid, 23, IntPtr.Zero, out volPtr);
        return (IAudioEndpointVolume)Marshal.GetObjectForIUnknown(volPtr);
    }

    public static float GetVolume() {
        var vol = GetEndpointVolume();
        float level;
        vol.GetMasterVolumeLevelScalar(out level);
        return level * 100f;
    }

    public static void SetVolume(float percent) {
        var vol = GetEndpointVolume();
        var ctx = Guid.Empty;
        vol.SetMasterVolumeLevelScalar(Math.Max(0f, Math.Min(1f, percent / 100f)), ref ctx);
    }

    public static bool GetMute() {
        var vol = GetEndpointVolume();
        bool muted;
        vol.GetMute(out muted);
        return muted;
    }

    public static void SetMute(bool mute) {
        var vol = GetEndpointVolume();
        var ctx = Guid.Empty;
        vol.SetMute(mute, ref ctx);
    }
}
'@ -ErrorAction SilentlyContinue

$action = $args[0]

switch ($action) {
    "get" {
        $v = [VolumeControl]::GetVolume()
        $m = [VolumeControl]::GetMute()
        Write-Output "{`"volume`":$([Math]::Round($v,1)),`"muted`":$($m.ToString().ToLower())}"
    }
    "set" {
        $level = [float]$args[1]
        [VolumeControl]::SetVolume($level)
        if ($level -gt 0) { [VolumeControl]::SetMute($false) }
        Write-Output "{`"ok`":true}"
    }
    "device" {
        try {
            Add-Type -AssemblyName System.Runtime.InteropServices -ErrorAction SilentlyContinue
            $en = New-Object -ComObject "{BCDE0395-E52F-467C-8E3D-C4579291692E}" -ErrorAction Stop
            $device = [System.Runtime.InteropServices.Marshal]::GetObjectForIUnknown(
                [System.Runtime.InteropServices.Marshal]::GetIUnknownForObject($en))
        } catch {}
        # Fallback: use WMI to find the default playback device name
        try {
            $devName = Get-CimInstance -Namespace root\cimv2 -ClassName Win32_SoundDevice -ErrorAction Stop |
                Where-Object { $_.Status -eq 'OK' } | Select-Object -First 1 -ExpandProperty Name
            if ($devName) {
                Write-Output "{`"name`":`"$($devName -replace '"','\"')`"}"
            } else {
                Write-Output "{`"name`":null}"
            }
        } catch {
            Write-Output "{`"name`":null}"
        }
    }
    default {
        Write-Output "{`"error`":`"unknown action: $action`"}"
    }
}
