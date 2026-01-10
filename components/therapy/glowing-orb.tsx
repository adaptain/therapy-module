interface GlowingOrbProps {
  isActive: boolean
}

export function GlowingOrb({ isActive }: GlowingOrbProps) {
  return (
    <div className="relative flex items-center justify-center">
      {/* Outer glow rings */}
      <div
        className={`absolute h-64 w-64 rounded-full bg-gradient-to-br from-primary/20 to-accent/10 blur-3xl transition-opacity duration-1000 ${
          isActive ? "opacity-100" : "opacity-60"
        }`}
      />
      <div
        className={`absolute h-48 w-48 rounded-full bg-gradient-to-tr from-accent/30 to-primary/20 blur-2xl transition-opacity duration-700 ${
          isActive ? "opacity-100" : "opacity-50"
        }`}
      />

      {/* Main orb */}
      <div
        className={`relative h-32 w-32 rounded-full bg-gradient-to-br from-primary via-accent to-primary animate-orb-pulse animate-orb-glow ${
          isActive ? "scale-110" : "scale-100"
        } transition-transform duration-500`}
      >
        {/* Inner highlight */}
        <div className="absolute inset-2 rounded-full bg-gradient-to-br from-white/30 to-transparent" />
        <div className="absolute inset-4 rounded-full bg-gradient-to-tl from-white/10 to-transparent blur-sm" />
      </div>

      {/* Particle effects */}
      {isActive && (
        <>
          <div
            className="absolute h-2 w-2 animate-ping rounded-full bg-primary/50"
            style={{ top: "20%", left: "30%" }}
          />
          <div
            className="absolute h-1.5 w-1.5 animate-ping rounded-full bg-accent/50 delay-300"
            style={{ bottom: "25%", right: "25%" }}
          />
          <div
            className="absolute h-1 w-1 animate-ping rounded-full bg-primary/40 delay-700"
            style={{ top: "40%", right: "20%" }}
          />
        </>
      )}
    </div>
  )
}
