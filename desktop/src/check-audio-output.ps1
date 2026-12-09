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

[Guid("BFA971F1-4D5E-40BB-935E-967039BFBEE4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager {
    int GetAudioSessionControl(IntPtr g, int f, out IntPtr c);
    int GetSimpleAudioVolume(IntPtr g, int f, out IntPtr v);
}

[Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
    int GetAudioSessionControl(IntPtr g, int f, out IntPtr c);
    int GetSimpleAudioVolume(IntPtr g, int f, out IntPtr v);
    int GetSessionEnumerator(out IntPtr enumerator);
    int RegisterSessionNotification(IntPtr n);
    int UnregisterSessionNotification(IntPtr n);
    int RegisterDuckNotification(string s, IntPtr n);
    int UnregisterDuckNotification(IntPtr n);
}

[Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator {
    int GetCount(out int count);
    int GetSession(int index, out IntPtr session);
}

[Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl {
    int GetState(out int state);
    int GetDisplayName([Out, MarshalAs(UnmanagedType.LPWStr)] out string name);
    int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string val, ref Guid ctx);
    int GetIconPath([Out, MarshalAs(UnmanagedType.LPWStr)] out string path);
    int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string val, ref Guid ctx);
    int GetGroupingParam(out Guid g);
    int SetGroupingParam(ref Guid g, ref Guid ctx);
    int RegisterAudioSessionNotification(IntPtr n);
    int UnregisterAudioSessionNotification(IntPtr n);
}

[Guid("BFB7B31D-7D78-4E18-9D51-1E0B2A5DB3B0"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
    int GetState(out int state);
    int GetDisplayName([Out, MarshalAs(UnmanagedType.LPWStr)] out string name);
    int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string val, ref Guid ctx);
    int GetIconPath([Out, MarshalAs(UnmanagedType.LPWStr)] out string path);
    int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string val, ref Guid ctx);
    int GetGroupingParam(out Guid g);
    int SetGroupingParam(ref Guid g, ref Guid ctx);
    int RegisterAudioSessionNotification(IntPtr n);
    int UnregisterAudioSessionNotification(IntPtr n);
    int GetSessionIdentifier([Out, MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetSessionInstanceIdentifier([Out, MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetProcessId(out uint pid);
    int IsSystemSoundsSession();
    int SetDuckingPreference(int optOut);
}

public static class AudioCheck {
    public static string IsAppOutputtingAudio(string procName) {
        try {
            var en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
            IntPtr devPtr;
            if (en.GetDefaultAudioEndpoint(0, 1, out devPtr) != 0) return "false";
            var dev = (IMMDevice)Marshal.GetObjectForIUnknown(devPtr);
            var iid = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
            IntPtr mgrPtr;
            dev.Activate(ref iid, 23, IntPtr.Zero, out mgrPtr);
            var mgr = (IAudioSessionManager2)Marshal.GetObjectForIUnknown(mgrPtr);
            IntPtr enumPtr;
            mgr.GetSessionEnumerator(out enumPtr);
            var sessions = (IAudioSessionEnumerator)Marshal.GetObjectForIUnknown(enumPtr);
            int count;
            sessions.GetCount(out count);
            string lower = procName.ToLower();
            for (int i = 0; i < count; i++) {
                IntPtr ctrlPtr;
                sessions.GetSession(i, out ctrlPtr);
                try {
                    var ctrl2 = (IAudioSessionControl2)Marshal.GetObjectForIUnknown(ctrlPtr);
                    uint pid;
                    ctrl2.GetProcessId(out pid);
                    if (pid == 0) continue;
                    try {
                        var proc = System.Diagnostics.Process.GetProcessById((int)pid);
                        if (proc.ProcessName.ToLower().Contains(lower)) {
                            int state;
                            ctrl2.GetState(out state);
                            // AudioSessionState: 0=Inactive, 1=Active, 2=Expired
                            if (state == 1) return "true";
                        }
                    } catch {}
                } catch {}
            }
            return "false";
        } catch {
            return "false";
        }
    }
}
'@ -ErrorAction SilentlyContinue

Write-Output ([AudioCheck]::IsAppOutputtingAudio("spotify"))
