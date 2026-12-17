[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('watch-stop', 'capture', 'calculator', 'files', 'downloads', 'browser', 'scroll-up', 'scroll-down',
                 'tab-next', 'tab-previous', 'zoom-in', 'zoom-out')]
    [string] $Action,
    [Parameter(Position = 1)]
    [ValidateRange(1, 10)]
    [int] $Amount = 3,
    [ValidatePattern('\A[1-9][0-9]{0,18}:[1-9][0-9]{0,9}\z')]
    [string] $Target
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# Group a shortcut into a single SendInput call, including the key releases.
# The union preserves the native INPUT layout on both x86 and x64.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class PilotInput {
    [StructLayout(LayoutKind.Sequential)]
    private struct Mouse {
        public int x, y, data;
        public uint flags, time;
        public UIntPtr extra;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct Key {
        public ushort code, scan;
        public uint flags, time;
        public UIntPtr extra;
    }
    [StructLayout(LayoutKind.Explicit)]
    private struct Payload {
        [FieldOffset(0)] public Mouse mouse;
        [FieldOffset(0)] public Key key;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct Input {
        public uint type;
        public Payload payload;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Point {
        public int x, y;
    }

    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool GetCursorPos(out Point position);
    [DllImport("user32.dll")] private static extern IntPtr WindowFromPoint(Point position);
    [DllImport("user32.dll")] private static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
    [DllImport("user32.dll")] private static extern short GetAsyncKeyState(int code);
    [DllImport("user32.dll")] private static extern uint SendInput(uint count, Input[] items, int size);

    private static Input Keyboard(ushort code, bool up) {
        Input input = new Input();
        input.type = 1;
        input.payload.key.code = code;
        input.payload.key.flags = up ? 2u : 0u;
        return input;
    }

    private static Input[] Shortcut(params ushort[] keys) {
        Input[] events = new Input[keys.Length * 2];
        for (int i = 0; i < keys.Length; i++) {
            events[i] = Keyboard(keys[i], false);
            events[events.Length - 1 - i] = Keyboard(keys[i], true);
        }
        return events;
    }

    private static string Identity(IntPtr hwnd) {
        uint pid;
        if (hwnd == IntPtr.Zero || IsIconic(hwnd) ||
            GetWindowThreadProcessId(hwnd, out pid) == 0 || pid == 0) return null;
        return String.Format(System.Globalization.CultureInfo.InvariantCulture,
                             "{0}:{1}", hwnd.ToInt64(), pid);
    }

    // Avoid capturing an intermediate window during Alt+Tab or a focus change.
    public static string Capture() {
        string first = Identity(GetForegroundWindow());
        if (first == null) return null;
        System.Threading.Thread.Sleep(120);
        return first == Identity(GetForegroundWindow()) ? first : null;
    }

    private static bool PointerOver(IntPtr window) {
        Point position;
        if (!GetCursorPos(out position)) return false;
        IntPtr hit = WindowFromPoint(position);
        return hit != IntPtr.Zero && GetAncestor(hit, 2 /* GA_ROOT */) == window;
    }

    // Listen for Ctrl+Alt+F9 only. No keyboard hook or keystroke recording.
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd, int id, uint mods, uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd, int id);
    [DllImport("user32.dll")] static extern int GetMessageW(IntPtr msg, IntPtr hwnd, uint min, uint max);

    public static int Watch() {
        if (!RegisterHotKey(IntPtr.Zero, 1, 0x4003, 0x78)) return 1;
        IntPtr buffer = Marshal.AllocHGlobal(64); // MSG on 32-bit and 64-bit Windows
        try {
            // Release the registration if the parent disappears.
            var parent = new System.Threading.Thread(() => {
                try { Console.ReadLine(); } finally { Environment.Exit(0); }
            });
            parent.IsBackground = true;
            parent.Start();
            Console.WriteLine("READY");
            Console.Out.Flush();
            if (GetMessageW(buffer, IntPtr.Zero, 0x0312, 0x0312) <= 0) return 2;
            Console.WriteLine("STOP");
            Console.Out.Flush();
            return 0;
        } finally {
            UnregisterHotKey(IntPtr.Zero, 1);
            Marshal.FreeHGlobal(buffer);
        }
    }

    // Observe a changed, stable foreground process only. Never inspect window text.
    public static bool ChangedTo(string before, string expected) {
        string current = Capture();
        if (String.IsNullOrEmpty(before) || current == null || before == current) return false;
        try {
            int pid = Int32.Parse(current.Split(':')[1]);
            using (var p = System.Diagnostics.Process.GetProcessById(pid)) {
                string name = p.ProcessName.ToLowerInvariant();
                bool match = expected == "calculator" ? (name == "calculatorapp" || name == "calculator") :
                             expected == "browser" ? name == "msedge" : name == "explorer";
                return match && current == Identity(GetForegroundWindow());
            }
        } catch { return false; }
    }

    public static int Run(string action, int amount, string target) {
        Input[] events;
        switch (action) {
            case "scroll-up":
            case "scroll-down":
                if (amount < 1 || amount > 10) return 22;
                events = new Input[1];
                events[0].payload.mouse.flags = 0x0800;
                events[0].payload.mouse.data = (action == "scroll-up" ? 120 : -120) * amount;
                break;
            case "tab-next":     events = Shortcut(0x11, 0x09); break;
            case "tab-previous": events = Shortcut(0x11, 0x10, 0x09); break;
            case "zoom-in":      events = Shortcut(0x11, 0x6B); break;
            case "zoom-out":     events = Shortcut(0x11, 0x6D); break;
            default:             return 22;
        }

        if (String.IsNullOrEmpty(target) || Capture() != target) return 23;
        foreach (int code in new int[] {0x10, 0x11, 0x12, 0x5B, 0x5C}) {
            if (GetAsyncKeyState(code) < 0) return 20;
        }
        int size = Marshal.SizeOf(typeof(Input));
        // Wheel input may be routed to an inactive window under the pointer.
        // Do not refocus or move the pointer. Check both identities at dispatch.
        IntPtr window = GetForegroundWindow();
        if (events[0].type == 0 && !PointerOver(window)) return 24;
        if (Identity(window) != target || GetForegroundWindow() != window) return 23;
        int sent = (int)SendInput((uint)events.Length, events, size);
        if (sent == events.Length) return 0;
        if (sent > 0 && events[0].type == 1) {
            // If Windows accepted a prefix, try to release only keys still down.
            int held = Math.Min(sent, events.Length - sent);
            Input[] releases = new Input[held];
            Array.Copy(events, events.Length - held, releases, 0, held);
            SendInput((uint)held, releases, size);
        }
        return 21;
    }
}
'@

if ($Action -eq 'watch-stop') { exit ([PilotInput]::Watch()) }

if ($Action -in @('calculator', 'files', 'downloads', 'browser')) {
    $before = [PilotInput]::Capture()
    switch ($Action) {
        'calculator' { Start-Process -FilePath "$env:SystemRoot\System32\calc.exe" }
        'files'      { Start-Process -FilePath "$env:SystemRoot\explorer.exe" }
        'downloads'  { Start-Process -FilePath "$env:SystemRoot\explorer.exe" -ArgumentList 'shell:Downloads' }
        'browser'    { Start-Process -FilePath 'microsoft-edge:about:blank' }
    }
    for ($i = 0; $i -lt 12; $i++) {
        if ([PilotInput]::ChangedTo($before, $Action)) {
            [Console]::WriteLine('FOREGROUND')
            break
        }
        Start-Sleep -Milliseconds 100
    }
    exit 0
}

if ($Action -eq 'capture') {
    $identity = [PilotInput]::Capture()
    if ([string]::IsNullOrEmpty($identity)) { exit 23 }
    [Console]::WriteLine($identity)
    exit 0
}

if ([string]::IsNullOrEmpty($Target)) { exit 23 }
exit ([PilotInput]::Run($Action, $Amount, $Target))
