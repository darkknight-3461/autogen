import React from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  Search, Bell, Settings2, Image, ChevronRight,
  Zap, Cpu, Rocket, ArrowRight, ExternalLink,
  Activity, Database,
} from 'lucide-react'

const NAV_LINKS = ['MODELS', 'AGENTS', 'DEPLOYMENTS', 'DOCS']

const POPULAR_COMMANDS = ['/generate-ai', '/spawn-worker', '/trace-logs']

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12 } },
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
}

const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.6, ease: 'easeOut' } },
}

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-k-bg text-k-text flex flex-col">
      {/* ── Navbar ─────────────────────────────────────────── */}
      <nav className="flex items-center justify-between px-8 h-14 border-b border-k-border bg-k-bg/90 backdrop-blur-sm sticky top-0 z-50">
        {/* Left: Logo + Nav */}
        <div className="flex items-center gap-8">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 group"
          >
            <div className="w-6 h-6 rounded-sm bg-k-red flex items-center justify-center">
              <Zap size={14} className="text-k-bg" fill="currentColor" />
            </div>
            <span className="font-bold text-sm tracking-widest text-k-white group-hover:text-k-red transition-colors">
              KINETIC AI
            </span>
          </button>
          <div className="flex items-center gap-1">
            {NAV_LINKS.map((link, i) => (
              <button
                key={link}
                onClick={() => link === 'AGENTS' && navigate('/agents')}
                className={`px-3 py-1.5 text-xs font-medium tracking-widest transition-colors rounded ${
                  i === 0
                    ? 'text-k-white border-b-2 border-k-red pb-1'
                    : 'text-k-muted hover:text-k-text'
                }`}
              >
                {link}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Icons + CTA */}
        <div className="flex items-center gap-3">
          <button className="p-1.5 text-k-muted hover:text-k-text transition-colors rounded">
            <Search size={16} />
          </button>
          <button className="p-1.5 text-k-muted hover:text-k-text transition-colors rounded relative">
            <Search size={16} className="hidden" />
            <span className="text-xs font-mono text-k-muted">Search Workspace...</span>
          </button>
          <button className="p-1.5 text-k-muted hover:text-k-text transition-colors rounded">
            <Image size={16} />
          </button>
          <button className="p-1.5 text-k-muted hover:text-k-text transition-colors rounded">
            <Settings2 size={16} />
          </button>
          <button className="p-1.5 text-k-muted hover:text-k-text transition-colors rounded">
            <Bell size={16} />
          </button>
          <button
            onClick={() => navigate('/agents')}
            className="px-3 py-1.5 bg-k-red text-k-bg text-xs font-bold tracking-wider rounded hover:bg-k-red-dim transition-colors glow-red"
          >
            NEW AGENT
          </button>
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-k-red flex items-center justify-center text-xs font-bold text-white">
            K
          </div>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────── */}
      <section className="relative flex-1 flex flex-col items-center justify-center py-28 px-8 overflow-hidden hero-grid">
        {/* Radial glow */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[600px] h-[600px] rounded-full bg-radial-glow opacity-60" />
        </div>

        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          className="relative z-10 flex flex-col items-center text-center max-w-3xl"
        >
          {/* Status pill */}
          <motion.div variants={fadeIn} className="flex items-center gap-2 mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-k-red animate-pulse-slow" />
            <span className="font-mono text-xs text-k-red tracking-widest">
              SYSTEM ONLINE V4.0.2.175
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1 variants={fadeUp} className="text-[72px] font-black leading-none tracking-tight mb-2">
            <span className="text-k-white">THE OBSIDIAN</span>
            <br />
            <span className="text-k-red glow-red-text">INSTRUMENT.</span>
          </motion.h1>

          {/* Subtext */}
          <motion.p variants={fadeUp} className="text-k-muted text-base leading-relaxed mt-6 max-w-md">
            Deploy production-grade autonomous agents on a high-precision,
            low-latency neural substrate. Built for engineers, architected for
            scale.
          </motion.p>

          {/* Terminal input */}
          <motion.div
            variants={fadeUp}
            className="mt-10 w-full max-w-lg flex items-center gap-3 bg-k-card border border-k-border rounded-lg px-4 py-3 shadow-lg"
          >
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-5 h-5 rounded bg-k-red/20 flex items-center justify-center">
                <Zap size={10} className="text-k-red" />
              </div>
              <span className="font-mono text-xs text-k-muted">kinetic-ai</span>
              <span className="font-mono text-xs text-k-muted">deploy</span>
            </div>
            <input
              className="flex-1 bg-transparent font-mono text-xs text-k-text outline-none placeholder:text-k-muted/60"
              placeholder="Initialize autonomous agent cluster..."
              onKeyDown={(e) => e.key === 'Enter' && navigate('/agents')}
            />
            <button
              onClick={() => navigate('/agents')}
              className="shrink-0 w-7 h-7 rounded bg-k-red flex items-center justify-center hover:bg-k-red-dim transition-colors"
            >
              <ArrowRight size={13} className="text-k-bg" />
            </button>
          </motion.div>

          {/* Popular commands */}
          <motion.div variants={fadeUp} className="flex items-center gap-2 mt-5">
            <span className="text-k-muted text-xs">POPULAR COMMANDS</span>
            {POPULAR_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                className="px-2.5 py-1 font-mono text-xs text-k-red border border-k-border rounded hover:border-k-red/40 hover:bg-k-red/5 transition-all"
              >
                {cmd}
              </button>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ── Feature Cards ───────────────────────────────────── */}
      <section className="px-8 pb-8 max-w-7xl mx-auto w-full">
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
          className="grid grid-cols-3 gap-4"
        >
          {/* Card 1: Autonomous Agents (tall, spans 2 rows) */}
          <motion.div
            variants={fadeUp}
            className="col-span-2 row-span-2 relative bg-k-card border border-k-border rounded-xl p-8 overflow-hidden group hover:border-k-border2 transition-colors"
          >
            {/* Glowing orb */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-k-red/5 blur-3xl group-hover:bg-k-red/8 transition-colors" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-white/3 blur-2xl" />

            <div className="relative z-10">
              <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-k-red/10 border border-k-red/20 rounded text-k-red text-xs font-mono mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-k-red animate-pulse" />
                AI-POWERED
              </div>
              <h2 className="text-3xl font-bold text-k-white mb-3">Autonomous Agents</h2>
              <p className="text-k-muted text-sm leading-relaxed max-w-sm">
                Self-correcting neural loops that handle complex multi-step
                workflows with real-time intervention, real-time reasoning at
                the edge.
              </p>
            </div>
          </motion.div>

          {/* Card 2: Custom Builders */}
          <motion.div
            variants={fadeUp}
            className="bg-k-card border border-k-border rounded-xl p-6 flex flex-col justify-between group hover:border-k-border2 transition-colors"
          >
            <div>
              <div className="w-8 h-8 mb-4 text-k-red">
                <Cpu size={32} strokeWidth={1.5} />
              </div>
              <h3 className="text-lg font-semibold text-k-white mb-2">Custom Builders</h3>
              <p className="text-k-muted text-xs leading-relaxed">
                Drag-and-drop logic nodes to architect proprietary intelligence
                layers tailored to your specific datasets.
              </p>
            </div>
            <button
              onClick={() => navigate('/agents')}
              className="mt-4 flex items-center gap-1 text-k-red text-xs font-mono hover:gap-2 transition-all"
            >
              EXPLORE STUDIO <ExternalLink size={10} />
            </button>
          </motion.div>

          {/* Card 3: Seamless Deployment */}
          <motion.div
            variants={fadeUp}
            className="bg-k-card border border-k-border rounded-xl p-6 group hover:border-k-border2 transition-colors"
          >
            {/* Fake terminal */}
            <div className="bg-k-bg rounded-md p-3 font-mono text-xs mb-4 border border-k-border">
              <div className="text-k-red mb-1">$ kinetic-ai deploy --cluster dl</div>
              <div className="text-k-muted">› Building containers...</div>
              <div className="text-k-muted">› Pushing to inference grid</div>
              <div className="text-k-muted">› Scaling to 4 replicas</div>
              <div className="text-k-success">✓ DEPLOYMENT_LIVE_2974</div>
            </div>
            <h3 className="text-lg font-semibold text-k-white mb-2">Seamless Deployment</h3>
            <p className="text-k-muted text-xs leading-relaxed">
              One-click distribution to global inference nodes. Automatic
              scaling with built-in observability.
            </p>
          </motion.div>
        </motion.div>

        {/* ── Stats Row ─────────────────────────────────────── */}
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.5 }}
          className="mt-4 bg-k-card border border-k-border rounded-xl p-8 flex items-center justify-around"
        >
          {[
            { value: '12ms', label: 'LATENCY', sub: '', accent: true },
            { value: '1.2M', label: 'OPS / SEC', sub: 'Queries / day' },
            { value: '99.8%', label: 'ACCURACY', sub: 'On verified evaluations' },
          ].map((stat) => (
            <motion.div key={stat.label} variants={fadeUp} className="text-center">
              <div className={`text-5xl font-black font-mono mb-1 ${stat.accent ? 'text-k-red' : 'stat-number'}`}>
                {stat.value}
              </div>
              {stat.accent && (
                <div className="w-full h-0.5 bg-gradient-to-r from-k-red to-transparent mb-1 rounded" />
              )}
              <div className="text-k-muted text-xs tracking-widest">{stat.label}</div>
              {stat.sub && <div className="text-k-muted/60 text-xs">{stat.sub}</div>}
            </motion.div>
          ))}
          <div className="flex items-center gap-2 text-k-muted">
            <Activity size={16} className="text-k-red" />
            <Database size={16} />
          </div>
        </motion.div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────── */}
      <section className="py-20 px-8 flex flex-col items-center text-center">
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.5 }}
          variants={stagger}
          className="max-w-xl border border-k-border bg-k-card rounded-2xl p-12"
        >
          <motion.h2 variants={fadeUp} className="text-4xl font-black text-k-white tracking-tight mb-3">
            UNLEASH THE<br />
            <span className="text-k-red">MACHINE ENGINE.</span>
          </motion.h2>
          <motion.p variants={fadeUp} className="text-k-muted text-sm mb-8">
            Start building today with 1,000 free inference credits. No credit
            card required, just pure intelligence.
          </motion.p>
          <motion.div variants={fadeUp} className="flex items-center justify-center gap-3">
            <button
              onClick={() => navigate('/agents')}
              className="px-6 py-2.5 bg-k-red text-k-bg text-sm font-semibold rounded hover:bg-k-red-dim transition-colors"
            >
              Get Started
            </button>
            <button className="px-6 py-2.5 border border-k-border text-k-text text-sm font-semibold rounded hover:border-k-border2 hover:bg-k-card2 transition-colors">
              View Documentation
            </button>
          </motion.div>
        </motion.div>
      </section>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer className="border-t border-k-border px-8 py-3 flex items-center justify-between text-k-muted text-xs">
        <span>© 2024 KINETIC AI. TERMINAL-GRADE INTELLIGENCE.</span>
        <div className="flex items-center gap-6">
          {['PRIVACY', 'TERMS', 'STATUS', 'SYSTEM LOGS'].map((item) => (
            <button key={item} className="hover:text-k-text transition-colors">
              {item}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-k-success animate-pulse" />
          <span className="font-mono text-xs text-k-success">CORE ENGINE: ONLINE</span>
        </div>
      </footer>
    </div>
  )
}
