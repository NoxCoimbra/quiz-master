import { Snowflake } from 'lucide-react';

/**
 * BackgroundDecorations - Snowflakes and gradient bar for Play page background
 */
function BackgroundDecorations() {
  return (
    <div className="absolute inset-0 pointer-events-none z-0">
      {/* Randomly positioned snowflakes with varied sizes */}
      <Snowflake className="absolute top-[8%] left-[12%] w-5 h-5 text-white/30 animate-pulse" style={{ animationDelay: '0s' }} />
      <Snowflake className="absolute top-[15%] right-[18%] w-7 h-7 text-white/25 animate-pulse" style={{ animationDelay: '0.3s' }} />
      <Snowflake className="absolute top-[25%] left-[35%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '0.6s' }} />
      <Snowflake className="absolute top-[32%] right-[42%] w-6 h-6 text-white/30 animate-pulse" style={{ animationDelay: '0.9s' }} />
      <Snowflake className="absolute top-[45%] left-[8%] w-5 h-5 text-white/25 animate-pulse" style={{ animationDelay: '1.2s' }} />
      <Snowflake className="absolute top-[52%] right-[15%] w-8 h-8 text-white/30 animate-pulse" style={{ animationDelay: '1.5s' }} />
      <Snowflake className="absolute top-[60%] left-[55%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '1.8s' }} />
      <Snowflake className="absolute top-[68%] right-[28%] w-6 h-6 text-white/25 animate-pulse" style={{ animationDelay: '2.1s' }} />
      <Snowflake className="absolute top-[75%] left-[22%] w-7 h-7 text-white/30 animate-pulse" style={{ animationDelay: '2.4s' }} />
      <Snowflake className="absolute top-[82%] right-[8%] w-5 h-5 text-white/20 animate-pulse" style={{ animationDelay: '2.7s' }} />
      <Snowflake className="absolute top-[88%] left-[48%] w-6 h-6 text-white/25 animate-pulse" style={{ animationDelay: '3s' }} />
      <Snowflake className="absolute top-[12%] left-[65%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '0.4s' }} />
      <Snowflake className="absolute top-[38%] right-[5%] w-5 h-5 text-white/30 animate-pulse" style={{ animationDelay: '1.1s' }} />
      <Snowflake className="absolute top-[55%] left-[75%] w-7 h-7 text-white/25 animate-pulse" style={{ animationDelay: '1.7s' }} />
      <Snowflake className="absolute top-[72%] right-[55%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '2.3s' }} />
      <Snowflake className="absolute top-[18%] left-[85%] w-6 h-6 text-white/30 animate-pulse" style={{ animationDelay: '0.7s' }} />
      <Snowflake className="absolute top-[28%] right-[72%] w-5 h-5 text-white/25 animate-pulse" style={{ animationDelay: '1.3s' }} />
      <Snowflake className="absolute top-[65%] left-[15%] w-8 h-8 text-white/30 animate-pulse" style={{ animationDelay: '1.9s' }} />
      <Snowflake className="absolute top-[80%] right-[38%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '2.5s' }} />
      <Snowflake className="absolute top-[5%] left-[45%] w-6 h-6 text-white/25 animate-pulse" style={{ animationDelay: '0.2s' }} />

      <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 via-red-500 to-green-500 opacity-60"></div>
    </div>
  );
}

export default BackgroundDecorations;

