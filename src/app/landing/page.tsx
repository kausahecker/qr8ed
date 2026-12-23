"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Music,
  Headphones,
  Smartphone,
  Monitor,
  Radio,
  Disc3,
  Mic2,
  ListMusic,
  Users,
  Zap,
  ArrowRight,
  ChevronDown,
  Play,
  Download,
  Globe,
  Clock,
} from "lucide-react";

function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

function SpinningVinyl({ size, className }: { size: number; className?: string }) {
  return (
    <div
      className={`relative rounded-full animate-[spin_8s_linear_infinite] ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        background: `
          radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
          radial-gradient(circle at center, transparent 52%, #1f1f23 52.5%, #1f1f23 53%, transparent 53.5%),
          radial-gradient(circle at center, transparent 68%, #18181b 68.5%, #18181b 69%, transparent 69.5%),
          radial-gradient(circle at center, transparent 84%, #1f1f23 84.5%, #1f1f23 85%, transparent 85.5%),
          radial-gradient(circle, #111113 98%, #09090b 100%)
        `,
        boxShadow: "0 0 0 1px #1f1f23, 0 0 80px rgba(225,29,72,0.15)",
      }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="rounded-full overflow-hidden ring-1 ring-[#2a2a2e] bg-gradient-to-br from-accent/80 to-accent/40"
          style={{ width: size * 0.35, height: size * 0.35 }}
        >
          <img src="/icon.svg" alt="" className="h-full w-full object-cover" />
        </div>
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-black ring-1 ring-[#2a2a2e]" />
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  delay,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  delay: number;
}) {
  const { ref, visible } = useInView();
  return (
    <div
      ref={ref}
      className="group relative rounded-2xl bg-white/[0.03] ring-1 ring-white/[0.06] p-6 transition-all duration-500 hover:bg-white/[0.05] hover:ring-white/[0.1] active:bg-white/[0.05] active:ring-white/[0.1]"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(24px)",
        transition: `opacity 0.6s ${delay}s ease-out, transform 0.6s ${delay}s ease-out`,
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent ring-1 ring-accent/20 transition-colors group-hover:bg-accent/15 group-active:bg-accent/15">
          {icon}
        </div>
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      </div>
      <p className="text-sm text-muted leading-relaxed">{description}</p>
    </div>
  );
}

function DeviceOrbit() {
  const devices = [
    { icon: <Monitor className="h-5 w-5" />, label: "Desktop", angle: 0 },
    { icon: <Smartphone className="h-5 w-5" />, label: "Phone", angle: 72 },
    { icon: <Headphones className="h-5 w-5" />, label: "Headphones", angle: 144 },
    { icon: <Radio className="h-5 w-5" />, label: "Speaker", angle: 216 },
    { icon: <Globe className="h-5 w-5" />, label: "Web", angle: 288 },
  ];
  return (
    <div className="relative w-72 h-72 sm:w-80 sm:h-80 mx-auto">
      <div className="absolute inset-0 rounded-full border border-dashed border-white/[0.08] animate-[spin_30s_linear_infinite]" />
      <div className="absolute inset-6 rounded-full border border-dashed border-white/[0.05]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative">
          <div className="h-20 w-20 rounded-2xl bg-surface ring-1 ring-white/[0.08] flex items-center justify-center shadow-2xl">
            <img src="/icon.svg" alt="qr8ed" className="h-12 w-12 rounded-xl" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-40" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-accent" />
          </span>
        </div>
      </div>
      {devices.map((d) => {
        const r = 128;
        const rad = (d.angle * Math.PI) / 180;
        const x = Math.cos(rad) * r;
        const y = Math.sin(rad) * r;
        return (
          <div
            key={d.label}
            className="absolute flex flex-col items-center gap-1 group"
            style={{
              left: `calc(50% + ${x}px - 20px)`,
              top: `calc(50% + ${y}px - 20px)`,
            }}
          >
            <div className="h-10 w-10 rounded-xl bg-surface ring-1 ring-white/[0.08] flex items-center justify-center text-muted group-hover:text-accent group-active:text-accent group-hover:ring-accent/30 group-active:ring-accent/30 transition-all shadow-lg">
              {d.icon}
            </div>
            <span className="text-[10px] text-muted/60 font-medium">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function StatCard({ value, label, delay }: { value: string; label: string; delay: number }) {
  const { ref, visible } = useInView();
  return (
    <div
      ref={ref}
      className="text-center"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(16px)",
        transition: `all 0.5s ${delay}s ease-out`,
      }}
    >
      <div className="text-3xl sm:text-4xl font-black tracking-tighter text-white">{value}</div>
      <div className="text-xs sm:text-sm text-muted mt-1">{label}</div>
    </div>
  );
}

function HowItWorksStep({
  number,
  title,
  description,
  delay,
}: {
  number: number;
  title: string;
  description: string;
  delay: number;
}) {
  const { ref, visible } = useInView();
  return (
    <div
      ref={ref}
      className="flex items-start gap-4"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateX(0)" : "translateX(-24px)",
        transition: `all 0.6s ${delay}s ease-out`,
      }}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white text-sm font-bold ring-4 ring-accent/10">
        {number}
      </div>
      <div>
        <h3 className="text-sm font-semibold mb-1">{title}</h3>
        <p className="text-sm text-muted leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const heroRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-black text-white overflow-x-hidden">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-black/80 backdrop-blur-2xl border-b border-white/[0.04]">
        <div className="mx-auto max-w-6xl flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="" className="h-7 w-7 rounded-lg" />
            <span className="text-lg font-bold tracking-tight">qr8ed</span>
          </div>
          <div className="hidden sm:flex items-center gap-6 text-sm text-muted">
            <a href="#features" className="hover:text-white active:text-white transition-colors">Features</a>
            <a href="#sync" className="hover:text-white active:text-white transition-colors">Cross-Device</a>
            <a href="#how" className="hover:text-white active:text-white transition-colors">How It Works</a>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:opacity-90 hover:shadow-accent/30 active:scale-[0.97] press"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section
        ref={heroRef}
        className="relative min-h-screen flex items-center justify-center px-6 pt-20 overflow-hidden"
      >
        {/* Animated gradient background */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 60% 50% at 50% 0%, rgba(225,29,72,0.15) 0%, transparent 60%),
              radial-gradient(ellipse 40% 40% at 20% 20%, rgba(225,29,72,0.08) 0%, transparent 50%),
              radial-gradient(ellipse 40% 40% at 80% 30%, rgba(190,18,60,0.06) 0%, transparent 50%)
            `,
            transform: `translateY(${scrollY * 0.3}px)`,
          }}
        />

        {/* Grid pattern */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
          }}
        />

        <div className="relative z-10 text-center max-w-3xl mx-auto">
          <div className="mb-8 flex justify-center">
            <SpinningVinyl size={160} />
          </div>

          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full ring-1 ring-accent/20 bg-accent/5 text-accent text-xs font-medium mb-6"
            style={{ animation: "fadeIn 0.8s ease-out" }}
          >
            <Zap className="h-3 w-3" />
            Music Intelligence Platform
          </div>

          <h1
            className="text-5xl sm:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.9] mb-6"
            style={{ animation: "fadeIn 1s ease-out" }}
          >
            Your music,
            <br />
            <span className="bg-gradient-to-r from-accent via-rose-400 to-accent bg-clip-text text-transparent">
              curated.
            </span>
          </h1>

          <p
            className="text-lg sm:text-xl text-muted max-w-xl mx-auto mb-10 leading-relaxed"
            style={{ animation: "fadeIn 1.2s ease-out" }}
          >
            Track what you listen to across every device. Get intelligent recommendations,
            real-time lyrics, and connect with friends — all in one place.
          </p>

          <div
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
            style={{ animation: "fadeIn 1.4s ease-out" }}
          >
            <Link
              href="/login"
              className="group flex items-center gap-2 rounded-xl bg-accent px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-accent/25 transition-all hover:shadow-2xl hover:shadow-accent/30 hover:scale-[1.02] active:scale-[0.98] press"
            >
              Start Listening
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-active:translate-x-0.5" />
            </Link>
            <Link
              href="/download"
              className="flex items-center gap-2 rounded-xl px-7 py-3.5 text-base font-medium text-muted ring-1 ring-white/[0.1] transition-all hover:bg-white/[0.04] hover:text-white hover:ring-white/[0.15] active:bg-white/[0.04] active:text-white active:scale-[0.98] press"
            >
              <Download className="h-4 w-4" />
              Download App
            </Link>
          </div>

          {/* Platform badges */}
          <div className="flex items-center justify-center gap-6 mt-10 text-muted/40">
            <div className="flex items-center gap-1.5 text-xs">
              <Globe className="h-3.5 w-3.5" />
              Web
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <Monitor className="h-3.5 w-3.5" />
              Windows
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <Smartphone className="h-3.5 w-3.5" />
              Android
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-muted/30"
          style={{ animation: "fadeIn 2s ease-out" }}
        >
          <span className="text-[10px] uppercase tracking-[0.2em]">Scroll</span>
          <ChevronDown className="h-4 w-4 animate-bounce" />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative py-24 sm:py-32 px-6">
        <div className="mx-auto max-w-5xl">
          <div className="text-center mb-16">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent mb-3 block">Features</span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              Everything you need for your music
            </h2>
            <p className="text-muted max-w-lg mx-auto">
              From automatic scrobbling to intelligent recommendations, qr8ed understands your taste.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <FeatureCard
              icon={<Radio className="h-5 w-5" />}
              title="Auto-Scrobbling"
              description="Automatically tracks what you play on Spotify, YouTube, VLC, and any media player — across all your devices."
              delay={0}
            />
            <FeatureCard
              icon={<Mic2 className="h-5 w-5" />}
              title="Real-Time Lyrics"
              description="Synced lyrics with Genius annotations. See word-by-word lyrics that follow your music as it plays."
              delay={0.1}
            />
            <FeatureCard
              icon={<Disc3 className="h-5 w-5" />}
              title="Harmonic Mixing"
              description="Discover tracks that mix harmonically. See key, BPM, and energy data for every song in your library."
              delay={0.2}
            />
            <FeatureCard
              icon={<ListMusic className="h-5 w-5" />}
              title="Smart Playlists"
              description="Import from Spotify and YouTube. Create collaborative playlists with friends and get AI-powered suggestions."
              delay={0.3}
            />
            <FeatureCard
              icon={<Users className="h-5 w-5" />}
              title="Friend Activity"
              description="See what your friends are listening to in real-time. Chat, share tracks, and discover music together."
              delay={0.4}
            />
            <FeatureCard
              icon={<Zap className="h-5 w-5" />}
              title="Signal Chain"
              description="Visualize your audio path from app to device. See which headphones, speakers, and connections you're using."
              delay={0.5}
            />
          </div>
        </div>
      </section>

      {/* Cross-Device Sync */}
      <section id="sync" className="relative py-24 sm:py-32 px-6 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(ellipse 60% 50% at 50% 50%, rgba(225,29,72,0.06) 0%, transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent mb-3 block">Cross-Device</span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-6">
                One library.
                <br />
                Every device.
              </h2>
              <p className="text-muted leading-relaxed mb-8">
                Play on Spotify from your phone. Switch to YouTube on your laptop. Control it all from your desktop app. qr8ed keeps everything in sync — your history, your controls, your now-playing state — across every device you own.
              </p>
              <div className="space-y-4">
                {[
                  { icon: <Smartphone className="h-4 w-4" />, title: "Android", desc: "Background media detection — no setup needed" },
                  { icon: <Monitor className="h-4 w-4" />, title: "Windows Desktop", desc: "System tray app with auto-scrobbling" },
                  { icon: <Globe className="h-4 w-4" />, title: "Web App", desc: "Full experience in any browser" },
                ].map((p) => (
                  <div key={p.title} className="flex items-start gap-3 group">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] ring-1 ring-white/[0.06] text-muted group-hover:text-accent group-active:text-accent transition-colors">
                      {p.icon}
                    </div>
                    <div>
                      <span className="text-sm font-medium">{p.title}</span>
                      <p className="text-xs text-muted">{p.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-center">
              <DeviceOrbit />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="relative py-24 sm:py-32 px-6">
        <div className="mx-auto max-w-2xl">
          <div className="text-center mb-16">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent mb-3 block">How It Works</span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              Three steps. That's it.
            </h2>
          </div>

          <div className="space-y-8">
            <HowItWorksStep
              number={1}
              title="Sign in with Google"
              description="No API keys, no complicated setup. Just sign in and you're ready to go."
              delay={0}
            />
            <div className="ml-5 h-8 border-l border-dashed border-white/[0.1]" />
            <HowItWorksStep
              number={2}
              title="Play your music"
              description="Open Spotify, YouTube, VLC, or any player. qr8ed automatically detects what you're listening to."
              delay={0.15}
            />
            <div className="ml-5 h-8 border-l border-dashed border-white/[0.1]" />
            <HowItWorksStep
              number={3}
              title="Discover and connect"
              description="Get smart recommendations, see lyrics in real-time, track your listening history, and share music with friends."
              delay={0.3}
            />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="relative py-20 px-6">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: "radial-gradient(ellipse 50% 60% at 50% 50%, rgba(225,29,72,0.04) 0%, transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-4xl">
          <div className="rounded-3xl bg-white/[0.02] ring-1 ring-white/[0.06] px-8 py-12 sm:px-16">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
              <StatCard value="50+" label="Media sources supported" delay={0} />
              <StatCard value="3" label="Platforms" delay={0.1} />
              <StatCard value="∞" label="Tracks tracked" delay={0.2} />
              <StatCard value="0" label="API keys needed" delay={0.3} />
            </div>
          </div>
        </div>
      </section>

      {/* Built-in Player */}
      <section className="relative py-24 sm:py-32 px-6">
        <div className="mx-auto max-w-5xl">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="flex justify-center order-2 lg:order-1">
              <div className="relative">
                {/* Mock now-playing bar */}
                <div className="w-80 rounded-2xl bg-surface ring-1 ring-white/[0.06] overflow-hidden shadow-2xl">
                  <div className="p-4">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="relative">
                        <SpinningVinyl size={56} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1DB954]" />
                          </span>
                          <span className="text-[9px] font-semibold uppercase tracking-widest text-[#1DB954]">Now Playing</span>
                        </div>
                        <p className="text-sm font-semibold truncate">Blinding Lights</p>
                        <p className="text-xs text-muted truncate">The Weeknd</p>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div className="mb-3">
                      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                        <div className="h-full w-[65%] rounded-full bg-accent" />
                      </div>
                      <div className="flex justify-between mt-1 text-[10px] text-muted/50">
                        <span>2:11</span>
                        <span>3:20</span>
                      </div>
                    </div>
                    {/* Controls */}
                    <div className="flex items-center justify-center gap-4">
                      <button className="text-muted hover:text-white active:text-white transition-colors">
                        <Headphones className="h-4 w-4" />
                      </button>
                      <button className="text-muted hover:text-white active:text-white transition-colors">
                        <Music className="h-4 w-4" />
                      </button>
                      <button className="h-10 w-10 rounded-full bg-accent flex items-center justify-center shadow-lg shadow-accent/20">
                        <Play className="h-4 w-4 text-white ml-0.5" fill="white" />
                      </button>
                      <button className="text-muted hover:text-white active:text-white transition-colors">
                        <ListMusic className="h-4 w-4" />
                      </button>
                      <button className="text-muted hover:text-white active:text-white transition-colors">
                        <Clock className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {/* Lyrics preview */}
                  <div className="border-t border-white/[0.04] px-4 py-3">
                    <div className="space-y-1.5 text-center">
                      <p className="text-[11px] text-muted/40">I said, ooh</p>
                      <p className="text-xs font-medium text-white">I&apos;m blinded by the lights</p>
                      <p className="text-[11px] text-muted/40">No, I can&apos;t sleep until I feel your touch</p>
                    </div>
                  </div>
                </div>

                {/* Floating badge */}
                <div className="absolute -top-3 -right-3 rounded-xl bg-surface ring-1 ring-white/[0.08] px-3 py-2 shadow-xl">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      <div className="h-5 w-5 rounded-full bg-accent/60 ring-1 ring-black" />
                      <div className="h-5 w-5 rounded-full bg-blue-500/60 ring-1 ring-black" />
                      <div className="h-5 w-5 rounded-full bg-green-500/60 ring-1 ring-black" />
                    </div>
                    <span className="text-[10px] text-muted">3 friends listening</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-accent mb-3 block">Built-in Player</span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-6">
                Listen right here.
                <br />
                No switching apps.
              </h2>
              <p className="text-muted leading-relaxed mb-6">
                Play any track directly in qr8ed with the built-in YouTube player. Full controls, queue management, and synced lyrics — all without leaving the app.
              </p>
              <ul className="space-y-3">
                {[
                  "Full playback controls with seek, volume, and queue",
                  "Real-time synced lyrics from Genius",
                  "Cross-device media controls",
                  "Automatic scrobbling of everything you play",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-muted">
                    <div className="mt-1 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 sm:py-32 px-6">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse 50% 50% at 50% 60%, rgba(225,29,72,0.12) 0%, transparent 60%)
            `,
          }}
        />
        <div className="relative mx-auto max-w-2xl text-center">
          <div className="mb-8 flex justify-center">
            <img src="/icon.svg" alt="" className="h-16 w-16 rounded-2xl ring-1 ring-white/[0.06] shadow-2xl" />
          </div>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tighter mb-4">
            Ready to get{" "}
            <span className="bg-gradient-to-r from-accent to-rose-400 bg-clip-text text-transparent">
              qr8ed
            </span>
            ?
          </h2>
          <p className="text-muted text-lg mb-10">
            Join music lovers who want more than just a play button.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="group flex items-center gap-2 rounded-xl bg-accent px-8 py-4 text-base font-semibold text-white shadow-xl shadow-accent/25 transition-all hover:shadow-2xl hover:shadow-accent/30 hover:scale-[1.02] active:scale-[0.98]"
            >
              Get Started — It's Free
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-active:translate-x-0.5" />
            </Link>
            <Link
              href="/download"
              className="flex items-center gap-2 rounded-xl px-8 py-4 text-base font-medium text-muted ring-1 ring-white/[0.1] transition-all hover:bg-white/[0.04] hover:text-white active:bg-white/[0.04] active:text-white active:scale-[0.98] press"
            >
              <Download className="h-4 w-4" />
              Download for Windows
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.04] py-8 px-6">
        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-5 w-5 rounded-md" />
            <span className="text-sm font-semibold">qr8ed</span>
            <span className="text-xs text-muted/40">music intelligence</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-muted/40">
            <Link href="/privacy" className="hover:text-muted active:text-muted transition-colors">Privacy</Link>
            <span>&copy; 2025 qr8ed</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
