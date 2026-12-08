Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"), ComImport] class MMDeviceEnumerator {}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IntPtr device);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    int Activate(ref Guid iid, int ctx, IntPtr p, out IntPtr iface);
    int OpenPropertyStore(int access, out IntPtr props);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
}

[Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore {
    int GetCount(out int count);
    int GetAt(int index, out PropertyKey key);
    int GetValue(ref PropertyKey key, out PropVariant val);
}

[StructLayout(LayoutKind.Sequential)]
public struct PropertyKey { public Guid fmtid; public int pid; }

[StructLayout(LayoutKind.Sequential)]
public struct PropVariant {
    public ushort vt; ushort r1; ushort r2; ushort r3;
    public IntPtr data; IntPtr p2;
}

public class AudioHelper {
    public static string GetDefaultDevice() {
        try {
            var enumerator = new MMDeviceEnumerator();
            var e = (IMMDeviceEnumerator)enumerator;
            IntPtr devPtr;
            int hr = e.GetDefaultAudioEndpoint(0, 1, out devPtr);
            if (hr != 0 || devPtr == IntPtr.Zero) return "{}";
            var d = (IMMDevice)Marshal.GetObjectForIUnknown(devPtr);
            string id;
            d.GetId(out id);
            IntPtr psPtr;
            d.OpenPropertyStore(0, out psPtr);
            var store = (IPropertyStore)Marshal.GetObjectForIUnknown(psPtr);
            var nameKey = new PropertyKey();
            nameKey.fmtid = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0");
            nameKey.pid = 14;
            PropVariant val;
            store.GetValue(ref nameKey, out val);
            string name = (val.vt == 31 && val.data != IntPtr.Zero)
                ? Marshal.PtrToStringUni(val.data) : "";
            return name + "|" + id;
        } catch {
            return "{}";
        }
    }
}
'@ -ErrorAction SilentlyContinue

$result = [AudioHelper]::GetDefaultDevice()
if ($result -eq '{}') {
    Write-Output '{}'
    exit
}

$parts = $result -split '\|', 2
$name = $parts[0]
$id = $parts[1]

$isBt = $false
# Extract the device name from parentheses, e.g. "Headphones (BigHeadKaus)" -> "BigHeadKaus"
if ($name -match '\((.+)\)') {
    $innerName = $Matches[1]
    $btDevices = Get-PnpDevice -Class Bluetooth -Status OK -ErrorAction SilentlyContinue |
        Where-Object { $_.FriendlyName -eq $innerName }
    if ($btDevices) { $isBt = $true }
}
# Fallback: check device ID for BT markers
if (-not $isBt) {
    $isBt = [bool]($id -match 'BTHENUM|BTHHF|BTH')
}

@{ name = $name; isBluetooth = $isBt; deviceId = $id } | ConvertTo-Json -Compress
