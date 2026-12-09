// Bluetooth Class of Device (CoD) decoder and device scanner
// Uses PowerShell to read the Windows Bluetooth registry

export type BluetoothDeviceInfo = {
  mac: string;
  name: string;
  deviceType: string;
  icon: string;
};

// Decode major/minor device class from CoD integer
// See: https://www.bluetooth.com/specifications/assigned-numbers/baseband/
function decodeDeviceType(cod: number): { type: string; icon: string } {
  const majorClass = (cod >> 8) & 0x1f;
  const minorClass = (cod >> 2) & 0x3f;

  if (majorClass === 0x04) {
    // Audio/Video
    switch (minorClass) {
      case 0x01: return { type: "earbuds", icon: "🎧" }; // Wearable Headset
      case 0x02: return { type: "headphones", icon: "🎧" }; // Hands-free
      case 0x04: return { type: "speaker", icon: "🔊" }; // Microphone
      case 0x05: return { type: "speaker", icon: "🔊" }; // Loudspeaker
      case 0x06: return { type: "headphones", icon: "🎧" }; // Headphones
      case 0x07: return { type: "speaker", icon: "🔊" }; // Portable Audio
      case 0x08: return { type: "car", icon: "🚗" }; // Car Audio
      case 0x0a: return { type: "speaker", icon: "🔊" }; // HiFi Audio
      default: return { type: "audio", icon: "🎵" };
    }
  }
  if (majorClass === 0x02) return { type: "phone", icon: "📱" }; // Phone
  if (majorClass === 0x01) return { type: "computer", icon: "💻" }; // Computer
  if (majorClass === 0x05) return { type: "peripheral", icon: "⌨️" }; // Peripheral
  return { type: "unknown", icon: "📡" };
}

// PowerShell script that reads paired BT devices from registry
const PS_SCAN_SCRIPT = `
$devices = @()
$btPath = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\BTHPORT\\Parameters\\Devices'
if (Test-Path $btPath) {
  Get-ChildItem $btPath | ForEach-Object {
    $mac = $_.PSChildName
    $props = Get-ItemProperty $_.PSPath
    $nameBytes = $props.Name
    $name = if ($nameBytes -is [byte[]]) {
      [System.Text.Encoding]::UTF8.GetString($nameBytes).TrimEnd([char]0)
    } elseif ($nameBytes) { [string]$nameBytes } else { '' }
    $cod = if ($props.COD) { [int]$props.COD } else { 0 }
    $devices += @{ mac = $mac; name = $name; cod = $cod }
  }
}
$devices | ConvertTo-Json -Compress
`.trim();

export async function scanBluetoothDevices(): Promise<BluetoothDeviceInfo[]> {
  // This runs server-side via API route — only works on Windows
  const { exec } = await import("child_process");
  const { promisify } = await import("util");
  const execAsync = promisify(exec);

  try {
    const { stdout } = await execAsync(
      `powershell.exe -NoProfile -NonInteractive -Command "${PS_SCAN_SCRIPT.replace(/"/g, '\\"').replace(/\n/g, "; ")}"`,
      { timeout: 10000 }
    );

    const raw = JSON.parse(stdout.trim());
    const items = Array.isArray(raw) ? raw : [raw];

    return items
      .filter((d: { name: string; cod: number }) => d.name && d.cod > 0)
      .map((d: { mac: string; name: string; cod: number }) => {
        const { type, icon } = decodeDeviceType(d.cod);
        return {
          mac: d.mac,
          name: d.name,
          deviceType: type,
          icon,
        };
      })
      .filter((d: BluetoothDeviceInfo) =>
        ["earbuds", "headphones", "speaker", "computer", "car", "audio"].includes(d.deviceType)
      );
  } catch {
    return [];
  }
}

// Get the currently active audio output device name via PowerShell
const PS_ACTIVE_AUDIO = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IntPtr device);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, out IntPtr iface);
    int OpenPropertyStore(int access, out IntPtr properties);
    int GetId(out IntPtr id);
}

[Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore {
    int GetCount(out int count);
    int GetAt(int index, out Guid key);
    int GetValue(ref Guid key, out PropVariant value);
}

[StructLayout(LayoutKind.Sequential)]
public struct PropVariant {
    public ushort vt;
    ushort r1, r2, r3;
    public IntPtr data;
    public IntPtr data2;
}

public class AudioHelper {
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class MMDeviceEnumerator {}

    public static string GetDefaultDeviceName() {
        var e = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
        IntPtr devPtr;
        e.GetDefaultAudioEndpoint(0, 1, out devPtr);
        var dev = (IMMDevice)Marshal.GetObjectForIUnknown(devPtr);
        IntPtr storePtr;
        dev.OpenPropertyStore(0, out storePtr);
        var store = (IPropertyStore)Marshal.GetObjectForIUnknown(storePtr);
        var key = new Guid(0xa45c254e, 0xdf1c, 0x4efd, 0x80, 0x20, 0x67, 0xd1, 0x46, 0xa8, 0x50, 0xe0);
        PropVariant pv;
        store.GetValue(ref key, out pv);
        return Marshal.PtrToStringUni(pv.data) ?? "";
    }
}
'@ -ErrorAction SilentlyContinue
[AudioHelper]::GetDefaultDeviceName()
`.trim();

export async function getActiveAudioDevice(): Promise<string | null> {
  const { exec } = await import("child_process");
  const { promisify } = await import("util");
  const execAsync = promisify(exec);

  try {
    const { stdout } = await execAsync(
      `powershell.exe -NoProfile -NonInteractive -Command "${PS_ACTIVE_AUDIO.replace(/"/g, '\\"').replace(/\n/g, "; ")}"`,
      { timeout: 10000 }
    );
    const name = stdout.trim();
    return name || null;
  } catch {
    return null;
  }
}
